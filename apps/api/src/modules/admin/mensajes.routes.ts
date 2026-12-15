import { and, asc, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { comercios, mensajes_soporte } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { estaEscribiendo, marcarEscribiendo } from '../../lib/typing-status.js';

const enviarMensajeSchema = z
  .object({
    contenido: z.string().trim().max(1000, 'Máximo 1000 caracteres').optional().default(''),
    imagenBase64: z
      .string()
      .regex(/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i, 'Formato de imagen inválido')
      .max(3_000_000, 'La imagen excede el tamaño máximo permitido')
      .optional(),
  })
  .refine((d) => d.contenido.length > 0 || Boolean(d.imagenBase64), {
    message: 'Debes escribir un mensaje o adjuntar una imagen',
  });

const comercioIdParams = z.object({
  comercioId: z.string().uuid('ID de comercio inválido'),
});

export async function adminMensajesRoutes(app: FastifyInstance): Promise<void> {
  // Bandeja de conversaciones por comercio + total de no leídos
  app.get('/mensajes', async (_request, reply) => {
    const [listaComercios, todosMensajes] = await Promise.all([
      db
        .select({
          id: comercios.id,
          nombre: comercios.nombre,
          estado: comercios.estado,
        })
        .from(comercios)
        .orderBy(asc(comercios.nombre)),
      db.select().from(mensajes_soporte).orderBy(desc(mensajes_soporte.created_at)),
    ]);

    const ultimoPorComercio = new Map<string, (typeof todosMensajes)[number]>();
    const noLeidosPorComercio = new Map<string, number>();
    let totalNoLeidos = 0;

    for (const m of todosMensajes) {
      if (!ultimoPorComercio.has(m.comercio_id)) {
        ultimoPorComercio.set(m.comercio_id, m);
      }
      if (m.remitente_rol !== 'superadmin' && !m.leido) {
        noLeidosPorComercio.set(m.comercio_id, (noLeidosPorComercio.get(m.comercio_id) ?? 0) + 1);
        totalNoLeidos++;
      }
    }

    const conversaciones = listaComercios
      .filter((c) => ultimoPorComercio.has(c.id))
      .map((c) => {
        const ultimo = ultimoPorComercio.get(c.id);
        return {
          comercioId: c.id,
          comercioNombre: c.nombre,
          comercioEstado: c.estado,
          noLeidos: noLeidosPorComercio.get(c.id) ?? 0,
          ultimoMensaje: ultimo
            ? {
                contenido: ultimo.contenido,
                remitenteRol: ultimo.remitente_rol,
                createdAt: ultimo.created_at.toISOString(),
              }
            : null,
        };
      })
      .sort((a, b) => {
        if (a.noLeidos !== b.noLeidos) return b.noLeidos - a.noLeidos;
        const tA = a.ultimoMensaje ? Date.parse(a.ultimoMensaje.createdAt) : 0;
        const tB = b.ultimoMensaje ? Date.parse(b.ultimoMensaje.createdAt) : 0;
        return tB - tA;
      });

    return reply.send({ conversaciones, totalNoLeidos });
  });

  // Obtener mensajes de un comercio y marcar como leídos los enviados por el comercio
  app.get('/mensajes/:comercioId', async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);

    const [comercio] = await db
      .select({ id: comercios.id, nombre: comercios.nombre, estado: comercios.estado })
      .from(comercios)
      .where(eq(comercios.id, comercioId))
      .limit(1);

    if (!comercio) throw new AppError(404, 'Comercio no encontrado.');

    await db
      .update(mensajes_soporte)
      .set({ leido: true })
      .where(
        and(
          eq(mensajes_soporte.comercio_id, comercioId),
          eq(mensajes_soporte.remitente_rol, 'admin_comercio'),
          eq(mensajes_soporte.leido, false),
        ),
      );

    const lista = await db
      .select()
      .from(mensajes_soporte)
      .where(eq(mensajes_soporte.comercio_id, comercioId))
      .orderBy(asc(mensajes_soporte.created_at));

    return reply.send({
      comercio,
      otroEscribiendo: estaEscribiendo(comercioId, 'admin_comercio'),
      mensajes: lista.map((m) => ({
        id: m.id,
        comercioId: m.comercio_id,
        remitenteRol: m.remitente_rol,
        remitenteNombre: m.remitente_nombre,
        contenido: m.contenido,
        imagenBase64: m.imagen_base64 ?? null,
        leido: m.leido,
        createdAt: m.created_at.toISOString(),
      })),
    });
  });

  app.post('/mensajes/:comercioId/escribiendo', async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);
    marcarEscribiendo(comercioId, 'superadmin');
    return reply.send({ ok: true });
  });

  // Responder mensaje a un comercio
  app.post('/mensajes/:comercioId', async (request, reply) => {
    const { comercioId } = comercioIdParams.parse(request.params);
    const authUser = request.authUser;
    if (!authUser) throw new AppError(401, 'No autorizado.');

    const body = enviarMensajeSchema.parse(request.body);

    const [comercio] = await db
      .select({ id: comercios.id })
      .from(comercios)
      .where(eq(comercios.id, comercioId))
      .limit(1);

    if (!comercio) throw new AppError(404, 'Comercio no encontrado.');

    const [nuevo] = await db
      .insert(mensajes_soporte)
      .values({
        comercio_id: comercioId,
        remitente_rol: 'superadmin',
        remitente_id: authUser.sub,
        remitente_nombre: authUser.nombre,
        contenido: body.contenido,
        imagen_base64: body.imagenBase64 ?? null,
        leido: false,
      })
      .returning();

    return reply.status(201).send({
      mensaje: nuevo
        ? {
            id: nuevo.id,
            comercioId: nuevo.comercio_id,
            remitenteRol: nuevo.remitente_rol,
            remitenteNombre: nuevo.remitente_nombre,
            contenido: nuevo.contenido,
            imagenBase64: nuevo.imagen_base64 ?? null,
            leido: nuevo.leido,
            createdAt: nuevo.created_at.toISOString(),
          }
        : null,
    });
  });
}
