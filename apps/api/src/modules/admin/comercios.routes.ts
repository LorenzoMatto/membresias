import { count, desc, eq, ilike, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { EstadoComercio } from '@loyalty/shared';
import { PRUEBA_GRATUITA_MAX_DIAS } from '@loyalty/shared';
import { db } from '../../db/index.js';
import {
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
  usuarios_comercio,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { generateSecurePassword, hashPassword } from '../../lib/password.js';
import { addDaysUtc, diffDaysUtc, slugify, todayUtcDateString } from '../../lib/dates.js';
import { esTransicionValida } from '../../lib/state-machine.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { invalidateAdminDashboardCache, invalidatePublicComercioCache } from '../../lib/cache.js';

const createComercioSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre del negocio es obligatorio').max(100),
  nombreResponsable: z.string().trim().min(2, 'El nombre del responsable es obligatorio').max(100),
  telefono: z
    .string()
    .trim()
    .regex(/^\d{7,15}$/, 'El teléfono debe tener entre 7 y 15 dígitos numéricos'),
  email: z.string().trim().email('Correo electrónico inválido').max(255),
  planId: z.string().uuid('Plan inválido').nullable().optional(),
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_.\- ]{2,50}$/,
      'Usuario inválido (2–50 caracteres: letras, números, espacios o _ . -)',
    )
    .optional(),
  password: z
    .string()
    .min(10, 'La contraseña debe tener al menos 10 caracteres')
    .max(100)
    .optional(),
  activarPruebaAhora: z.boolean().default(true),
  diasPrueba: z.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimientoPrueba: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

const updateComercioSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
  nombreResponsable: z.string().trim().min(2).max(100),
  telefono: z
    .string()
    .trim()
    .regex(/^\d{7,15}$/, 'Teléfono debe tener entre 7 y 15 dígitos'),
  email: z.string().trim().email('Correo electrónico inválido').max(255),
  planId: z.string().uuid('Plan inválido').nullable().optional(),
});

const cambiarEstadoSchema = z.object({
  estado: z.enum([
    'PRUEBA_ACTIVA',
    'PRUEBA_VENCIDA',
    'CLIENTE_ACTIVO',
    'PAGO_PENDIENTE',
    'SUSCRIPCION_VENCIDA',
    'SUSPENDIDO',
  ]),
  motivo: z.string().trim().max(300).optional(),
});

const createUsuarioComercioSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre obligatorio').max(120),
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_.\- ]{2,50}$/,
      'Usuario inválido (2–50 caracteres: letras, números, espacios o _ . -)',
    ),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100).optional(),
  rol: z.enum(['admin_comercio', 'empleado']).default('empleado'),
});

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Mínimo 8 caracteres').max(100).optional(),
});

const estadoUsuarioSchema = z.object({
  estado: z.enum(['activo', 'inactivo']),
});

const idParamSchema = z.object({ id: z.string().uuid('ID inválido') });
const usuarioParamSchema = z.object({
  id: z.string().uuid('ID de comercio inválido'),
  usuarioId: z.string().uuid('ID de usuario inválido'),
});

async function generarSlugUnico(nombre: string): Promise<string> {
  const base = slugify(nombre) || 'comercio';
  let candidate = base;
  let suffix = 1;
  while (true) {
    const [existing] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
    suffix++;
    candidate = `${base}-${suffix}`;
  }
}

async function generarUsernameUnico(nombre: string): Promise<string> {
  const base = slugify(nombre).replace(/-/g, '').slice(0, 18) || 'comercio';
  let candidate = base;
  let suffix = 1;
  while (true) {
    const [existingComercio] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.username, candidate))
      .limit(1);
    const [existingUser] = await db
      .select({ id: usuarios_comercio.id })
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.username, candidate))
      .limit(1);
    if (!existingComercio && !existingUser) return candidate;
    suffix++;
    candidate = `${base}${suffix}`;
  }
}

export async function adminComerciosRoutes(app: FastifyInstance): Promise<void> {
  app.get('/comercios', async (request, reply) => {
    const query = request.query as { estado?: string; q?: string };

    const allComercios = await db
      .select({
        id: comercios.id,
        nombre: comercios.nombre,
        nombreResponsable: comercios.nombre_responsable,
        telefono: comercios.telefono,
        email: comercios.email,
        slug: comercios.slug,
        username: comercios.username,
        estado: comercios.estado,
        planId: comercios.plan_id,
        planNombre: planes.nombre,
        fechaInicioPrueba: comercios.fecha_inicio_prueba,
        fechaVencimiento: comercios.fecha_vencimiento,
        createdAt: comercios.created_at,
        updatedAt: comercios.updated_at,
      })
      .from(comercios)
      .leftJoin(planes, eq(comercios.plan_id, planes.id))
      .orderBy(desc(comercios.created_at));

    const clientesPorComercio = await db
      .select({ comercioId: clientes.comercio_id, total: count(clientes.id) })
      .from(clientes)
      .groupBy(clientes.comercio_id);
    const clientesMap = new Map(clientesPorComercio.map((r) => [r.comercioId, Number(r.total)]));

    let filtrados = allComercios;
    if (query.estado && query.estado !== 'TODOS') {
      filtrados = filtrados.filter((c) => c.estado === query.estado);
    }
    if (query.q && query.q.trim()) {
      const term = query.q.trim().toLowerCase();
      filtrados = filtrados.filter(
        (c) =>
          c.nombre.toLowerCase().includes(term) ||
          c.nombreResponsable.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term) ||
          c.telefono.includes(term),
      );
    }

    return reply.send({
      comercios: filtrados.map((c) => ({
        ...c,
        totalClientes: clientesMap.get(c.id) ?? 0,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
    });
  });

  app.post('/comercios', async (request, reply) => {
    const body = createComercioSchema.parse(request.body);
    const authUser = request.authUser;

    const [dupEmail] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.email, body.email.toLowerCase()))
      .limit(1);

    if (dupEmail) {
      throw new AppError(409, 'Ya existe un comercio registrado con ese correo electrónico.');
    }

    if (body.planId) {
      const [planRow] = await db
        .select({ id: planes.id })
        .from(planes)
        .where(eq(planes.id, body.planId))
        .limit(1);
      if (!planRow) {
        throw new AppError(404, 'El plan seleccionado no existe.');
      }
    }

    const usernameFinal = body.username
      ? body.username.toLowerCase()
      : await generarUsernameUnico(body.nombre);

    const [dupUser] = await db
      .select({ id: usuarios_comercio.id })
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.username, usernameFinal))
      .limit(1);
    if (dupUser) {
      throw new AppError(409, 'El nombre de usuario ya está en uso.');
    }

    const passwordPlano = body.password ?? generateSecurePassword(12);
    const passwordHash = await hashPassword(passwordPlano);
    const slug = await generarSlugUnico(body.nombre);

    const today = todayUtcDateString();
    let fechaVencimiento: string | null = null;
    if (body.activarPruebaAhora) {
      if (body.fechaVencimientoPrueba) {
        const diff = diffDaysUtc(today, body.fechaVencimientoPrueba);
        if (diff < 1 || diff > PRUEBA_GRATUITA_MAX_DIAS) {
          throw new AppError(
            422,
            `La fecha de vencimiento debe estar entre 1 y ${PRUEBA_GRATUITA_MAX_DIAS} días desde hoy.`,
          );
        }
        fechaVencimiento = body.fechaVencimientoPrueba;
      } else {
        fechaVencimiento = addDaysUtc(today, body.diasPrueba ?? 15);
      }
    }

    const nuevoComercio = await db.transaction(async (tx) => {
      const [comercio] = await tx
        .insert(comercios)
        .values({
          nombre: body.nombre,
          nombre_responsable: body.nombreResponsable,
          telefono: body.telefono,
          email: body.email.toLowerCase(),
          slug,
          username: usernameFinal,
          password_hash: passwordHash,
          estado: 'PRUEBA_ACTIVA',
          plan_id: body.planId ?? null,
          fecha_inicio_prueba: body.activarPruebaAhora ? today : null,
          fecha_vencimiento: fechaVencimiento,
        })
        .returning();

      if (!comercio) {
        throw new AppError(500, 'No se pudo crear el comercio.');
      }

      await tx.insert(usuarios_comercio).values({
        comercio_id: comercio.id,
        nombre: body.nombreResponsable,
        username: usernameFinal,
        password_hash: passwordHash,
        rol: 'admin_comercio',
        estado: 'activo',
      });

      await tx.insert(programas_fidelizacion).values({
        comercio_id: comercio.id,
        nombre: `Club ${body.nombre}`.slice(0, 60),
        sellos_necesarios: 10,
        descripcion_recompensa: 'Recompensa especial al completar tu tarjeta',
        color_primario: '#6366f1',
        color_secundario: '#0f172a',
        estado: 'activo',
      });

      if (body.activarPruebaAhora && fechaVencimiento) {
        await tx.insert(suscripciones).values({
          comercio_id: comercio.id,
          plan_id: body.planId ?? null,
          tipo: 'PRUEBA',
          periodo_facturacion: 'PRUEBA',
          importe: '0.00',
          metodo_pago: null,
          fecha_inicio: today,
          fecha_vencimiento: fechaVencimiento,
          estado: 'activa',
        });
      }

      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: null,
        estado_nuevo: 'PRUEBA_ACTIVA',
        motivo: body.activarPruebaAhora
          ? `Alta de comercio con prueba hasta ${fechaVencimiento}`
          : 'Alta inicial de comercio',
        usuario_id: authUser?.sub ?? null,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'comercios',
          registroId: comercio.id,
          datosNuevos: { nombre: comercio.nombre, email: comercio.email, estado: comercio.estado },
        },
        tx,
      );

      return comercio;
    });

    await invalidateAdminDashboardCache();

    return reply.status(201).send({
      comercio: {
        id: nuevoComercio.id,
        nombre: nuevoComercio.nombre,
        nombreResponsable: nuevoComercio.nombre_responsable,
        telefono: nuevoComercio.telefono,
        email: nuevoComercio.email,
        slug: nuevoComercio.slug,
        username: nuevoComercio.username,
        estado: nuevoComercio.estado,
        planId: nuevoComercio.plan_id,
        fechaInicioPrueba: nuevoComercio.fecha_inicio_prueba,
        fechaVencimiento: nuevoComercio.fecha_vencimiento,
        createdAt: nuevoComercio.created_at.toISOString(),
        updatedAt: nuevoComercio.updated_at.toISOString(),
      },
      credenciales: {
        username: usernameFinal,
        password: passwordPlano,
      },
    });
  });

  app.get('/comercios/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);

    const [comercio] = await db
      .select({
        id: comercios.id,
        nombre: comercios.nombre,
        nombreResponsable: comercios.nombre_responsable,
        telefono: comercios.telefono,
        email: comercios.email,
        slug: comercios.slug,
        username: comercios.username,
        estado: comercios.estado,
        planId: comercios.plan_id,
        planNombre: planes.nombre,
        fechaInicioPrueba: comercios.fecha_inicio_prueba,
        fechaVencimiento: comercios.fecha_vencimiento,
        createdAt: comercios.created_at,
        updatedAt: comercios.updated_at,
      })
      .from(comercios)
      .leftJoin(planes, eq(comercios.plan_id, planes.id))
      .where(eq(comercios.id, id))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const [usuarios, historialEstados, listaSuscripciones, listaPagos, listaSolicitudes, programa] =
      await Promise.all([
        db
          .select({
            id: usuarios_comercio.id,
            nombre: usuarios_comercio.nombre,
            username: usuarios_comercio.username,
            rol: usuarios_comercio.rol,
            estado: usuarios_comercio.estado,
            createdAt: usuarios_comercio.created_at,
          })
          .from(usuarios_comercio)
          .where(eq(usuarios_comercio.comercio_id, id))
          .orderBy(desc(usuarios_comercio.created_at)),
        db
          .select()
          .from(estado_historial)
          .where(eq(estado_historial.comercio_id, id))
          .orderBy(desc(estado_historial.cambiado_en)),
        db
          .select({
            id: suscripciones.id,
            planId: suscripciones.plan_id,
            planNombre: planes.nombre,
            tipo: suscripciones.tipo,
            periodoFacturacion: suscripciones.periodo_facturacion,
            importe: suscripciones.importe,
            metodoPago: suscripciones.metodo_pago,
            fechaInicio: suscripciones.fecha_inicio,
            fechaVencimiento: suscripciones.fecha_vencimiento,
            estado: suscripciones.estado,
            createdAt: suscripciones.created_at,
          })
          .from(suscripciones)
          .leftJoin(planes, eq(suscripciones.plan_id, planes.id))
          .where(eq(suscripciones.comercio_id, id))
          .orderBy(desc(suscripciones.created_at)),
        db
          .select({
            id: pagos.id,
            planId: pagos.plan_id,
            planNombre: planes.nombre,
            suscripcionId: pagos.suscripcion_id,
            importe: pagos.importe,
            fechaPago: pagos.fecha_pago,
            fechaVencimientoResultante: pagos.fecha_vencimiento_resultante,
            metodoPago: pagos.metodo_pago,
            observaciones: pagos.observaciones,
            estado: pagos.estado,
            createdAt: pagos.created_at,
          })
          .from(pagos)
          .leftJoin(planes, eq(pagos.plan_id, planes.id))
          .where(eq(pagos.comercio_id, id))
          .orderBy(desc(pagos.fecha_pago), desc(pagos.created_at)),
        db
          .select({
            id: solicitudes_plan.id,
            planId: solicitudes_plan.plan_id,
            planNombre: planes.nombre,
            periodoSolicitado: solicitudes_plan.periodo_solicitado,
            mensaje: solicitudes_plan.mensaje,
            estado: solicitudes_plan.estado,
            createdAt: solicitudes_plan.created_at,
            atendidaEn: solicitudes_plan.atendida_en,
          })
          .from(solicitudes_plan)
          .leftJoin(planes, eq(solicitudes_plan.plan_id, planes.id))
          .where(eq(solicitudes_plan.comercio_id, id))
          .orderBy(desc(solicitudes_plan.created_at)),
        db
          .select()
          .from(programas_fidelizacion)
          .where(eq(programas_fidelizacion.comercio_id, id))
          .limit(1),
      ]);

    const [[cliCount], [selloCount], [canjeCount]] = await Promise.all([
      db
        .select({ total: count(clientes.id) })
        .from(clientes)
        .where(eq(clientes.comercio_id, id)),
      db
        .select({ total: count(sellos.id) })
        .from(sellos)
        .where(eq(sellos.comercio_id, id)),
      db
        .select({ total: count(canjes.id) })
        .from(canjes)
        .where(eq(canjes.comercio_id, id)),
    ]);

    return reply.send({
      comercio: {
        ...comercio,
        createdAt: comercio.createdAt.toISOString(),
        updatedAt: comercio.updatedAt.toISOString(),
      },
      actividad: {
        totalClientes: Number(cliCount?.total ?? 0),
        totalSellos: Number(selloCount?.total ?? 0),
        totalCanjes: Number(canjeCount?.total ?? 0),
      },
      programa: programa[0] ?? null,
      usuarios: usuarios.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
      estadoHistorial: historialEstados.map((h) => ({
        id: h.id,
        estadoAnterior: h.estado_anterior,
        estadoNuevo: h.estado_nuevo,
        motivo: h.motivo,
        usuarioId: h.usuario_id,
        cambiadoEn: h.cambiado_en.toISOString(),
      })),
      suscripciones: listaSuscripciones.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
      })),
      pagos: listaPagos.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
      })),
      solicitudesPlan: listaSolicitudes.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        atendidaEn: s.atendidaEn ? s.atendidaEn.toISOString() : null,
      })),
    });
  });

  app.put('/comercios/:id', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateComercioSchema.parse(request.body);
    const authUser = request.authUser;

    const [actual] = await db.select().from(comercios).where(eq(comercios.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const emailNorm = body.email.toLowerCase();
    const [dupEmail] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.email, emailNorm))
      .limit(1);
    if (dupEmail && dupEmail.id !== id) {
      throw new AppError(409, 'Ya existe un comercio registrado con ese correo electrónico.');
    }

    const [actualizado] = await db
      .update(comercios)
      .set({
        nombre: body.nombre,
        nombre_responsable: body.nombreResponsable,
        telefono: body.telefono,
        email: emailNorm,
        plan_id: body.planId !== undefined ? body.planId : actual.plan_id,
        updated_at: new Date(),
      })
      .where(eq(comercios.id, id))
      .returning();

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: 'UPDATE',
      entidad: 'comercios',
      registroId: id,
      datosAnteriores: { nombre: actual.nombre, email: actual.email },
      datosNuevos: { nombre: body.nombre, email: emailNorm },
    });

    await invalidatePublicComercioCache(actual.slug);
    await invalidateAdminDashboardCache();

    return reply.send({ comercio: actualizado });
  });

  app.put('/comercios/:id/estado', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = cambiarEstadoSchema.parse(request.body);
    const authUser = request.authUser;

    const [actual] = await db.select().from(comercios).where(eq(comercios.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const estadoActual = actual.estado as EstadoComercio;
    const estadoNuevo = body.estado as EstadoComercio;

    if (!esTransicionValida(estadoActual, estadoNuevo)) {
      throw new AppError(
        422,
        `Transición de estado no permitida: de ${estadoActual} a ${estadoNuevo}.`,
      );
    }

    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({ estado: estadoNuevo, updated_at: new Date() })
        .where(eq(comercios.id, id));

      await tx.insert(estado_historial).values({
        comercio_id: id,
        estado_anterior: estadoActual,
        estado_nuevo: estadoNuevo,
        motivo: body.motivo ?? null,
        usuario_id: authUser?.sub ?? null,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: id,
          operacion: 'UPDATE_STATE',
          entidad: 'comercios',
          registroId: id,
          datosAnteriores: { estado: estadoActual },
          datosNuevos: { estado: estadoNuevo, motivo: body.motivo ?? null },
        },
        tx,
      );
    });

    await invalidatePublicComercioCache(actual.slug);
    await invalidateAdminDashboardCache();

    return reply.send({ ok: true, estado: estadoNuevo });
  });

  app.post('/comercios/:id/usuarios', async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createUsuarioComercioSchema.parse(request.body);
    const authUser = request.authUser;

    const [comercio] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.id, id))
      .limit(1);
    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const usernameNorm = body.username.toLowerCase();
    const [dup] = await db
      .select({ id: usuarios_comercio.id })
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.username, usernameNorm))
      .limit(1);

    if (dup) {
      throw new AppError(409, 'El nombre de usuario ya está en uso.');
    }

    const passwordPlano = body.password ?? generateSecurePassword(10);
    const passwordHash = await hashPassword(passwordPlano);

    const [usuario] = await db
      .insert(usuarios_comercio)
      .values({
        comercio_id: id,
        nombre: body.nombre,
        username: usernameNorm,
        password_hash: passwordHash,
        rol: body.rol,
        estado: 'activo',
      })
      .returning();

    if (!usuario) {
      throw new AppError(500, 'No se pudo crear el usuario.');
    }

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: 'CREATE',
      entidad: 'usuarios_comercio',
      registroId: usuario.id,
      datosNuevos: { username: usuario.username, rol: usuario.rol },
    });

    return reply.status(201).send({
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        username: usuario.username,
        rol: usuario.rol,
        estado: usuario.estado,
        createdAt: usuario.created_at.toISOString(),
      },
      passwordGenerada: passwordPlano,
    });
  });

  app.put('/comercios/:id/usuarios/:usuarioId/password', async (request, reply) => {
    const { id, usuarioId } = usuarioParamSchema.parse(request.params);
    const body = resetPasswordSchema.parse(request.body);
    const authUser = request.authUser;

    const [user] = await db
      .select()
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.id, usuarioId))
      .limit(1);

    if (!user || user.comercio_id !== id) {
      throw new AppError(404, 'Usuario no encontrado en este comercio.');
    }

    const passwordPlano = body.password ?? generateSecurePassword(10);
    const passwordHash = await hashPassword(passwordPlano);

    await db
      .update(usuarios_comercio)
      .set({ password_hash: passwordHash })
      .where(eq(usuarios_comercio.id, usuarioId));

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: 'RESET_PASSWORD',
      entidad: 'usuarios_comercio',
      registroId: usuarioId,
    });

    return reply.send({ ok: true, passwordGenerada: passwordPlano });
  });

  app.put('/comercios/:id/usuarios/:usuarioId/estado', async (request, reply) => {
    const { id, usuarioId } = usuarioParamSchema.parse(request.params);
    const body = estadoUsuarioSchema.parse(request.body);
    const authUser = request.authUser;

    const [user] = await db
      .select()
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.id, usuarioId))
      .limit(1);

    if (!user || user.comercio_id !== id) {
      throw new AppError(404, 'Usuario no encontrado en este comercio.');
    }

    await db
      .update(usuarios_comercio)
      .set({ estado: body.estado })
      .where(eq(usuarios_comercio.id, usuarioId));

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      comercioId: id,
      operacion: 'UPDATE_USER_STATE',
      entidad: 'usuarios_comercio',
      registroId: usuarioId,
      datosAnteriores: { estado: user.estado },
      datosNuevos: { estado: body.estado },
    });

    return reply.send({ ok: true, estado: body.estado });
  });

  void ilike;
  void or;
}
