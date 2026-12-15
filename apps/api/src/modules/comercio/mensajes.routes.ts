import { and, asc, count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { mensajes_soporte } from '../../db/schema/index.js';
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

export async function comercioMensajesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/mensajes', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const query = request.query as { marcarLeidos?: string };

    if (query.marcarLeidos === '1') {
      await db
        .update(mensajes_soporte)
        .set({ leido: true })
        .where(
          and(
            eq(mensajes_soporte.comercio_id, comercio.id),
            eq(mensajes_soporte.remitente_rol, 'superadmin'),
            eq(mensajes_soporte.leido, false),
          ),
        );
    }

    const [lista, [noLeidosRow]] = await Promise.all([
      db
        .select()
        .from(mensajes_soporte)
        .where(eq(mensajes_soporte.comercio_id, comercio.id))
        .orderBy(asc(mensajes_soporte.created_at)),
      db
        .select({ total: count(mensajes_soporte.id) })
        .from(mensajes_soporte)
        .where(
          and(
            eq(mensajes_soporte.comercio_id, comercio.id),
            eq(mensajes_soporte.remitente_rol, 'superadmin'),
            eq(mensajes_soporte.leido, false),
          ),
        ),
    ]);

    return reply.send({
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
      noLeidos: Number(noLeidosRow?.total ?? 0),
      otroEscribiendo: estaEscribiendo(comercio.id, 'superadmin'),
    });
  });

  app.post('/mensajes/escribiendo', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');
    marcarEscribiendo(comercio.id, 'admin_comercio');
    return reply.send({ ok: true });
  });

  app.post('/mensajes', async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

    const body = enviarMensajeSchema.parse(request.body);

    const [nuevo] = await db
      .insert(mensajes_soporte)
      .values({
        comercio_id: comercio.id,
        remitente_rol: 'admin_comercio',
        remitente_id: authUser.sub,
        remitente_nombre: `${authUser.nombre} (${comercio.nombre})`.slice(0, 120),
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
