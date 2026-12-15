import { and, desc, eq, ilike, or, sql as drizzleSql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  canjes,
  clientes,
  programas_fidelizacion,
  sellos,
  tarjetas,
  transacciones,
  usuarios_comercio,
} from '../../db/schema/index.js';
import { assertSameComercio, requireComercioOperativo } from '../../middleware/auth.js';
import { AppError } from '../../lib/errors.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { consumirQRPersonalToken, verificarQRPersonalToken } from '../qr/qr.service.js';

const previsualizarSchema = z.object({
  qrToken: z.string().trim().min(1, 'Código QR inválido'),
});

const acreditarSelloSchema = z
  .object({
    qrToken: z.string().trim().min(1).optional(),
    clienteId: z.string().uuid('Cliente inválido').optional(),
    transactionId: z.string().uuid('Identificador de transacción inválido'),
  })
  .refine((data) => Boolean(data.qrToken || data.clienteId), {
    message: 'Se requiere qrToken o clienteId para acreditar el sello',
  });

const registrarCanjeSchema = z.object({
  tarjetaId: z.string().uuid('Tarjeta inválida'),
  transactionId: z.string().uuid('Identificador de transacción inválido'),
});

export async function comercioSellosRoutes(app: FastifyInstance): Promise<void> {
  // Paso 1 obligatorio: escanear QR personal y previsualizar al cliente SIN acreditar sello todavía
  app.post(
    '/sellos/previsualizar',
    { preHandler: requireComercioOperativo },
    async (request, reply) => {
      const comercio = request.comercioContext;
      if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

      const { qrToken } = previsualizarSchema.parse(request.body);
      const decoded = await verificarQRPersonalToken(app, qrToken);

      if (decoded.comercioId !== comercio.id) {
        throw new AppError(
          403,
          'Código QR no reconocido. Verifica que sea el código del cliente para este comercio.',
        );
      }

      const [cliente] = await db
        .select()
        .from(clientes)
        .where(and(eq(clientes.id, decoded.clienteId), eq(clientes.comercio_id, comercio.id)))
        .limit(1);

      if (!cliente) {
        throw new AppError(
          404,
          'QR no válido o expirado. Pide al cliente que actualice su tarjeta.',
        );
      }

      const listaTarjetas = await db
        .select()
        .from(tarjetas)
        .where(and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, comercio.id)))
        .orderBy(desc(tarjetas.created_at));

      const tarjetaActual =
        listaTarjetas.find((t) => t.estado === 'completada') ??
        listaTarjetas.find((t) => t.estado === 'activa') ??
        listaTarjetas[0];

      if (!tarjetaActual) {
        throw new AppError(404, 'El cliente no tiene una tarjeta activa.');
      }

      return reply.send({
        cliente: {
          id: cliente.id,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
        },
        tarjeta: {
          id: tarjetaActual.id,
          sellosAcumulados: tarjetaActual.sellos_acumulados,
          sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
          recompensaSnapshot: tarjetaActual.recompensa_snapshot,
          estado: tarjetaActual.estado,
        },
        qrToken,
      });
    },
  );

  // Paso 2 obligatorio: confirmación explícita para acreditar 1 sello con idempotencia
  app.post('/sellos', { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

    const body = acreditarSelloSchema.parse(request.body);

    let targetClienteId = body.clienteId ?? '';
    if (body.qrToken) {
      const decoded = await verificarQRPersonalToken(app, body.qrToken);
      if (decoded.comercioId !== comercio.id) {
        throw new AppError(
          403,
          'Código QR no reconocido. Verifica que sea el código del cliente para este comercio.',
        );
      }
      targetClienteId = decoded.clienteId;
      await consumirQRPersonalToken(decoded);
    }

    const [cliente] = await db
      .select()
      .from(clientes)
      .where(eq(clientes.id, targetClienteId))
      .limit(1);

    if (!cliente) {
      throw new AppError(404, 'Cliente no encontrado.');
    }

    await assertSameComercio(request, cliente.comercio_id);

    const resultado = await db.transaction(async (tx) => {
      // Buscar tarjeta activa o completada del cliente
      const listaTarjetas = await tx
        .select()
        .from(tarjetas)
        .where(and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, comercio.id)))
        .orderBy(desc(tarjetas.created_at));

      let tarjetaActual =
        listaTarjetas.find((t) => t.estado === 'activa') ??
        listaTarjetas.find((t) => t.estado === 'completada');

      if (!tarjetaActual) {
        const [programa] = await tx
          .select()
          .from(programas_fidelizacion)
          .where(eq(programas_fidelizacion.comercio_id, comercio.id))
          .limit(1);

        if (!programa) {
          throw new AppError(422, 'No hay un programa de fidelización configurado.');
        }

        const [creada] = await tx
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

      if (!tarjetaActual) {
        throw new AppError(500, 'No se pudo obtener la tarjeta del cliente.');
      }

      if (tarjetaActual.estado === 'completada') {
        throw new AppError(
          409,
          'Esta tarjeta ya completó todos los sellos. Registra el canje de recompensa antes de acreditar nuevos sellos.',
        );
      }

      // Idempotencia por transaction_id (ON CONFLICT DO NOTHING)
      const [insertedSello] = await tx
        .insert(sellos)
        .values({
          transaction_id: body.transactionId,
          tarjeta_id: tarjetaActual.id,
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          empleado_id: authUser.sub,
        })
        .onConflictDoNothing({ target: sellos.transaction_id })
        .returning();

      if (!insertedSello) {
        return { duplicated: true as const };
      }

      const nuevosSellos = tarjetaActual.sellos_acumulados + 1;
      const completada = nuevosSellos >= tarjetaActual.sellos_necesarios_snapshot;
      const nuevoEstado = completada ? 'completada' : 'activa';

      const [tarjetaActualizada] = await tx
        .update(tarjetas)
        .set({
          sellos_acumulados: nuevosSellos,
          estado: nuevoEstado,
          updated_at: new Date(),
        })
        .where(eq(tarjetas.id, tarjetaActual.id))
        .returning();

      await tx.insert(transacciones).values({
        transaction_id: body.transactionId,
        comercio_id: comercio.id,
        cliente_id: cliente.id,
        tarjeta_id: tarjetaActual.id,
        usuario_id: authUser.sub,
        tipo: 'SELLO',
        referencia_id: insertedSello.id,
        descripcion: `Sello ${nuevosSellos}/${tarjetaActual.sellos_necesarios_snapshot} acreditado`,
      });

      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'sellos',
          registroId: insertedSello.id,
          datosNuevos: {
            transactionId: body.transactionId,
            clienteId: cliente.id,
            tarjetaId: tarjetaActual.id,
            sellosAcumulados: nuevosSellos,
          },
        },
        tx,
      );

      return {
        duplicated: false as const,
        sello: insertedSello,
        tarjeta: tarjetaActualizada,
        mostrarOpcionCanje: completada,
      };
    });

    if (resultado.duplicated) {
      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: 'DUPLICATE_STAMP_ATTEMPT',
        entidad: 'sellos',
        datosNuevos: { transactionId: body.transactionId, clienteId: cliente.id },
      });
      throw new AppError(409, 'Operación duplicada. Este sello ya fue registrado anteriormente.');
    }

    return reply.status(201).send({
      sello: {
        id: resultado.sello.id,
        transactionId: resultado.sello.transaction_id,
        acreditadoEn: resultado.sello.acreditado_en.toISOString(),
      },
      tarjeta: resultado.tarjeta,
      mostrarOpcionCanje: resultado.mostrarOpcionCanje,
    });
  });

  // Canje atómico de recompensa: marca tarjeta como 'canjeada' y crea nueva tarjeta en 0
  app.post('/canjes', { preHandler: requireComercioOperativo }, async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

    const body = registrarCanjeSchema.parse(request.body);

    const resultado = await db.transaction(async (tx) => {
      const [tarjeta] = await tx
        .select()
        .from(tarjetas)
        .where(eq(tarjetas.id, body.tarjetaId))
        .limit(1);

      if (!tarjeta) {
        throw new AppError(404, 'Tarjeta no encontrada.');
      }

      if (tarjeta.comercio_id !== comercio.id) {
        throw new AppError(403, 'No tienes permiso para acceder a esta sección.');
      }

      if (tarjeta.estado === 'canjeada') {
        throw new AppError(409, 'Esta tarjeta ya fue canjeada anteriormente.');
      }

      if (tarjeta.estado !== 'completada') {
        throw new AppError(
          422,
          'No es posible canjear: la tarjeta no tiene todos los sellos requeridos.',
        );
      }

      const [programa] = await tx
        .select()
        .from(programas_fidelizacion)
        .where(eq(programas_fidelizacion.comercio_id, comercio.id))
        .orderBy(desc(programas_fidelizacion.updated_at))
        .limit(1);

      const premiosDesbloqueados = (programa?.premios_casillas ?? [])
        .filter((p) => p.selloNumero <= tarjeta.sellos_acumulados)
        .sort((a, b) => a.selloNumero - b.selloNumero)
        .map((p) => `${p.selloNumero}ª visita: ${p.premio}`);

      const recompensaBase =
        programa?.descripcion_recompensa ??
        tarjeta.recompensa_snapshot ??
        'Recompensa del programa';

      const descripcionRecompensa = (
        premiosDesbloqueados.length > 0
          ? `${recompensaBase} · ${premiosDesbloqueados.join(' · ')}`
          : recompensaBase
      ).slice(0, 200);

      const [canjeCreado] = await tx
        .insert(canjes)
        .values({
          transaction_id: body.transactionId,
          tarjeta_id: tarjeta.id,
          cliente_id: tarjeta.cliente_id,
          comercio_id: comercio.id,
          empleado_id: authUser.sub,
          descripcion_recompensa: descripcionRecompensa,
        })
        .onConflictDoNothing({ target: canjes.transaction_id })
        .returning();

      if (!canjeCreado) {
        throw new AppError(409, 'Operación duplicada. Este canje ya fue registrado anteriormente.');
      }

      await tx
        .update(tarjetas)
        .set({ estado: 'canjeada', updated_at: new Date() })
        .where(eq(tarjetas.id, tarjeta.id));

      const [nuevaTarjeta] = await tx
        .insert(tarjetas)
        .values({
          cliente_id: tarjeta.cliente_id,
          comercio_id: comercio.id,
          programa_id: programa?.id ?? tarjeta.programa_id,
          sellos_necesarios_snapshot:
            programa?.sellos_necesarios ?? tarjeta.sellos_necesarios_snapshot,
          recompensa_snapshot: programa?.descripcion_recompensa ?? tarjeta.recompensa_snapshot,
          sellos_acumulados: 0,
          estado: 'activa',
        })
        .returning();

      await tx.insert(transacciones).values({
        transaction_id: body.transactionId,
        comercio_id: comercio.id,
        cliente_id: tarjeta.cliente_id,
        tarjeta_id: tarjeta.id,
        usuario_id: authUser.sub,
        tipo: 'CANJE',
        referencia_id: canjeCreado.id,
        descripcion: `Canje: ${descripcionRecompensa}`.slice(0, 255),
      });

      await registrarAuditoria(
        {
          usuarioId: authUser.sub,
          comercioId: comercio.id,
          operacion: 'CREATE',
          entidad: 'canjes',
          registroId: canjeCreado.id,
          datosNuevos: {
            tarjetaCanjeadaId: tarjeta.id,
            nuevaTarjetaId: nuevaTarjeta?.id ?? null,
            recompensa: descripcionRecompensa,
          },
        },
        tx,
      );

      return { canje: canjeCreado, nuevaTarjeta };
    });

    return reply.status(201).send({
      canje: {
        id: resultado.canje.id,
        transactionId: resultado.canje.transaction_id,
        tarjetaId: resultado.canje.tarjeta_id,
        descripcionRecompensa: resultado.canje.descripcion_recompensa,
        canjeadoEn: resultado.canje.canjeado_en.toISOString(),
      },
      nuevaTarjeta: resultado.nuevaTarjeta,
    });
  });

  // Historial de canjes del comercio
  app.get('/canjes', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const lista = await db
      .select({
        id: canjes.id,
        transactionId: canjes.transaction_id,
        tarjetaId: canjes.tarjeta_id,
        clienteId: canjes.cliente_id,
        comercioId: canjes.comercio_id,
        empleadoId: canjes.empleado_id,
        canjeadoEn: canjes.canjeado_en,
        nombreCliente: clientes.nombre,
        telefonoCliente: clientes.telefono,
        operadoPor: usuarios_comercio.nombre,
        descripcionRecompensa: canjes.descripcion_recompensa,
      })
      .from(canjes)
      .innerJoin(clientes, eq(canjes.cliente_id, clientes.id))
      .innerJoin(usuarios_comercio, eq(canjes.empleado_id, usuarios_comercio.id))
      .where(eq(canjes.comercio_id, comercio.id))
      .orderBy(desc(canjes.canjeado_en))
      .limit(200);

    return reply.send({
      canjes: lista.map((c) => ({
        ...c,
        nombreCliente: c.nombreCliente ?? c.telefonoCliente,
        canjeadoEn: c.canjeadoEn.toISOString(),
      })),
    });
  });

  // Historial unificado de movimientos (sellos + canjes)
  app.get('/movimientos', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const query = request.query as { tipo?: string; q?: string };
    const condiciones = [eq(transacciones.comercio_id, comercio.id)];

    if (query.tipo === 'SELLO' || query.tipo === 'CANJE') {
      condiciones.push(eq(transacciones.tipo, query.tipo));
    }

    if (query.q && query.q.trim()) {
      const term = `%${query.q.trim()}%`;
      condiciones.push(
        or(ilike(clientes.nombre, term), ilike(clientes.telefono, term)) ?? drizzleSql`true`,
      );
    }

    const lista = await db
      .select({
        id: transacciones.id,
        transactionId: transacciones.transaction_id,
        tipo: transacciones.tipo,
        descripcion: transacciones.descripcion,
        createdAt: transacciones.created_at,
        clienteId: clientes.id,
        clienteNombre: clientes.nombre,
        clienteTelefono: clientes.telefono,
        operadoPor: usuarios_comercio.nombre,
      })
      .from(transacciones)
      .innerJoin(clientes, eq(transacciones.cliente_id, clientes.id))
      .innerJoin(usuarios_comercio, eq(transacciones.usuario_id, usuarios_comercio.id))
      .where(and(...condiciones))
      .orderBy(desc(transacciones.created_at))
      .limit(250);

    return reply.send({
      movimientos: lista.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  });
}
