import { randomUUID } from 'node:crypto';
import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  canjes,
  clientes,
  planes,
  programas_fidelizacion,
  sellos,
  tarjetas,
  usuarios_comercio,
} from '../../db/schema/index.js';
import { assertSameComercio, requireComercioOperativo } from '../../middleware/auth.js';
import { AppError } from '../../lib/errors.js';
import { registrarAuditoria } from '../../lib/audit.js';

const crearClienteSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  telefono: z
    .string()
    .trim()
    .regex(/^\d{7,15}$/, 'El teléfono debe tener entre 7 y 15 dígitos numéricos'),
});

const clienteIdParams = z.object({
  id: z.string().uuid('ID de cliente inválido'),
});

export async function comercioClientesRoutes(app: FastifyInstance): Promise<void> {
  // Búsqueda por nombre o teléfono dentro del comercio autenticado
  app.get('/clientes', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const query = request.query as { q?: string; telefono?: string };
    const termino = (query.q ?? query.telefono ?? '').trim();

    const condicionBase = eq(clientes.comercio_id, comercio.id);
    const whereClause = termino
      ? and(
          condicionBase,
          or(ilike(clientes.nombre, `%${termino}%`), ilike(clientes.telefono, `%${termino}%`)),
        )
      : condicionBase;

    const listaClientes = await db
      .select()
      .from(clientes)
      .where(whereClause)
      .orderBy(desc(clientes.created_at))
      .limit(100);

    if (listaClientes.length === 0) {
      return reply.send({
        clientes: [],
        ofrecerRegistro: Boolean(termino),
        mensaje: termino ? 'No se encontró ningún cliente con ese criterio' : null,
      });
    }

    const todasTarjetas = await db
      .select()
      .from(tarjetas)
      .where(eq(tarjetas.comercio_id, comercio.id))
      .orderBy(desc(tarjetas.created_at));

    const tarjetaPorCliente = new Map<string, (typeof todasTarjetas)[number]>();
    for (const t of todasTarjetas) {
      const prev = tarjetaPorCliente.get(t.cliente_id);
      if (!prev || (prev.estado === 'canjeada' && t.estado !== 'canjeada')) {
        tarjetaPorCliente.set(t.cliente_id, t);
      }
    }

    return reply.send({
      clientes: listaClientes.map((c) => {
        const t = tarjetaPorCliente.get(c.id);
        return {
          id: c.id,
          comercioId: c.comercio_id,
          nombre: c.nombre,
          telefono: c.telefono,
          tokenEnlace: c.token_enlace,
          createdAt: c.created_at.toISOString(),
          tarjetaActual: t
            ? {
                id: t.id,
                sellosAcumulados: t.sellos_acumulados,
                sellosNecesariosSnapshot: t.sellos_necesarios_snapshot,
                recompensaSnapshot: t.recompensa_snapshot,
                estado: t.estado,
              }
            : null,
        };
      }),
      ofrecerRegistro: false,
      mensaje: null,
    });
  });

  // Registrar nuevo cliente manualmente (requiere comercio operativo)
  app.post('/clientes', { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

    const body = crearClienteSchema.parse(request.body);

    const [existente] = await db
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.comercio_id, comercio.id), eq(clientes.telefono, body.telefono)))
      .limit(1);

    if (existente) {
      throw new AppError(409, 'Ya existe un cliente registrado con ese número de teléfono.');
    }

    if (comercio.planId) {
      const [plan] = await db
        .select({ limiteClientes: planes.limite_clientes })
        .from(planes)
        .where(eq(planes.id, comercio.planId))
        .limit(1);
      if (plan?.limiteClientes != null) {
        const [conteo] = await db
          .select({ total: count(clientes.id) })
          .from(clientes)
          .where(eq(clientes.comercio_id, comercio.id));
        if (Number(conteo?.total ?? 0) >= plan.limiteClientes) {
          throw new AppError(403, 'Has alcanzado el límite de clientes de tu plan actual.');
        }
      }
    }

    const [programa] = await db
      .select()
      .from(programas_fidelizacion)
      .where(
        and(
          eq(programas_fidelizacion.comercio_id, comercio.id),
          eq(programas_fidelizacion.estado, 'activo'),
        ),
      )
      .limit(1);

    if (!programa) {
      throw new AppError(
        422,
        'Debes tener un programa de fidelización activo antes de registrar clientes.',
      );
    }

    const result = await db.transaction(async (tx) => {
      const [nuevoCliente] = await tx
        .insert(clientes)
        .values({
          comercio_id: comercio.id,
          nombre: body.nombre,
          telefono: body.telefono,
          token_enlace: randomUUID(),
        })
        .returning();

      if (!nuevoCliente) {
        throw new AppError(500, 'No se pudo registrar el cliente.');
      }

      const [tarjeta] = await tx
        .insert(tarjetas)
        .values({
          cliente_id: nuevoCliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: 'activa',
        })
        .returning();

      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'clientes',
          registroId: nuevoCliente.id,
          datosNuevos: { nombre: body.nombre, telefono: body.telefono },
        },
        tx,
      );

      return { cliente: nuevoCliente, tarjeta };
    });

    return reply.status(201).send({
      cliente: {
        id: result.cliente.id,
        comercioId: result.cliente.comercio_id,
        nombre: result.cliente.nombre,
        telefono: result.cliente.telefono,
        tokenEnlace: result.cliente.token_enlace,
        createdAt: result.cliente.created_at.toISOString(),
      },
      tarjeta: result.tarjeta,
    });
  });

  // Consultar tarjeta activa de un cliente específico (con guardia multitenant)
  app.get('/clientes/:id/tarjeta', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const { id } = clienteIdParams.parse(request.params);

    const [cliente] = await db.select().from(clientes).where(eq(clientes.id, id)).limit(1);
    if (!cliente) {
      throw new AppError(404, 'Cliente no encontrado.');
    }

    await assertSameComercio(request, cliente.comercio_id);

    const [programa] = await db
      .select()
      .from(programas_fidelizacion)
      .where(eq(programas_fidelizacion.comercio_id, comercio.id))
      .limit(1);

    const listaTarjetas = await db
      .select()
      .from(tarjetas)
      .where(and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, comercio.id)))
      .orderBy(desc(tarjetas.created_at));

    let tarjetaActual =
      listaTarjetas.find((t) => t.estado === 'completada') ??
      listaTarjetas.find((t) => t.estado === 'activa') ??
      listaTarjetas[0];

    if (!tarjetaActual && programa) {
      const [creada] = await db
        .insert(tarjetas)
        .values({
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: 'activa',
        })
        .returning();
      tarjetaActual = creada;
    }

    const [historialSellos, historialCanjes] = await Promise.all([
      db
        .select({
          id: sellos.id,
          transactionId: sellos.transaction_id,
          tarjetaId: sellos.tarjeta_id,
          acreditadoEn: sellos.acreditado_en,
          operadoPor: usuarios_comercio.nombre,
        })
        .from(sellos)
        .innerJoin(usuarios_comercio, eq(sellos.empleado_id, usuarios_comercio.id))
        .where(and(eq(sellos.cliente_id, cliente.id), eq(sellos.comercio_id, comercio.id)))
        .orderBy(desc(sellos.acreditado_en))
        .limit(50),
      db
        .select({
          id: canjes.id,
          tarjetaId: canjes.tarjeta_id,
          descripcionRecompensa: canjes.descripcion_recompensa,
          canjeadoEn: canjes.canjeado_en,
          operadoPor: usuarios_comercio.nombre,
        })
        .from(canjes)
        .innerJoin(usuarios_comercio, eq(canjes.empleado_id, usuarios_comercio.id))
        .where(and(eq(canjes.cliente_id, cliente.id), eq(canjes.comercio_id, comercio.id)))
        .orderBy(desc(canjes.canjeado_en))
        .limit(50),
    ]);

    return reply.send({
      cliente: {
        id: cliente.id,
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        tokenEnlace: cliente.token_enlace,
        createdAt: cliente.created_at.toISOString(),
      },
      tarjeta: tarjetaActual
        ? {
            id: tarjetaActual.id,
            sellosAcumulados: tarjetaActual.sellos_acumulados,
            sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
            recompensaSnapshot:
              tarjetaActual.recompensa_snapshot ?? programa?.descripcion_recompensa ?? '',
            estado: tarjetaActual.estado,
            updatedAt: tarjetaActual.updated_at.toISOString(),
          }
        : null,
      historialSellos: historialSellos.map((s) => ({
        ...s,
        acreditadoEn: s.acreditadoEn.toISOString(),
      })),
      historialCanjes: historialCanjes.map((c) => ({
        ...c,
        canjeadoEn: c.canjeadoEn.toISOString(),
      })),
    });
  });
}
