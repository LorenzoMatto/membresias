import { and, asc, desc, eq, gte, lt, lte } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { EstadoComercio } from '@loyalty/shared';
import { PRUEBA_GRATUITA_MAX_DIAS } from '@loyalty/shared';
import { db } from '../../db/index.js';
import {
  comercios,
  estado_historial,
  metodos_pago,
  pagos,
  planes,
  solicitudes_plan,
  suscripciones,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { addDaysUtc, diffDaysUtc, todayUtcDateString } from '../../lib/dates.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { invalidateAdminDashboardCache, invalidatePublicComercioCache } from '../../lib/cache.js';

const activarPruebaSchema = z.object({
  comercioId: z.string().uuid('ID de comercio inválido'),
  dias: z.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD requerido')
    .optional(),
  planId: z.string().uuid().nullable().optional(),
});

const extenderPruebaSchema = z.object({
  diasAdicionales: z.coerce.number().int().min(1).max(PRUEBA_GRATUITA_MAX_DIAS).optional(),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD requerido')
    .optional(),
});

const crearSuscripcionSchema = z.object({
  comercioId: z.string().uuid('ID de comercio inválido'),
  planId: z.string().uuid('ID de plan inválido'),
  importe: z.coerce
    .number()
    .min(1, 'El importe debe ser un valor numérico mayor que cero')
    .max(99999999),
  periodoFacturacion: z.enum(['MENSUAL', 'ANUAL', 'PERSONALIZADO']).default('MENSUAL'),
  fechaInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de inicio inválida'),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de vencimiento inválida'),
  metodoPago: z.string().trim().min(1, 'Método de pago obligatorio').max(100),
  observaciones: z.string().trim().max(500, 'Máximo 500 caracteres').optional(),
  registrarPago: z.boolean().default(true),
});

const registrarPagoRenovacionSchema = z.object({
  importe: z.coerce
    .number()
    .min(1, 'El importe debe ser un valor numérico mayor que cero')
    .max(99999999),
  fechaPago: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de pago inválida'),
  fechaVencimientoResultante: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de vencimiento inválida'),
  metodoPago: z.string().trim().min(1, 'Método de pago obligatorio').max(100),
  observaciones: z.string().trim().max(500, 'Máximo 500 caracteres').optional(),
});

const crearPagoManualSchema = z.object({
  comercioId: z.string().uuid('ID de comercio inválido'),
  planId: z.string().uuid('ID de plan inválido'),
  suscripcionId: z.string().uuid().nullable().optional(),
  importe: z.coerce
    .number()
    .min(1, 'El importe debe ser un valor numérico mayor que cero')
    .max(99999999),
  fechaPago: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de pago inválida'),
  fechaVencimientoResultante: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de vencimiento inválida'),
  metodoPago: z.string().trim().min(1, 'Método de pago obligatorio').max(100),
  observaciones: z.string().trim().max(500, 'Máximo 500 caracteres').optional(),
  estado: z.enum(['PAGADO', 'PENDIENTE']).default('PAGADO'),
});

const crearMetodoPagoSchema = z.object({
  codigo: z.string().trim().min(2).max(40).toUpperCase(),
  nombre: z.string().trim().min(2).max(80),
});

const actualizarMetodoPagoSchema = z.object({
  nombre: z.string().trim().min(2).max(80).optional(),
  activo: z.boolean().optional(),
});

const comercioIdParam = z.object({ comercioId: z.string().uuid('ID de comercio inválido') });
const idParam = z.object({ id: z.string().uuid('ID inválido') });

export async function adminSuscripcionesRoutes(app: FastifyInstance): Promise<void> {
  // 1. Activar prueba gratuita
  app.post('/suscripciones/prueba', async (request, reply) => {
    const body = activarPruebaSchema.parse(request.body);
    const authUser = request.authUser;
    const today = todayUtcDateString();

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, body.comercioId))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const [activa] = await db
      .select({ id: suscripciones.id })
      .from(suscripciones)
      .where(and(eq(suscripciones.comercio_id, comercio.id), eq(suscripciones.estado, 'activa')))
      .limit(1);

    if (activa && (comercio.estado === 'PRUEBA_ACTIVA' || comercio.estado === 'CLIENTE_ACTIVO')) {
      throw new AppError(409, 'Este comercio ya tiene una prueba o suscripción activa.');
    }

    let fechaFin: string;
    if (body.fechaVencimiento) {
      const diff = diffDaysUtc(today, body.fechaVencimiento);
      if (diff < 1 || diff > PRUEBA_GRATUITA_MAX_DIAS) {
        throw new AppError(
          422,
          `La fecha de vencimiento debe estar entre 1 y ${PRUEBA_GRATUITA_MAX_DIAS} días desde hoy.`,
        );
      }
      fechaFin = body.fechaVencimiento;
    } else {
      fechaFin = addDaysUtc(today, body.dias ?? 15);
    }

    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({
          estado: 'PRUEBA_ACTIVA',
          plan_id: body.planId !== undefined ? body.planId : comercio.plan_id,
          fecha_inicio_prueba: today,
          fecha_vencimiento: fechaFin,
          updated_at: new Date(),
        })
        .where(eq(comercios.id, comercio.id));

      await tx.insert(suscripciones).values({
        comercio_id: comercio.id,
        plan_id: body.planId !== undefined ? body.planId : comercio.plan_id,
        tipo: 'PRUEBA',
        periodo_facturacion: 'PRUEBA',
        importe: '0.00',
        metodo_pago: null,
        fecha_inicio: today,
        fecha_vencimiento: fechaFin,
        estado: 'activa',
      });

      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: comercio.estado,
        estado_nuevo: 'PRUEBA_ACTIVA',
        motivo: `Activación de prueba gratuita hasta ${fechaFin}`,
        usuario_id: authUser?.sub ?? null,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: 'START_TRIAL',
          entidad: 'suscripciones',
          registroId: comercio.id,
          datosNuevos: { fechaInicio: today, fechaVencimiento: fechaFin },
        },
        tx,
      );
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.status(201).send({
      ok: true,
      estado: 'PRUEBA_ACTIVA',
      fechaInicio: today,
      fechaVencimiento: fechaFin,
    });
  });

  // 2. Extender prueba gratuita
  app.put('/suscripciones/prueba/:comercioId/extender', async (request, reply) => {
    const { comercioId } = comercioIdParam.parse(request.params);
    const body = extenderPruebaSchema.parse(request.body);
    const authUser = request.authUser;
    const today = todayUtcDateString();

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, comercioId))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    if (comercio.estado !== 'PRUEBA_ACTIVA' && comercio.estado !== 'PRUEBA_VENCIDA') {
      throw new AppError(422, 'Solo se puede extender una cuenta en estado de prueba.');
    }

    let nuevaFecha: string;
    if (body.fechaVencimiento) {
      if (diffDaysUtc(today, body.fechaVencimiento) < 1) {
        throw new AppError(422, 'La nueva fecha de vencimiento debe ser futura.');
      }
      nuevaFecha = body.fechaVencimiento;
    } else {
      const baseDate =
        comercio.fecha_vencimiento && comercio.fecha_vencimiento > today
          ? comercio.fecha_vencimiento
          : today;
      nuevaFecha = addDaysUtc(baseDate, body.diasAdicionales ?? 7);
    }

    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({
          estado: 'PRUEBA_ACTIVA',
          fecha_vencimiento: nuevaFecha,
          updated_at: new Date(),
        })
        .where(eq(comercios.id, comercioId));

      const [ultimaPrueba] = await tx
        .select()
        .from(suscripciones)
        .where(and(eq(suscripciones.comercio_id, comercioId), eq(suscripciones.tipo, 'PRUEBA')))
        .orderBy(desc(suscripciones.created_at))
        .limit(1);

      if (ultimaPrueba) {
        await tx
          .update(suscripciones)
          .set({
            fecha_vencimiento: nuevaFecha,
            estado: 'activa',
            updated_at: new Date(),
          })
          .where(eq(suscripciones.id, ultimaPrueba.id));
      } else {
        await tx.insert(suscripciones).values({
          comercio_id: comercioId,
          plan_id: comercio.plan_id,
          tipo: 'PRUEBA',
          periodo_facturacion: 'PRUEBA',
          importe: '0.00',
          metodo_pago: null,
          fecha_inicio: comercio.fecha_inicio_prueba ?? today,
          fecha_vencimiento: nuevaFecha,
          estado: 'activa',
        });
      }

      if (comercio.estado !== 'PRUEBA_ACTIVA') {
        await tx.insert(estado_historial).values({
          comercio_id: comercioId,
          estado_anterior: comercio.estado,
          estado_nuevo: 'PRUEBA_ACTIVA',
          motivo: `Extensión de prueba gratuita hasta ${nuevaFecha}`,
          usuario_id: authUser?.sub ?? null,
        });
      }

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId,
          operacion: 'EXTEND_TRIAL',
          entidad: 'suscripciones',
          registroId: comercioId,
          datosAnteriores: { fechaVencimiento: comercio.fecha_vencimiento },
          datosNuevos: { fechaVencimiento: nuevaFecha },
        },
        tx,
      );
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.send({ ok: true, estado: 'PRUEBA_ACTIVA', fechaVencimiento: nuevaFecha });
  });

  // 3. Finalizar prueba anticipadamente
  app.post('/suscripciones/prueba/:comercioId/finalizar', async (request, reply) => {
    const { comercioId } = comercioIdParam.parse(request.params);
    const authUser = request.authUser;
    const today = todayUtcDateString();

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, comercioId))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    if (comercio.estado !== 'PRUEBA_ACTIVA') {
      throw new AppError(422, 'El comercio no tiene una prueba activa para finalizar.');
    }

    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({
          estado: 'PRUEBA_VENCIDA',
          fecha_vencimiento: today,
          updated_at: new Date(),
        })
        .where(eq(comercios.id, comercioId));

      await tx
        .update(suscripciones)
        .set({ estado: 'finalizada', fecha_vencimiento: today, updated_at: new Date() })
        .where(
          and(
            eq(suscripciones.comercio_id, comercioId),
            eq(suscripciones.tipo, 'PRUEBA'),
            eq(suscripciones.estado, 'activa'),
          ),
        );

      await tx.insert(estado_historial).values({
        comercio_id: comercioId,
        estado_anterior: 'PRUEBA_ACTIVA',
        estado_nuevo: 'PRUEBA_VENCIDA',
        motivo: 'Finalización anticipada de prueba gratuita por Superadmin',
        usuario_id: authUser?.sub ?? null,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId,
          operacion: 'END_TRIAL_EARLY',
          entidad: 'comercios',
          registroId: comercioId,
        },
        tx,
      );
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.send({ ok: true, estado: 'PRUEBA_VENCIDA' });
  });

  // 4. Convertir prueba a suscripción paga / activar nueva suscripción
  app.post('/suscripciones', async (request, reply) => {
    const body = crearSuscripcionSchema.parse(request.body);
    const authUser = request.authUser;

    if (body.fechaVencimiento < body.fechaInicio) {
      throw new AppError(422, 'La fecha de vencimiento debe ser posterior a la fecha de inicio.');
    }

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, body.comercioId))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const [plan] = await db.select().from(planes).where(eq(planes.id, body.planId)).limit(1);
    if (!plan) {
      throw new AppError(404, 'Plan no encontrado.');
    }

    const resultado = await db.transaction(async (tx) => {
      // Cerrar pruebas o suscripciones activas previas
      await tx
        .update(suscripciones)
        .set({ estado: 'convertida', updated_at: new Date() })
        .where(
          and(eq(suscripciones.comercio_id, body.comercioId), eq(suscripciones.estado, 'activa')),
        );

      const [nuevaSub] = await tx
        .insert(suscripciones)
        .values({
          comercio_id: body.comercioId,
          plan_id: body.planId,
          tipo: 'SUSCRIPCION',
          periodo_facturacion: body.periodoFacturacion,
          importe: body.importe.toFixed(2),
          metodo_pago: body.metodoPago,
          fecha_inicio: body.fechaInicio,
          fecha_vencimiento: body.fechaVencimiento,
          estado: 'activa',
        })
        .returning();

      if (!nuevaSub) {
        throw new AppError(500, 'No se pudo registrar la suscripción.');
      }

      if (body.registrarPago) {
        await tx.insert(pagos).values({
          comercio_id: body.comercioId,
          plan_id: body.planId,
          suscripcion_id: nuevaSub.id,
          importe: body.importe.toFixed(2),
          fecha_pago: body.fechaInicio,
          fecha_vencimiento_resultante: body.fechaVencimiento,
          metodo_pago: body.metodoPago,
          observaciones: body.observaciones ?? 'Activación de suscripción',
          estado: 'PAGADO',
        });
      }

      await tx
        .update(comercios)
        .set({
          estado: 'CLIENTE_ACTIVO',
          plan_id: body.planId,
          fecha_vencimiento: body.fechaVencimiento,
          updated_at: new Date(),
        })
        .where(eq(comercios.id, body.comercioId));

      await tx
        .update(solicitudes_plan)
        .set({ estado: 'ATENDIDA', atendida_en: new Date() })
        .where(
          and(
            eq(solicitudes_plan.comercio_id, body.comercioId),
            eq(solicitudes_plan.estado, 'PENDIENTE'),
          ),
        );

      await tx.insert(estado_historial).values({
        comercio_id: body.comercioId,
        estado_anterior: comercio.estado,
        estado_nuevo: 'CLIENTE_ACTIVO',
        motivo: `Conversión/activación de suscripción (${plan.nombre})`,
        usuario_id: authUser?.sub ?? null,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: body.comercioId,
          operacion: 'CREATE',
          entidad: 'suscripciones',
          registroId: nuevaSub.id,
          datosNuevos: {
            planId: body.planId,
            importe: body.importe,
            fechaVencimiento: body.fechaVencimiento,
          },
        },
        tx,
      );

      return nuevaSub;
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.status(201).send({ suscripcion: resultado, estadoComercio: 'CLIENTE_ACTIVO' });
  });

  // 5. Renovar suscripción mediante registro de pago
  app.post('/suscripciones/:id/pagos', async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = registrarPagoRenovacionSchema.parse(request.body);
    const authUser = request.authUser;

    const [sub] = await db.select().from(suscripciones).where(eq(suscripciones.id, id)).limit(1);

    if (!sub) {
      throw new AppError(404, 'Suscripción no encontrada.');
    }

    if (!sub.plan_id) {
      throw new AppError(422, 'La suscripción no tiene un plan asignado.');
    }

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, sub.comercio_id))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const planId = sub.plan_id;

    const pagoCreado = await db.transaction(async (tx) => {
      const [pago] = await tx
        .insert(pagos)
        .values({
          comercio_id: sub.comercio_id,
          plan_id: planId,
          suscripcion_id: sub.id,
          importe: body.importe.toFixed(2),
          fecha_pago: body.fechaPago,
          fecha_vencimiento_resultante: body.fechaVencimientoResultante,
          metodo_pago: body.metodoPago,
          observaciones: body.observaciones ?? null,
          estado: 'PAGADO',
        })
        .returning();

      await tx
        .update(suscripciones)
        .set({
          fecha_vencimiento: body.fechaVencimientoResultante,
          estado: 'activa',
          updated_at: new Date(),
        })
        .where(eq(suscripciones.id, sub.id));

      const estadoActual = comercio.estado as EstadoComercio;
      const debeActivar =
        estadoActual === 'PAGO_PENDIENTE' ||
        estadoActual === 'SUSCRIPCION_VENCIDA' ||
        estadoActual === 'PRUEBA_VENCIDA' ||
        estadoActual === 'PRUEBA_ACTIVA';

      await tx
        .update(comercios)
        .set({
          fecha_vencimiento: body.fechaVencimientoResultante,
          estado: debeActivar ? 'CLIENTE_ACTIVO' : estadoActual,
          updated_at: new Date(),
        })
        .where(eq(comercios.id, comercio.id));

      if (debeActivar) {
        await tx.insert(estado_historial).values({
          comercio_id: comercio.id,
          estado_anterior: estadoActual,
          estado_nuevo: 'CLIENTE_ACTIVO',
          motivo: 'Renovación de suscripción por pago registrado',
          usuario_id: authUser?.sub ?? null,
        });
      }

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'pagos',
          registroId: pago?.id ?? null,
          datosNuevos: {
            importe: body.importe,
            fechaVencimientoResultante: body.fechaVencimientoResultante,
          },
        },
        tx,
      );

      return pago;
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.status(201).send({ pago: pagoCreado });
  });

  // 6. Listados de cobros y vencimientos
  app.get('/pagos', async (_request, reply) => {
    const today = todayUtcDateString();
    const en7Dias = addDaysUtc(today, 7);

    const [pagados, pendientes, proximosVencer, vencidos] = await Promise.all([
      db
        .select({
          id: pagos.id,
          comercioId: pagos.comercio_id,
          comercioNombre: comercios.nombre,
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
        .innerJoin(comercios, eq(pagos.comercio_id, comercios.id))
        .innerJoin(planes, eq(pagos.plan_id, planes.id))
        .where(eq(pagos.estado, 'PAGADO'))
        .orderBy(desc(pagos.fecha_pago), desc(pagos.created_at)),
      db
        .select({
          id: pagos.id,
          comercioId: pagos.comercio_id,
          comercioNombre: comercios.nombre,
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
        .innerJoin(comercios, eq(pagos.comercio_id, comercios.id))
        .innerJoin(planes, eq(pagos.plan_id, planes.id))
        .where(eq(pagos.estado, 'PENDIENTE'))
        .orderBy(asc(pagos.fecha_vencimiento_resultante)),
      db
        .select({
          id: suscripciones.id,
          comercioId: comercios.id,
          comercioNombre: comercios.nombre,
          comercioEstado: comercios.estado,
          planNombre: planes.nombre,
          tipo: suscripciones.tipo,
          importe: suscripciones.importe,
          fechaVencimiento: suscripciones.fecha_vencimiento,
          estado: suscripciones.estado,
        })
        .from(suscripciones)
        .innerJoin(comercios, eq(suscripciones.comercio_id, comercios.id))
        .leftJoin(planes, eq(suscripciones.plan_id, planes.id))
        .where(
          and(
            eq(suscripciones.estado, 'activa'),
            gte(suscripciones.fecha_vencimiento, today),
            lte(suscripciones.fecha_vencimiento, en7Dias),
          ),
        )
        .orderBy(asc(suscripciones.fecha_vencimiento)),
      db
        .select({
          id: suscripciones.id,
          comercioId: comercios.id,
          comercioNombre: comercios.nombre,
          comercioEstado: comercios.estado,
          planNombre: planes.nombre,
          tipo: suscripciones.tipo,
          importe: suscripciones.importe,
          fechaVencimiento: suscripciones.fecha_vencimiento,
          estado: suscripciones.estado,
        })
        .from(suscripciones)
        .innerJoin(comercios, eq(suscripciones.comercio_id, comercios.id))
        .leftJoin(planes, eq(suscripciones.plan_id, planes.id))
        .where(lt(suscripciones.fecha_vencimiento, today))
        .orderBy(desc(suscripciones.fecha_vencimiento)),
    ]);

    return reply.send({
      pagados: pagados.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
      pendientes: pendientes.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
      proximosVencer,
      vencidos: vencidos.filter(
        (v) =>
          v.estado === 'vencida' ||
          v.comercioEstado === 'SUSCRIPCION_VENCIDA' ||
          v.comercioEstado === 'PRUEBA_VENCIDA' ||
          v.estado === 'activa',
      ),
    });
  });

  // 7. Registrar pago manual directo
  app.post('/pagos', async (request, reply) => {
    const body = crearPagoManualSchema.parse(request.body);
    const authUser = request.authUser;

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, body.comercioId))
      .limit(1);
    if (!comercio) throw new AppError(404, 'Comercio no encontrado.');

    const [plan] = await db.select().from(planes).where(eq(planes.id, body.planId)).limit(1);
    if (!plan) throw new AppError(404, 'Plan no encontrado.');

    const pagoCreado = await db.transaction(async (tx) => {
      let suscripcionId = body.suscripcionId ?? null;

      if (!suscripcionId) {
        const [subExistente] = await tx
          .select()
          .from(suscripciones)
          .where(
            and(
              eq(suscripciones.comercio_id, body.comercioId),
              eq(suscripciones.tipo, 'SUSCRIPCION'),
            ),
          )
          .orderBy(desc(suscripciones.created_at))
          .limit(1);

        if (subExistente) {
          suscripcionId = subExistente.id;
        } else {
          const [nuevaSub] = await tx
            .insert(suscripciones)
            .values({
              comercio_id: body.comercioId,
              plan_id: body.planId,
              tipo: 'SUSCRIPCION',
              periodo_facturacion: 'MENSUAL',
              importe: body.importe.toFixed(2),
              metodo_pago: body.metodoPago,
              fecha_inicio: body.fechaPago,
              fecha_vencimiento: body.fechaVencimientoResultante,
              estado: body.estado === 'PAGADO' ? 'activa' : 'pendiente',
            })
            .returning();
          suscripcionId = nuevaSub?.id ?? null;
        }
      }

      const [pago] = await tx
        .insert(pagos)
        .values({
          comercio_id: body.comercioId,
          plan_id: body.planId,
          suscripcion_id: suscripcionId,
          importe: body.importe.toFixed(2),
          fecha_pago: body.fechaPago,
          fecha_vencimiento_resultante: body.fechaVencimientoResultante,
          metodo_pago: body.metodoPago,
          observaciones: body.observaciones ?? null,
          estado: body.estado,
        })
        .returning();

      if (body.estado === 'PAGADO') {
        if (suscripcionId) {
          await tx
            .update(suscripciones)
            .set({
              plan_id: body.planId,
              fecha_vencimiento: body.fechaVencimientoResultante,
              estado: 'activa',
              updated_at: new Date(),
            })
            .where(eq(suscripciones.id, suscripcionId));
        }

        const estadoPrevio = comercio.estado as EstadoComercio;
        await tx
          .update(comercios)
          .set({
            plan_id: body.planId,
            fecha_vencimiento: body.fechaVencimientoResultante,
            estado: 'CLIENTE_ACTIVO',
            updated_at: new Date(),
          })
          .where(eq(comercios.id, comercio.id));

        if (estadoPrevio !== 'CLIENTE_ACTIVO') {
          await tx.insert(estado_historial).values({
            comercio_id: comercio.id,
            estado_anterior: estadoPrevio,
            estado_nuevo: 'CLIENTE_ACTIVO',
            motivo: 'Pago registrado en panel Superadmin',
            usuario_id: authUser?.sub ?? null,
          });
        }
      } else if (comercio.estado === 'CLIENTE_ACTIVO') {
        await tx
          .update(comercios)
          .set({ estado: 'PAGO_PENDIENTE', updated_at: new Date() })
          .where(eq(comercios.id, comercio.id));
      }

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'pagos',
          registroId: pago?.id ?? null,
          datosNuevos: {
            importe: body.importe,
            estado: body.estado,
            fechaVencimientoResultante: body.fechaVencimientoResultante,
          },
        },
        tx,
      );

      return pago;
    });

    await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.status(201).send({ pago: pagoCreado });
  });

  // 8. Confirmar pago pendiente como PAGADO
  app.put('/pagos/:id/estado', async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = z.object({ estado: z.enum(['PAGADO', 'PENDIENTE']) }).parse(request.body);
    const authUser = request.authUser;

    const [pago] = await db.select().from(pagos).where(eq(pagos.id, id)).limit(1);
    if (!pago) throw new AppError(404, 'Pago no encontrado.');

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, pago.comercio_id))
      .limit(1);

    await db.transaction(async (tx) => {
      await tx.update(pagos).set({ estado: body.estado }).where(eq(pagos.id, id));

      if (body.estado === 'PAGADO' && comercio) {
        if (pago.suscripcion_id && pago.fecha_vencimiento_resultante) {
          await tx
            .update(suscripciones)
            .set({
              fecha_vencimiento: pago.fecha_vencimiento_resultante,
              estado: 'activa',
              updated_at: new Date(),
            })
            .where(eq(suscripciones.id, pago.suscripcion_id));
        }

        const estadoPrev = comercio.estado;
        await tx
          .update(comercios)
          .set({
            estado: 'CLIENTE_ACTIVO',
            plan_id: pago.plan_id,
            fecha_vencimiento: pago.fecha_vencimiento_resultante ?? comercio.fecha_vencimiento,
            updated_at: new Date(),
          })
          .where(eq(comercios.id, comercio.id));

        if (estadoPrev !== 'CLIENTE_ACTIVO') {
          await tx.insert(estado_historial).values({
            comercio_id: comercio.id,
            estado_anterior: estadoPrev,
            estado_nuevo: 'CLIENTE_ACTIVO',
            motivo: 'Confirmación de pago pendiente',
            usuario_id: authUser?.sub ?? null,
          });
        }
      }

      await registrarAuditoria(
        {
          usuarioId: authUser?.sub ?? null,
          comercioId: pago.comercio_id,
          operacion: 'UPDATE_PAYMENT_STATUS',
          entidad: 'pagos',
          registroId: id,
          datosAnteriores: { estado: pago.estado },
          datosNuevos: { estado: body.estado },
        },
        tx,
      );
    });

    if (comercio) await invalidatePublicComercioCache(comercio.slug);
    await invalidateAdminDashboardCache();

    return reply.send({ ok: true, estado: body.estado });
  });

  // 9. Métodos de pago configurables
  app.get('/metodos-pago', async (_request, reply) => {
    const lista = await db.select().from(metodos_pago).orderBy(asc(metodos_pago.nombre));
    return reply.send({ metodosPago: lista });
  });

  app.post('/metodos-pago', async (request, reply) => {
    const body = crearMetodoPagoSchema.parse(request.body);
    const [existente] = await db
      .select({ id: metodos_pago.id })
      .from(metodos_pago)
      .where(eq(metodos_pago.codigo, body.codigo))
      .limit(1);

    if (existente) {
      throw new AppError(409, 'Ya existe un método de pago con ese código.');
    }

    const [nuevo] = await db
      .insert(metodos_pago)
      .values({ codigo: body.codigo, nombre: body.nombre, activo: true })
      .returning();

    return reply.status(201).send({ metodoPago: nuevo });
  });

  app.put('/metodos-pago/:id', async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = actualizarMetodoPagoSchema.parse(request.body);

    const [actual] = await db.select().from(metodos_pago).where(eq(metodos_pago.id, id)).limit(1);
    if (!actual) throw new AppError(404, 'Método de pago no encontrado.');

    const [actualizado] = await db
      .update(metodos_pago)
      .set({
        nombre: body.nombre ?? actual.nombre,
        activo: body.activo ?? actual.activo,
      })
      .where(eq(metodos_pago.id, id))
      .returning();

    return reply.send({ metodoPago: actualizado });
  });

  // 10. Solicitudes de contratación / cambio de plan desde comercios
  app.get('/solicitudes-plan', async (_request, reply) => {
    const lista = await db
      .select({
        id: solicitudes_plan.id,
        comercioId: solicitudes_plan.comercio_id,
        comercioNombre: comercios.nombre,
        comercioEstado: comercios.estado,
        planId: solicitudes_plan.plan_id,
        planNombre: planes.nombre,
        periodoSolicitado: solicitudes_plan.periodo_solicitado,
        mensaje: solicitudes_plan.mensaje,
        estado: solicitudes_plan.estado,
        createdAt: solicitudes_plan.created_at,
        atendidaEn: solicitudes_plan.atendida_en,
      })
      .from(solicitudes_plan)
      .innerJoin(comercios, eq(solicitudes_plan.comercio_id, comercios.id))
      .innerJoin(planes, eq(solicitudes_plan.plan_id, planes.id))
      .orderBy(desc(solicitudes_plan.created_at));

    return reply.send({
      solicitudes: lista.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        atendidaEn: s.atendidaEn ? s.atendidaEn.toISOString() : null,
      })),
    });
  });

  app.put('/solicitudes-plan/:id', async (request, reply) => {
    const { id } = idParam.parse(request.params);
    const body = z.object({ estado: z.enum(['ATENDIDA', 'RECHAZADA']) }).parse(request.body);

    const [actualizada] = await db
      .update(solicitudes_plan)
      .set({ estado: body.estado, atendida_en: new Date() })
      .where(eq(solicitudes_plan.id, id))
      .returning();

    if (!actualizada) throw new AppError(404, 'Solicitud no encontrada.');
    await invalidateAdminDashboardCache();
    return reply.send({ solicitud: actualizada });
  });
}
