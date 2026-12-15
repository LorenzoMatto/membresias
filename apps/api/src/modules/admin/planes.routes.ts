import { count, eq, inArray, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { comercios, planes } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { invalidateAdminDashboardCache } from '../../lib/cache.js';

const planSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del plan es obligatorio')
    .max(60, 'Máximo 60 caracteres'),
  precioMensual: z.coerce
    .number()
    .min(1, 'El precio mensual debe ser mayor a 0')
    .max(99999999, 'Precio mensual fuera de rango'),
  precioAnual: z.coerce
    .number()
    .min(1, 'El precio anual debe ser mayor a 0')
    .max(99999999, 'Precio anual fuera de rango')
    .nullable()
    .optional(),
  descripcion: z.string().trim().max(300, 'Máximo 300 caracteres').nullable().optional(),
  limiteClientes: z.coerce
    .number()
    .int()
    .positive('Debe ser un entero positivo')
    .nullable()
    .optional(),
  limiteTransacciones: z.coerce
    .number()
    .int()
    .positive('Debe ser un entero positivo')
    .nullable()
    .optional(),
  limiteUsuarios: z.coerce
    .number()
    .int()
    .positive('Debe ser un entero positivo')
    .nullable()
    .optional(),
  funcionalidades: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  estado: z.enum(['activo', 'inactivo']).default('activo'),
});

const planParamsSchema = z.object({
  id: z.string().uuid('ID de plan inválido'),
});

export async function adminPlanesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/planes', async (_request, reply) => {
    const listaPlanes = await db.select().from(planes).orderBy(planes.precio_mensual);

    const conteos = await db
      .select({
        planId: comercios.plan_id,
        total: count(comercios.id),
      })
      .from(comercios)
      .groupBy(comercios.plan_id);

    const conteoMap = new Map<string, number>();
    for (const row of conteos) {
      if (row.planId) {
        conteoMap.set(row.planId, Number(row.total));
      }
    }

    return reply.send({
      planes: listaPlanes.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        precioMensual: p.precio_mensual,
        precioAnual: p.precio_anual,
        descripcion: p.descripcion,
        limiteClientes: p.limite_clientes,
        limiteTransacciones: p.limite_transacciones,
        limiteUsuarios: p.limite_usuarios,
        funcionalidades: p.funcionalidades,
        estado: p.estado,
        comerciosAsignados: conteoMap.get(p.id) ?? 0,
        createdAt: p.created_at.toISOString(),
      })),
    });
  });

  app.post('/planes', async (request, reply) => {
    const body = planSchema.parse(request.body);
    const authUser = request.authUser;

    const [existente] = await db
      .select({ id: planes.id })
      .from(planes)
      .where(eq(planes.nombre, body.nombre))
      .limit(1);

    if (existente) {
      throw new AppError(409, 'Ya existe un plan con ese nombre.');
    }

    const [nuevo] = await db
      .insert(planes)
      .values({
        nombre: body.nombre,
        precio_mensual: body.precioMensual.toFixed(2),
        precio_anual: body.precioAnual != null ? body.precioAnual.toFixed(2) : null,
        descripcion: body.descripcion ?? null,
        limite_clientes: body.limiteClientes ?? null,
        limite_transacciones: body.limiteTransacciones ?? null,
        limite_usuarios: body.limiteUsuarios ?? null,
        funcionalidades: body.funcionalidades ?? [],
        estado: body.estado,
      })
      .returning();

    if (!nuevo) {
      throw new AppError(500, 'No se pudo crear el plan.');
    }

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: 'CREATE',
      entidad: 'planes',
      registroId: nuevo.id,
      datosNuevos: { nombre: nuevo.nombre, precioMensual: nuevo.precio_mensual },
    });

    return reply.status(201).send({
      plan: {
        id: nuevo.id,
        nombre: nuevo.nombre,
        precioMensual: nuevo.precio_mensual,
        precioAnual: nuevo.precio_anual,
        descripcion: nuevo.descripcion,
        limiteClientes: nuevo.limite_clientes,
        limiteTransacciones: nuevo.limite_transacciones,
        limiteUsuarios: nuevo.limite_usuarios,
        funcionalidades: nuevo.funcionalidades,
        estado: nuevo.estado,
        comerciosAsignados: 0,
        createdAt: nuevo.created_at.toISOString(),
      },
    });
  });

  app.put('/planes/:id', async (request, reply) => {
    const { id } = planParamsSchema.parse(request.params);
    const body = planSchema.parse(request.body);
    const authUser = request.authUser;

    const [actual] = await db.select().from(planes).where(eq(planes.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, 'Plan no encontrado.');
    }

    const [duplicado] = await db
      .select({ id: planes.id })
      .from(planes)
      .where(eq(planes.nombre, body.nombre))
      .limit(1);

    if (duplicado && duplicado.id !== id) {
      throw new AppError(409, 'Ya existe un plan con ese nombre.');
    }

    const [actualizado] = await db
      .update(planes)
      .set({
        nombre: body.nombre,
        precio_mensual: body.precioMensual.toFixed(2),
        precio_anual: body.precioAnual != null ? body.precioAnual.toFixed(2) : null,
        descripcion: body.descripcion ?? null,
        limite_clientes: body.limiteClientes ?? null,
        limite_transacciones: body.limiteTransacciones ?? null,
        limite_usuarios: body.limiteUsuarios ?? null,
        funcionalidades: body.funcionalidades ?? [],
        estado: body.estado,
        updated_at: new Date(),
      })
      .where(eq(planes.id, id))
      .returning();

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: 'UPDATE',
      entidad: 'planes',
      registroId: id,
      datosAnteriores: { nombre: actual.nombre, precioMensual: actual.precio_mensual },
      datosNuevos: { nombre: body.nombre, precioMensual: body.precioMensual },
    });

    await invalidateAdminDashboardCache();

    return reply.send({ plan: actualizado });
  });

  app.delete('/planes/:id', async (request, reply) => {
    const { id } = planParamsSchema.parse(request.params);
    const authUser = request.authUser;

    const [actual] = await db.select().from(planes).where(eq(planes.id, id)).limit(1);
    if (!actual) {
      throw new AppError(404, 'Plan no encontrado.');
    }

    const asignados = await db
      .select({ id: comercios.id, nombre: comercios.nombre })
      .from(comercios)
      .where(eq(comercios.plan_id, id));

    const activos = await db
      .select({ id: comercios.id, nombre: comercios.nombre })
      .from(comercios)
      .where(inArray(comercios.estado, ['PRUEBA_ACTIVA', 'CLIENTE_ACTIVO', 'PAGO_PENDIENTE']));

    const activosDelPlan = asignados.filter((c) => activos.some((a) => a.id === c.id));
    if (activosDelPlan.length > 0) {
      const nombres = activosDelPlan.map((c) => c.nombre).join(', ');
      throw new AppError(
        409,
        `No se puede eliminar el plan porque tiene ${activosDelPlan.length} comercios asignados: ${nombres}`,
      );
    }

    if (asignados.length > 0) {
      await db.update(comercios).set({ plan_id: null }).where(eq(comercios.plan_id, id));
    }

    await db.delete(planes).where(eq(planes.id, id));

    await registrarAuditoria({
      usuarioId: authUser?.sub ?? null,
      operacion: 'DELETE',
      entidad: 'planes',
      registroId: id,
      datosAnteriores: { nombre: actual.nombre },
    });

    return reply.send({ ok: true });
  });

  // Referencia explícita para evitar importaciones sin usar si fuera necesario
  void ne;
}
