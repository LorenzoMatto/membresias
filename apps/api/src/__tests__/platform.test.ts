import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { eq, inArray } from 'drizzle-orm';
import '../config/env.js';
import { buildApp } from '../app.js';
import { db, sql } from '../db/index.js';
import {
  audit_log,
  canjes,
  clientes,
  comercios,
  estado_historial,
  pagos,
  planes,
  programas_fidelizacion,
  sellos,
  solicitudes_plan,
  suscripciones,
  tarjetas,
  transacciones,
  usuarios_comercio,
} from '../db/schema/index.js';
import { redis } from '../lib/redis.js';
import { ejecutarRevisionVencimientos } from '../jobs/vencimientos.cron.js';
import { todayUtcDateString } from '../lib/dates.js';

describe('Loyalty Platform — Tests de Integración', () => {
  let app: FastifyInstance;
  let adminToken = '';
  const createdComercioIds: string[] = [];
  const createdPlanIds: string[] = [];

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    await app.ready();
  });

  afterAll(async () => {
    // Limpiar datos creados durante las pruebas
    if (createdComercioIds.length > 0) {
      await db.delete(transacciones).where(inArray(transacciones.comercio_id, createdComercioIds));
      await db.delete(canjes).where(inArray(canjes.comercio_id, createdComercioIds));
      await db.delete(sellos).where(inArray(sellos.comercio_id, createdComercioIds));
      await db.delete(tarjetas).where(inArray(tarjetas.comercio_id, createdComercioIds));
      await db.delete(clientes).where(inArray(clientes.comercio_id, createdComercioIds));
      await db.delete(pagos).where(inArray(pagos.comercio_id, createdComercioIds));
      await db.delete(suscripciones).where(inArray(suscripciones.comercio_id, createdComercioIds));
      await db
        .delete(solicitudes_plan)
        .where(inArray(solicitudes_plan.comercio_id, createdComercioIds));
      await db
        .delete(estado_historial)
        .where(inArray(estado_historial.comercio_id, createdComercioIds));
      await db
        .delete(programas_fidelizacion)
        .where(inArray(programas_fidelizacion.comercio_id, createdComercioIds));
      await db
        .delete(usuarios_comercio)
        .where(inArray(usuarios_comercio.comercio_id, createdComercioIds));
      await db.delete(audit_log).where(inArray(audit_log.comercio_id, createdComercioIds));
      await db.delete(comercios).where(inArray(comercios.id, createdComercioIds));
    }
    if (createdPlanIds.length > 0) {
      await db.delete(planes).where(inArray(planes.id, createdPlanIds));
    }

    await app.close();
    await sql.end();
    redis.disconnect();
  });

  it('1. Autenticación Superadmin, bloqueo tras 3 fallos, refresh y logout', async () => {
    // Login correcto
    const loginOk = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { username: 'superadmin', password: 'Superadmin2026!', scope: 'superadmin' },
    });
    expect(loginOk.statusCode).toBe(200);
    const loginBody = loginOk.json<{ accessToken: string; usuario: { rol: string } }>();
    expect(loginBody.usuario.rol).toBe('superadmin');
    adminToken = loginBody.accessToken;

    // Verificar cookie refresh + logout
    const refreshCookie = loginOk.cookies.find((c) => c.name === 'loyalty_refresh');
    expect(refreshCookie).toBeDefined();

    const refreshRes = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { loyalty_refresh: refreshCookie?.value ?? '' },
    });
    expect(refreshRes.statusCode).toBe(200);
    adminToken = refreshRes.json<{ accessToken: string }>().accessToken;
    const rotatedCookie = refreshRes.cookies.find((c) => c.name === 'loyalty_refresh');
    expect(rotatedCookie).toBeDefined();

    const reusedRefresh = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { loyalty_refresh: refreshCookie?.value ?? '' },
    });
    expect(reusedRefresh.statusCode).toBe(401);

    const secondLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { username: 'superadmin', password: 'Superadmin2026!', scope: 'superadmin' },
    });
    const secondCookie = secondLogin.cookies.find((c) => c.name === 'loyalty_refresh');
    expect(secondCookie).toBeDefined();

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      cookies: { loyalty_refresh: secondCookie?.value ?? '' },
    });
    expect(logoutRes.statusCode).toBe(200);

    const refreshAfterLogout = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { loyalty_refresh: secondCookie?.value ?? '' },
    });
    expect(refreshAfterLogout.statusCode).toBe(401);

    const protectedAfterLogout = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: {
        authorization: `Bearer ${secondLogin.json<{ accessToken: string }>().accessToken}`,
      },
    });
    expect(protectedAfterLogout.statusCode).toBe(401);

    // Bloqueo tras 3 intentos fallidos
    const testUserLock = `lock_test_${Date.now()}`;
    for (let i = 0; i < 2; i++) {
      const failRes = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { username: testUserLock, password: 'WrongPassword1', scope: 'comercio' },
      });
      expect(failRes.statusCode).toBe(401);
    }
    const thirdFail = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { username: testUserLock, password: 'WrongPassword1', scope: 'comercio' },
    });
    expect(thirdFail.statusCode).toBe(429);
    expect(thirdFail.json<{ code: string }>().code).toBe('ACCOUNT_LOCKED');

    await redis.del(`login:blocked:comercio:${testUserLock}`);
  });

  it('2. Ciclo de vida completo: Plan, Comercio en prueba, vencimiento, bloqueo 403, conversión y pago', async () => {
    // Crear plan de prueba
    const planRes = await app.inject({
      method: 'POST',
      url: '/admin/planes',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        nombre: `Plan Test ${Date.now()}`,
        precioMensual: 29.5,
        precioAnual: 295,
        descripcion: 'Plan temporal de test',
        limiteClientes: 100,
        limiteUsuarios: 5,
        funcionalidades: ['QR', 'Sellos'],
        estado: 'activo',
      },
    });
    expect(planRes.statusCode).toBe(201);
    const planId = planRes.json<{ plan: { id: string } }>().plan.id;
    createdPlanIds.push(planId);

    // Crear comercio con prueba gratuita
    const uniq = Date.now();
    const comRes = await app.inject({
      method: 'POST',
      url: '/admin/comercios',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        nombre: `Comercio Test ${uniq}`,
        nombreResponsable: 'Ana Prueba',
        telefono: '1144556677',
        email: `test_${uniq}@example.com`,
        planId,
        activarPruebaAhora: true,
        diasPrueba: 15,
      },
    });
    expect(comRes.statusCode).toBe(201);
    const comJson = comRes.json<{
      comercio: { id: string; slug: string; estado: string };
      credenciales: { username: string; password: string };
    }>();
    createdComercioIds.push(comJson.comercio.id);
    expect(comJson.comercio.estado).toBe('PRUEBA_ACTIVA');

    // Login del comercio recién creado
    const comLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        username: comJson.credenciales.username,
        password: comJson.credenciales.password,
        scope: 'comercio',
      },
    });
    expect(comLogin.statusCode).toBe(200);
    const comToken = comLogin.json<{ accessToken: string }>().accessToken;

    // Configurar programa de 2 sellos para probar ciclo completo rápido
    const progRes = await app.inject({
      method: 'PUT',
      url: '/comercio/programa',
      headers: { authorization: `Bearer ${comToken}` },
      payload: {
        nombre: 'Club Test 2 Sellos',
        sellosNecesarios: 2,
        descripcionRecompensa: 'Producto gratis',
        colorPrimario: '#6366f1',
        colorSecundario: '#0f172a',
        estado: 'activo',
      },
    });
    expect(progRes.statusCode).toBe(200);

    // Cliente se identifica por QR público
    const identInvalido = await app.inject({
      method: 'POST',
      url: '/public/cliente/identificar',
      payload: { slug: comJson.comercio.slug, telefono: '123' },
    });
    expect(identInvalido.statusCode).toBe(422);

    const identOk = await app.inject({
      method: 'POST',
      url: '/public/cliente/identificar',
      payload: {
        slug: comJson.comercio.slug,
        telefono: '1199001122',
        nombre: 'Carlos Test',
        pin: '1234',
        modo: 'registro',
      },
    });
    expect(identOk.statusCode).toBe(201);
    const { tarjetaToken, cliente } = identOk.json<{
      tarjetaToken: string;
      cliente: { id: string };
    }>();

    // Consultar tarjeta y QR personal
    const tarjPublica = await app.inject({
      method: 'GET',
      url: `/public/tarjeta/${tarjetaToken}`,
    });
    expect(tarjPublica.statusCode).toBe(200);
    const qrToken = tarjPublica.json<{ qrPersonal: { qrToken: string } }>().qrPersonal.qrToken;

    // Paso 1: previsualizar QR personal
    const prevRes = await app.inject({
      method: 'POST',
      url: '/comercio/sellos/previsualizar',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { qrToken },
    });
    expect(prevRes.statusCode).toBe(200);
    expect(prevRes.json<{ tarjeta: { sellosAcumulados: number } }>().tarjeta.sellosAcumulados).toBe(
      0,
    );

    // Paso 2: acreditar sello 1 con idempotencia
    const tx1 = randomUUID();
    const sello1 = await app.inject({
      method: 'POST',
      url: '/comercio/sellos',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { qrToken, transactionId: tx1 },
    });
    expect(sello1.statusCode).toBe(201);

    // El QR es de un solo uso: no puede acreditar un segundo sello aunque cambie la transacción.
    const selloQrReused = await app.inject({
      method: 'POST',
      url: '/comercio/sellos',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { qrToken, transactionId: randomUUID() },
    });
    expect(selloQrReused.statusCode).toBe(409);

    // Reintento con mismo transactionId debe devolver 409 y auditar DUPLICATE_STAMP_ATTEMPT.
    const selloDup = await app.inject({
      method: 'POST',
      url: '/comercio/sellos',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { clienteId: cliente.id, transactionId: tx1 },
    });
    expect(selloDup.statusCode).toBe(409);

    const dupAudit = await db
      .select()
      .from(audit_log)
      .where(eq(audit_log.comercio_id, comJson.comercio.id));
    expect(dupAudit.some((a) => a.operacion === 'DUPLICATE_STAMP_ATTEMPT')).toBe(true);

    // Acreditar sello 2 -> completa tarjeta
    const sello2 = await app.inject({
      method: 'POST',
      url: '/comercio/sellos',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { clienteId: cliente.id, transactionId: randomUUID() },
    });
    expect(sello2.statusCode).toBe(201);
    const s2Body = sello2.json<{ tarjeta: { id: string }; mostrarOpcionCanje: boolean }>();
    expect(s2Body.mostrarOpcionCanje).toBe(true);

    // Canje atómico -> marca canjeada y abre nueva tarjeta en 0
    const canjeOk = await app.inject({
      method: 'POST',
      url: '/comercio/canjes',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { tarjetaId: s2Body.tarjeta.id, transactionId: randomUUID() },
    });
    expect(canjeOk.statusCode).toBe(201);
    expect(
      canjeOk.json<{ nuevaTarjeta: { sellosAcumulados?: number; sellos_acumulados?: number } }>()
        .nuevaTarjeta,
    ).toBeDefined();

    // Canje duplicado sobre tarjeta ya canjeada -> 409
    const canjeDup = await app.inject({
      method: 'POST',
      url: '/comercio/canjes',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { tarjetaId: s2Body.tarjeta.id, transactionId: randomUUID() },
    });
    expect(canjeDup.statusCode).toBe(409);

    // Vencimiento automático de prueba (simulando fecha = hoy)
    await db
      .update(comercios)
      .set({ fecha_vencimiento: todayUtcDateString() })
      .where(eq(comercios.id, comJson.comercio.id));
    await ejecutarRevisionVencimientos(todayUtcDateString());

    // Con prueba vencida, acreditar sello debe devolver 403 pero historial sigue accesible
    const selloVencido = await app.inject({
      method: 'POST',
      url: '/comercio/sellos',
      headers: { authorization: `Bearer ${comToken}` },
      payload: { clienteId: cliente.id, transactionId: randomUUID() },
    });
    expect(selloVencido.statusCode).toBe(403);

    const historialSoloLectura = await app.inject({
      method: 'GET',
      url: '/comercio/movimientos',
      headers: { authorization: `Bearer ${comToken}` },
    });
    expect(historialSoloLectura.statusCode).toBe(200);

    // Convertir prueba a suscripción paga
    const convRes = await app.inject({
      method: 'POST',
      url: '/admin/suscripciones',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        comercioId: comJson.comercio.id,
        planId,
        importe: 29.5,
        periodoFacturacion: 'MENSUAL',
        fechaInicio: todayUtcDateString(),
        fechaVencimiento: '2027-01-15',
        metodoPago: 'TRANSFERENCIA',
        registrarPago: true,
      },
    });
    expect(convRes.statusCode).toBe(201);
    expect(convRes.json<{ estadoComercio: string }>().estadoComercio).toBe('CLIENTE_ACTIVO');

    // Multitenancy: el comercio de prueba no puede consultar un cliente de Café Aroma
    const [clienteCafe] = await db.select({ id: clientes.id }).from(clientes).limit(1);
    if (clienteCafe && clienteCafe.id !== cliente.id) {
      const crossTenant = await app.inject({
        method: 'GET',
        url: `/comercio/clientes/${clienteCafe.id}/tarjeta`,
        headers: { authorization: `Bearer ${comToken}` },
      });
      expect(crossTenant.statusCode).toBe(403);
    }
  });
});
