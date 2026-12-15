import { and, asc, count, eq, gte, inArray, lte, sql as drizzleSql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import { comercios, pagos, planes, solicitudes_plan } from '../../db/schema/index.js';
import { redis } from '../../lib/redis.js';
import { ADMIN_DASHBOARD_CACHE_KEY, ADMIN_DASHBOARD_CACHE_TTL_SECONDS } from '../../lib/cache.js';
import { addDaysUtc, todayUtcDateString } from '../../lib/dates.js';

export async function adminDashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get('/dashboard', async (_request, reply) => {
    try {
      const cached = await redis.get(ADMIN_DASHBOARD_CACHE_KEY);
      if (cached) {
        return reply.send(JSON.parse(cached) as Record<string, unknown>);
      }
    } catch {
      // Continuar sin caché si Redis no responde
    }

    const today = todayUtcDateString();
    const en7Dias = addDaysUtc(today, 7);
    const inicioMes = `${today.slice(0, 7)}-01`;

    const errors: Record<string, string> = {};

    let totalComercios = 0;
    let comerciosActivos = 0;
    let pruebasActivas = 0;
    let pruebasProximasAVencer = 0;
    let pruebasVencidas = 0;
    let suscripcionesActivas = 0;
    let suscripcionesVencidas = 0;
    let ingresosMensuales = 0;
    let pagosPendientesCantidad = 0;
    let pagosPendientesMonto = 0;
    let solicitudesPendientes = 0;
    let proximosVencimientos: Array<{
      id: string;
      nombre: string;
      estado: string;
      fechaVencimiento: string | null;
      planNombre: string | null;
    }> = [];

    const tasks = await Promise.allSettled([
      db
        .select({ estado: comercios.estado, total: count(comercios.id) })
        .from(comercios)
        .groupBy(comercios.estado),
      db
        .select({
          id: comercios.id,
          nombre: comercios.nombre,
          estado: comercios.estado,
          fechaVencimiento: comercios.fecha_vencimiento,
          planNombre: planes.nombre,
        })
        .from(comercios)
        .leftJoin(planes, eq(comercios.plan_id, planes.id))
        .where(
          and(
            inArray(comercios.estado, ['PRUEBA_ACTIVA', 'CLIENTE_ACTIVO', 'PAGO_PENDIENTE']),
            gte(comercios.fecha_vencimiento, today),
            lte(comercios.fecha_vencimiento, en7Dias),
          ),
        )
        .orderBy(asc(comercios.fecha_vencimiento)),
      db
        .select({
          total: drizzleSql<string>`COALESCE(SUM(${pagos.importe}), 0)`,
        })
        .from(pagos)
        .where(and(eq(pagos.estado, 'PAGADO'), gte(pagos.fecha_pago, inicioMes))),
      db
        .select({
          cantidad: count(pagos.id),
          monto: drizzleSql<string>`COALESCE(SUM(${pagos.importe}), 0)`,
        })
        .from(pagos)
        .where(eq(pagos.estado, 'PENDIENTE')),
      db
        .select({ total: count(solicitudes_plan.id) })
        .from(solicitudes_plan)
        .where(eq(solicitudes_plan.estado, 'PENDIENTE')),
    ]);

    if (tasks[0].status === 'fulfilled') {
      const porEstado = new Map<string, number>();
      for (const row of tasks[0].value) {
        const c = Number(row.total);
        porEstado.set(row.estado, c);
        totalComercios += c;
      }
      pruebasActivas = porEstado.get('PRUEBA_ACTIVA') ?? 0;
      pruebasVencidas = porEstado.get('PRUEBA_VENCIDA') ?? 0;
      suscripcionesActivas = porEstado.get('CLIENTE_ACTIVO') ?? 0;
      suscripcionesVencidas = porEstado.get('SUSCRIPCION_VENCIDA') ?? 0;
      comerciosActivos = pruebasActivas + suscripcionesActivas;
    } else {
      errors.comercios = 'No se pudo cargar el conteo de comercios. Intenta de nuevo';
    }

    if (tasks[1].status === 'fulfilled') {
      proximosVencimientos = tasks[1].value;
      pruebasProximasAVencer = proximosVencimientos.filter(
        (c) => c.estado === 'PRUEBA_ACTIVA',
      ).length;
    } else {
      errors.proximosVencimientos = 'No se pudo cargar los próximos vencimientos. Intenta de nuevo';
    }

    if (tasks[2].status === 'fulfilled') {
      ingresosMensuales = Number(tasks[2].value[0]?.total ?? 0);
    } else {
      errors.ingresosMensuales = 'No se pudo cargar ingresos mensuales. Intenta de nuevo';
    }

    if (tasks[3].status === 'fulfilled') {
      pagosPendientesCantidad = Number(tasks[3].value[0]?.cantidad ?? 0);
      pagosPendientesMonto = Number(tasks[3].value[0]?.monto ?? 0);
    } else {
      errors.pagosPendientes = 'No se pudo cargar pagos pendientes. Intenta de nuevo';
    }

    if (tasks[4].status === 'fulfilled') {
      solicitudesPendientes = Number(tasks[4].value[0]?.total ?? 0);
    }

    const payload = {
      metricas: {
        totalComercios,
        comerciosActivos,
        pruebasActivas,
        pruebasProximasAVencer,
        pruebasVencidas,
        suscripcionesActivas,
        suscripcionesVencidas,
        ingresosMensuales,
        pagosPendientesCantidad,
        pagosPendientesMonto,
        solicitudesPendientes,
      },
      proximosVencimientos,
      errors,
      generadoEn: new Date().toISOString(),
    };

    if (Object.keys(errors).length === 0) {
      try {
        await redis.set(
          ADMIN_DASHBOARD_CACHE_KEY,
          JSON.stringify(payload),
          'EX',
          ADMIN_DASHBOARD_CACHE_TTL_SECONDS,
        );
      } catch {
        // Ignorar fallo de caché
      }
    }

    return reply.send(payload);
  });
}
