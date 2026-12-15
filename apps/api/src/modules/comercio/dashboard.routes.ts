import { count, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../../db/index.js';
import {
  canjes,
  clientes,
  comercios,
  planes,
  programas_fidelizacion,
  sellos,
  tarjetas,
  transacciones,
  usuarios_comercio,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { esComercioOperativo } from '../../lib/state-machine.js';

export async function comercioDashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get('/dashboard', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const [
      [cliCount],
      [selloCount],
      [completadasCount],
      [canjeCount],
      [programa],
      planRows,
      ultimosMovimientos,
    ] = await Promise.all([
      db
        .select({ total: count(clientes.id) })
        .from(clientes)
        .where(eq(clientes.comercio_id, comercio.id)),
      db
        .select({ total: count(sellos.id) })
        .from(sellos)
        .where(eq(sellos.comercio_id, comercio.id)),
      db
        .select({ total: count(tarjetas.id) })
        .from(tarjetas)
        .where(eq(tarjetas.comercio_id, comercio.id)),
      db
        .select({ total: count(canjes.id) })
        .from(canjes)
        .where(eq(canjes.comercio_id, comercio.id)),
      db
        .select()
        .from(programas_fidelizacion)
        .where(eq(programas_fidelizacion.comercio_id, comercio.id))
        .limit(1),
      comercio.planId
        ? db.select().from(planes).where(eq(planes.id, comercio.planId)).limit(1)
        : Promise.resolve([]),
      db
        .select({
          id: transacciones.id,
          tipo: transacciones.tipo,
          descripcion: transacciones.descripcion,
          createdAt: transacciones.created_at,
          clienteNombre: clientes.nombre,
          clienteTelefono: clientes.telefono,
          operadoPor: usuarios_comercio.nombre,
        })
        .from(transacciones)
        .innerJoin(clientes, eq(transacciones.cliente_id, clientes.id))
        .innerJoin(usuarios_comercio, eq(transacciones.usuario_id, usuarios_comercio.id))
        .where(eq(transacciones.comercio_id, comercio.id))
        .orderBy(desc(transacciones.created_at))
        .limit(8),
    ]);

    const tarjetasCompletadasRows = await db
      .select({ estado: tarjetas.estado })
      .from(tarjetas)
      .where(eq(tarjetas.comercio_id, comercio.id));
    const totalTarjetasCompletadas = tarjetasCompletadasRows.filter(
      (t) => t.estado === 'completada' || t.estado === 'canjeada',
    ).length;

    void completadasCount;

    return reply.send({
      metricas: {
        totalClientes: Number(cliCount?.total ?? 0),
        sellosEntregados: Number(selloCount?.total ?? 0),
        tarjetasCompletadas: totalTarjetasCompletadas,
        recompensasCanjeadas: Number(canjeCount?.total ?? 0),
      },
      comercio: {
        ...comercio,
        operativo: esComercioOperativo(comercio.estado),
        planNombre: planRows[0]?.nombre ?? null,
      },
      programa: programa
        ? {
            id: programa.id,
            nombre: programa.nombre,
            sellosNecesarios: programa.sellos_necesarios,
            descripcionRecompensa: programa.descripcion_recompensa,
            logoUrl: programa.logo_url,
            colorPrimario: programa.color_primario,
            colorSecundario: programa.color_secundario,
            estado: programa.estado,
          }
        : null,
      movimientosRecientes: ultimosMovimientos.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  });

  app.get('/politicas', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');
    const [row] = await db
      .select({ politicas_aceptadas_at: comercios.politicas_aceptadas_at })
      .from(comercios)
      .where(eq(comercios.id, comercio.id))
      .limit(1);
    return reply.send({ aceptadas: Boolean(row?.politicas_aceptadas_at) });
  });

  app.post('/aceptar-politicas', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');
    const now = new Date();
    await db
      .update(comercios)
      .set({ politicas_aceptadas_at: now, updated_at: now })
      .where(eq(comercios.id, comercio.id));
    return reply.send({ ok: true, aceptadas: true });
  });
}
