import { randomUUID } from 'node:crypto';
import { and, count, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { EstadoComercio, PremioCasillaPublico, VisibilidadPremios } from '@loyalty/shared';
import { db } from '../../db/index.js';
import {
  canjes,
  cuentas_clientes,
  clientes,
  comercios,
  planes,
  programas_fidelizacion,
  sellos,
  tarjetas,
  usuarios_comercio,
} from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { esComercioOperativo } from '../../lib/state-machine.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { redis } from '../../lib/redis.js';
import { generarQRPersonalPng, generarQRPersonalToken } from '../qr/qr.service.js';

const identificarSchema = z.object({
  slug: z.string().trim().min(1, 'Comercio inválido').max(255),
  telefono: z
    .string()
    .trim()
    .regex(/^\d{7,15}$/, 'Número de teléfono inválido. Introduce entre 7 y 15 dígitos'),
  nombre: z.string().trim().min(1).max(120).optional(),
  pin: z
    .string()
    .regex(/^\d{4,6}$/, 'El PIN debe tener entre 4 y 6 dígitos')
    .optional(),
  modo: z.enum(['login', 'registro']).default('login'),
});

export async function publicRoutes(app: FastifyInstance): Promise<void> {
  const cuentaSchema = z.object({
    telefono: z
      .string()
      .trim()
      .regex(/^\d{7,15}$/, 'Número de teléfono inválido.'),
    pin: z.string().regex(/^\d{4,6}$/, 'El PIN debe tener entre 4 y 6 dígitos'),
  });

  async function tarjetasDeCuenta(cuentaId: string) {
    const vinculaciones = await db
      .select({ id: clientes.id, token: clientes.token_enlace, comercioId: clientes.comercio_id })
      .from(clientes)
      .where(eq(clientes.cuenta_id, cuentaId));

    return Promise.all(
      vinculaciones.map(async (cliente) => {
        const [comercio] = await db
          .select({ nombre: comercios.nombre })
          .from(comercios)
          .where(eq(comercios.id, cliente.comercioId))
          .limit(1);
        const [tarjeta] = await db
          .select({
            sellos: tarjetas.sellos_acumulados,
            necesarios: tarjetas.sellos_necesarios_snapshot,
            estado: tarjetas.estado,
          })
          .from(tarjetas)
          .where(
            and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, cliente.comercioId)),
          )
          .orderBy(desc(tarjetas.created_at))
          .limit(1);
        return tarjeta && comercio
          ? {
              comercio: comercio.nombre,
              tarjetaToken: cliente.token,
              sellos: tarjeta.sellos,
              necesarios: tarjeta.necesarios,
              estado: tarjeta.estado,
            }
          : null;
      }),
    ).then((items) => items.filter((item): item is NonNullable<typeof item> => item !== null));
  }

  async function cuentaAutenticada(request: { jwtVerify: () => Promise<unknown>; user: unknown }) {
    try {
      await request.jwtVerify();
    } catch {
      throw new AppError(401, 'Inicia sesión para continuar.');
    }
    const user = request.user as { scope?: string; cuentaId?: string };
    if (user.scope !== 'cliente' || !user.cuentaId) {
      throw new AppError(401, 'La sesión de cliente no es válida.');
    }
    return user.cuentaId;
  }

  function sesionCliente(cuenta: { id: string; nombre: string; telefono: string }) {
    return app.jwt.sign({ scope: 'cliente', cuentaId: cuenta.id }, { expiresIn: '30d' });
  }

  app.post('/public/cuenta/registro', async (request, reply) => {
    const body = cuentaSchema
      .extend({ nombre: z.string().trim().min(2).max(120) })
      .parse(request.body);
    const [existe] = await db
      .select()
      .from(cuentas_clientes)
      .where(eq(cuentas_clientes.telefono, body.telefono))
      .limit(1);
    if (existe) throw new AppError(409, 'Ya existe una cuenta con este teléfono. Inicia sesión.');
    const [cuenta] = await db
      .insert(cuentas_clientes)
      .values({
        telefono: body.telefono,
        nombre: body.nombre,
        pin_hash: await hashPassword(body.pin),
      })
      .returning();
    if (!cuenta) throw new AppError(500, 'No se pudo crear la cuenta.');
    return reply
      .status(201)
      .send({
        cuenta: { id: cuenta.id, nombre: cuenta.nombre, telefono: cuenta.telefono },
        accessToken: sesionCliente(cuenta),
        tarjetas: [],
      });
  });

  app.post('/public/cuenta/login', async (request, reply) => {
    const body = cuentaSchema.parse(request.body);
    const [cuenta] = await db
      .select()
      .from(cuentas_clientes)
      .where(eq(cuentas_clientes.telefono, body.telefono))
      .limit(1);
    if (!cuenta || !(await verifyPassword(body.pin, cuenta.pin_hash)))
      throw new AppError(401, 'El teléfono o PIN no es correcto.');
    return reply.send({
      cuenta: { id: cuenta.id, nombre: cuenta.nombre, telefono: cuenta.telefono },
      accessToken: sesionCliente(cuenta),
      tarjetas: await tarjetasDeCuenta(cuenta.id),
    });
  });

  app.get('/public/cuenta/mis-tarjetas', async (request, reply) => {
    const cuentaId = await cuentaAutenticada(request);
    return reply.send({ tarjetas: await tarjetasDeCuenta(cuentaId) });
  });

  const vincularSchema = z.object({ slug: z.string().trim().min(1).max(255) });

  async function vincularCuenta(
    request: Parameters<FastifyInstance['post']>[1] extends never ? never : any,
    reply: any,
    activar: boolean,
  ) {
    const cuentaId = await cuentaAutenticada(request);
    const { slug } = vincularSchema.parse(request.body);
    const [cuenta] = await db
      .select()
      .from(cuentas_clientes)
      .where(eq(cuentas_clientes.id, cuentaId))
      .limit(1);
    const [comercio] = await db.select().from(comercios).where(eq(comercios.slug, slug)).limit(1);
    if (!cuenta || !comercio) throw new AppError(404, 'Comercio o cuenta no encontrada.');
    if (!esComercioOperativo(comercio.estado as EstadoComercio))
      throw new AppError(403, 'Este comercio no está disponible.');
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
    if (!programa) throw new AppError(400, 'Este comercio no tiene un programa activo.');

    let [cliente] = await db
      .select()
      .from(clientes)
      .where(and(eq(clientes.comercio_id, comercio.id), eq(clientes.telefono, cuenta.telefono)))
      .limit(1);
    if (cliente && cliente.cuenta_id && cliente.cuenta_id !== cuentaId)
      throw new AppError(409, 'Este teléfono ya está vinculado a otra cuenta en este comercio.');
    if (!cliente) {
      const [creado] = await db
        .insert(clientes)
        .values({
          comercio_id: comercio.id,
          cuenta_id: cuentaId,
          telefono: cuenta.telefono,
          nombre: cuenta.nombre,
          token_enlace: randomUUID(),
        })
        .returning();
      if (!creado) throw new AppError(500, 'No se pudo vincular la cuenta.');
      cliente = creado;
    } else if (!cliente.cuenta_id) {
      const [actualizado] = await db
        .update(clientes)
        .set({ cuenta_id: cuentaId, nombre: cuenta.nombre })
        .where(eq(clientes.id, cliente.id))
        .returning();
      cliente = actualizado ?? cliente;
    }
    if (!activar) return reply.status(201).send({ estado: 'pendiente', comercio: comercio.nombre });
    const [tarjeta] = await db
      .select()
      .from(tarjetas)
      .where(and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, comercio.id)))
      .orderBy(desc(tarjetas.created_at))
      .limit(1);
    if (!tarjeta)
      await db
        .insert(tarjetas)
        .values({
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          estado: 'activa',
        });
    return reply.send({
      estado: 'activa',
      comercio: comercio.nombre,
      tarjetaToken: cliente.token_enlace,
    });
  }

  app.post('/public/cuenta/vincular', async (request, reply) =>
    vincularCuenta(request, reply, false),
  );
  app.post('/public/cuenta/activar', async (request, reply) =>
    vincularCuenta(request, reply, true),
  );

  // 1. Obtener datos públicos del comercio por slug
  app.get('/public/comercio/:slug', async (request, reply) => {
    const { slug } = z.object({ slug: z.string().trim().min(1) }).parse(request.params);
    const cacheKey = `public:comercio:${slug}`;

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return reply.send(JSON.parse(cached) as Record<string, unknown>);
      }
    } catch {
      // Continuar sin caché
    }

    const [comercio] = await db.select().from(comercios).where(eq(comercios.slug, slug)).limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const estado = comercio.estado as EstadoComercio;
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

    const operativo = esComercioOperativo(estado);

    const payload = {
      disponible: operativo && Boolean(programa),
      mensaje: !operativo
        ? 'Este servicio no está disponible en este momento. Contacta al comercio para más información.'
        : !programa
          ? 'Este comercio no tiene un programa de fidelización activo en este momento.'
          : null,
      comercio: {
        id: comercio.id,
        nombre: comercio.nombre,
        slug: comercio.slug,
        logoUrl: programa?.logo_url ?? null,
        estado,
        programa: programa
          ? {
              id: programa.id,
              nombre: programa.nombre,
              sellosNecesarios: programa.sellos_necesarios,
              descripcionRecompensa: programa.descripcion_recompensa,
              colorPrimario: programa.color_primario,
              colorSecundario: programa.color_secundario,
              estado: programa.estado,
            }
          : null,
      },
    };

    try {
      await redis.set(cacheKey, JSON.stringify(payload), 'EX', 60);
    } catch {
      // Ignorar fallo de caché
    }

    return reply.send(payload);
  });

  // 2. Identificar o registrar cliente por teléfono
  app.post('/public/cliente/identificar', async (request, reply) => {
    const body = identificarSchema.parse(request.body);

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.slug, body.slug))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const estado = comercio.estado as EstadoComercio;
    if (!esComercioOperativo(estado)) {
      throw new AppError(
        403,
        'Este servicio no está disponible en este momento. Contacta al comercio para más información.',
      );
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
        400,
        'Este comercio no tiene un programa de fidelización activo en este momento.',
      );
    }

    let [cliente] = await db
      .select()
      .from(clientes)
      .where(and(eq(clientes.comercio_id, comercio.id), eq(clientes.telefono, body.telefono)))
      .limit(1);

    let esNuevo = false;

    if (!cliente) {
      if (body.modo !== 'registro' || !body.nombre || !body.pin) {
        throw new AppError(
          404,
          'No encontramos una cuenta con ese teléfono. Crea una cuenta nueva.',
        );
      }
      // Verificar límite de clientes del plan si aplica
      if (comercio.plan_id) {
        const [plan] = await db
          .select({ limiteClientes: planes.limite_clientes })
          .from(planes)
          .where(eq(planes.id, comercio.plan_id))
          .limit(1);

        if (plan?.limiteClientes != null) {
          const [conteo] = await db
            .select({ total: count(clientes.id) })
            .from(clientes)
            .where(eq(clientes.comercio_id, comercio.id));
          if (Number(conteo?.total ?? 0) >= plan.limiteClientes) {
            throw new AppError(
              403,
              'Este comercio alcanzó el límite de clientes de su plan actual.',
            );
          }
        }
      }

      esNuevo = true;
      const nombreCliente = body.nombre?.trim() || `Cliente ${body.telefono.slice(-4)}`;
      const tokenEnlace = randomUUID();

      cliente = await db.transaction(async (tx) => {
        const [nuevoCli] = await tx
          .insert(clientes)
          .values({
            comercio_id: comercio.id,
            telefono: body.telefono,
            nombre: nombreCliente,
            pin_hash: await hashPassword(body.pin!),
            token_enlace: tokenEnlace,
          })
          .returning();

        if (!nuevoCli) {
          throw new AppError(500, 'No se pudo registrar el cliente.');
        }

        const [nuevaTarjeta] = await tx
          .insert(tarjetas)
          .values({
            cliente_id: nuevoCli.id,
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
            comercioId: comercio.id,
            operacion: 'CREATE',
            entidad: 'clientes',
            registroId: nuevoCli.id,
            datosNuevos: { telefono: nuevoCli.telefono, origen: 'portal_cliente' },
          },
          tx,
        );

        if (nuevaTarjeta) {
          await registrarAuditoria(
            {
              comercioId: comercio.id,
              operacion: 'CREATE',
              entidad: 'tarjetas',
              registroId: nuevaTarjeta.id,
              datosNuevos: { clienteId: nuevoCli.id },
            },
            tx,
          );
        }

        return nuevoCli;
      });
    } else {
      if (body.modo === 'registro') {
        throw new AppError(
          409,
          'Ya existe una cuenta con este teléfono. Inicia sesión con tu PIN.',
        );
      }
      if (!body.pin || !cliente.pin_hash || !(await verifyPassword(body.pin, cliente.pin_hash))) {
        throw new AppError(401, 'El teléfono o PIN no es correcto.');
      }

      // Asegurar que tenga tarjeta activa o completada
      const [tarjetaVigente] = await db
        .select()
        .from(tarjetas)
        .where(and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, comercio.id)))
        .orderBy(desc(tarjetas.created_at))
        .limit(1);

      if (!tarjetaVigente || tarjetaVigente.estado === 'canjeada') {
        await db.insert(tarjetas).values({
          cliente_id: cliente.id,
          comercio_id: comercio.id,
          programa_id: programa.id,
          sellos_necesarios_snapshot: programa.sellos_necesarios,
          recompensa_snapshot: programa.descripcion_recompensa,
          sellos_acumulados: 0,
          estado: 'activa',
        });
      }
    }

    return reply.status(esNuevo ? 201 : 200).send({
      cliente: {
        id: cliente.id,
        comercioId: cliente.comercio_id,
        telefono: cliente.telefono,
        nombre: cliente.nombre,
        tokenEnlace: cliente.token_enlace,
        createdAt: cliente.created_at.toISOString(),
      },
      tarjetaToken: cliente.token_enlace,
      esNuevo,
    });
  });

  // 3. Consultar tarjeta digital mediante enlace personal único
  app.get('/public/tarjeta/:token', async (request, reply) => {
    const { token } = z.object({ token: z.string().trim().min(1) }).parse(request.params);

    const [cliente] = await db
      .select()
      .from(clientes)
      .where(eq(clientes.token_enlace, token))
      .limit(1);

    if (!cliente) {
      throw new AppError(
        404,
        'Enlace no válido o expirado. Escanea el QR del comercio para acceder.',
      );
    }

    const [comercio] = await db
      .select()
      .from(comercios)
      .where(eq(comercios.id, cliente.comercio_id))
      .limit(1);

    if (!comercio) {
      throw new AppError(404, 'Comercio no encontrado.');
    }

    const [programa] = await db
      .select()
      .from(programas_fidelizacion)
      .where(eq(programas_fidelizacion.comercio_id, comercio.id))
      .orderBy(desc(programas_fidelizacion.updated_at))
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

    if (!tarjetaActual) {
      throw new AppError(404, 'Tarjeta no encontrada.');
    }

    // Historial independiente de la tarjeta actual
    const historialRows = await db
      .select({
        id: sellos.id,
        acreditadoEn: sellos.acreditado_en,
        operadoPor: usuarios_comercio.nombre,
      })
      .from(sellos)
      .leftJoin(usuarios_comercio, eq(sellos.empleado_id, usuarios_comercio.id))
      .where(eq(sellos.tarjeta_id, tarjetaActual.id))
      .orderBy(desc(sellos.acreditado_en))
      .limit(100);

    // Tarjetas completadas o canjeadas anteriores del mismo cliente en este comercio
    const tarjetasAnteriores = listaTarjetas.filter(
      (t) => t.id !== tarjetaActual.id && (t.estado === 'canjeada' || t.estado === 'completada'),
    );

    const canjesCliente =
      tarjetasAnteriores.length > 0
        ? await db
            .select()
            .from(canjes)
            .where(and(eq(canjes.cliente_id, cliente.id), eq(canjes.comercio_id, comercio.id)))
        : [];
    const canjePorTarjeta = new Map(canjesCliente.map((c) => [c.tarjeta_id, c]));

    const todosSellosCliente =
      tarjetasAnteriores.length > 0
        ? await db
            .select({
              id: sellos.id,
              tarjetaId: sellos.tarjeta_id,
              acreditadoEn: sellos.acreditado_en,
              operadoPor: usuarios_comercio.nombre,
            })
            .from(sellos)
            .leftJoin(usuarios_comercio, eq(sellos.empleado_id, usuarios_comercio.id))
            .where(and(eq(sellos.cliente_id, cliente.id), eq(sellos.comercio_id, comercio.id)))
            .orderBy(desc(sellos.acreditado_en))
        : [];

    const sellosPorTarjeta = new Map<
      string,
      Array<{ id: string; acreditadoEn: string; nombreComercio: string; operadoPor: string }>
    >();
    for (const s of todosSellosCliente) {
      const list = sellosPorTarjeta.get(s.tarjetaId) ?? [];
      list.push({
        id: s.id,
        acreditadoEn: s.acreditadoEn.toISOString(),
        nombreComercio: comercio.nombre,
        operadoPor: s.operadoPor ?? 'Comercio',
      });
      sellosPorTarjeta.set(s.tarjetaId, list);
    }

    const tarjetasCompletadas = tarjetasAnteriores.map((t) => {
      const canje = canjePorTarjeta.get(t.id);
      const raspadosTarjeta = t.premios_raspados ?? [];
      const premiosCasillaGanados = (programa?.premios_casillas ?? [])
        .filter((p) => p.selloNumero <= t.sellos_acumulados)
        .sort((a, b) => a.selloNumero - b.selloNumero)
        .map((p) =>
          p.raspable && !raspadosTarjeta.includes(p.selloNumero)
            ? `${p.selloNumero}ª visita: Premio raspable`
            : `${p.selloNumero}ª visita: ${p.premio}`,
        );

      const descCanje = canje?.descripcion_recompensa;
      const descGenerica = 'Recompensa especial al completar tu tarjeta';
      const recompensaPrincipal =
        descCanje && descCanje !== descGenerica
          ? descCanje
          : (programa?.descripcion_recompensa ??
            descCanje ??
            t.recompensa_snapshot ??
            'Recompensa');

      const premioRecibido =
        premiosCasillaGanados.length > 0
          ? recompensaPrincipal !== descGenerica && !recompensaPrincipal.includes('ª visita:')
            ? `${recompensaPrincipal} · ${premiosCasillaGanados.join(' · ')}`
            : premiosCasillaGanados.join(' · ')
          : recompensaPrincipal;

      return {
        id: t.id,
        sellosAcumulados: t.sellos_acumulados,
        sellosNecesariosSnapshot: t.sellos_necesarios_snapshot,
        estado: t.estado,
        premioRecibido,
        canjeadoEn: canje ? canje.canjeado_en.toISOString() : null,
        createdAt: t.created_at.toISOString(),
        historialSellos: sellosPorTarjeta.get(t.id) ?? [],
      };
    });

    const estadoComercio = comercio.estado as EstadoComercio;
    const qrPersonal = esComercioOperativo(estadoComercio)
      ? await generarQRPersonalToken(app, cliente.id, comercio.id)
      : null;

    const visibilidadPremios: VisibilidadPremios = programa?.visibilidad_premios ?? 'SIEMPRE';
    const premiosRaspados = tarjetaActual.premios_raspados ?? [];
    const premiosRaw = programa?.premios_casillas ?? [];

    const premiosCasillas: PremioCasillaPublico[] = premiosRaw
      .filter((p) => p.selloNumero <= tarjetaActual.sellos_necesarios_snapshot)
      .sort((a, b) => a.selloNumero - b.selloNumero)
      .map((p) => {
        const desbloqueado = tarjetaActual.sellos_acumulados >= p.selloNumero;
        const raspado = premiosRaspados.includes(p.selloNumero);

        if (p.raspable) {
          return {
            selloNumero: p.selloNumero,
            raspable: true,
            desbloqueado,
            raspado,
            visible: raspado,
            texto: raspado ? p.premio : desbloqueado ? '¡Listo para raspar!' : 'Premio raspable',
          };
        }

        const visible =
          visibilidadPremios === 'SIEMPRE' || tarjetaActual.sellos_acumulados >= p.selloNumero - 1;

        return {
          selloNumero: p.selloNumero,
          raspable: false,
          desbloqueado,
          raspado: false,
          visible,
          texto: visible ? p.premio : 'Premio',
        };
      });

    return reply.send({
      tarjeta: {
        id: tarjetaActual.id,
        clienteId: tarjetaActual.cliente_id,
        comercioId: tarjetaActual.comercio_id,
        programaId: tarjetaActual.programa_id,
        sellosNecesariosSnapshot: tarjetaActual.sellos_necesarios_snapshot,
        sellosAcumulados: tarjetaActual.sellos_acumulados,
        estado: tarjetaActual.estado,
        createdAt: tarjetaActual.created_at.toISOString(),
        updatedAt: tarjetaActual.updated_at.toISOString(),
        nombreComercio: comercio.nombre,
        slugComercio: comercio.slug,
        estadoComercio,
        nombrePrograma: programa?.nombre ?? 'Programa de Fidelización',
        nombreCliente: cliente.nombre,
        telefonoCliente: cliente.telefono,
        logoComercio: programa?.logo_url ?? null,
        colorPrimario: programa?.color_primario ?? '#6366f1',
        colorSecundario: programa?.color_secundario ?? '#0f172a',
        usarLogoComoSello: programa?.usar_logo_como_sello ?? false,
        visibilidadPremios,
        premiosCasillas,
        premiosRaspados,
        descripcionRecompensa:
          tarjetaActual.recompensa_snapshot ??
          programa?.descripcion_recompensa ??
          'Recompensa disponible',
        tokenEnlace: cliente.token_enlace,
        historialSellos: historialRows.map((h) => ({
          id: h.id,
          acreditadoEn: h.acreditadoEn.toISOString(),
          nombreComercio: comercio.nombre,
          operadoPor: h.operadoPor ?? 'Comercio',
        })),
        tarjetasCompletadas,
      },
      qrPersonal,
    });
  });

  // 3b. Raspar premio desbloqueado en una casilla raspable
  app.post('/public/tarjeta/:token/raspar', async (request, reply) => {
    const { token } = z.object({ token: z.string().trim().min(1) }).parse(request.params);
    const { selloNumero } = z
      .object({ selloNumero: z.coerce.number().int().min(1).max(30) })
      .parse(request.body);

    const [cliente] = await db
      .select()
      .from(clientes)
      .where(eq(clientes.token_enlace, token))
      .limit(1);

    if (!cliente) {
      throw new AppError(404, 'Enlace no válido o expirado.');
    }

    const listaTarjetas = await db
      .select()
      .from(tarjetas)
      .where(
        and(eq(tarjetas.cliente_id, cliente.id), eq(tarjetas.comercio_id, cliente.comercio_id)),
      )
      .orderBy(desc(tarjetas.created_at));

    const tarjetaActual =
      listaTarjetas.find((t) => t.estado === 'completada') ??
      listaTarjetas.find((t) => t.estado === 'activa');

    if (!tarjetaActual) {
      throw new AppError(404, 'Tarjeta no encontrada.');
    }

    const [programa] = await db
      .select()
      .from(programas_fidelizacion)
      .where(eq(programas_fidelizacion.id, tarjetaActual.programa_id))
      .limit(1);

    const premioCfg = (programa?.premios_casillas ?? []).find(
      (p) => p.selloNumero === selloNumero && p.raspable,
    );

    if (!premioCfg) {
      throw new AppError(404, 'No hay un premio raspable configurado en esta casilla.');
    }

    if (tarjetaActual.sellos_acumulados < selloNumero) {
      throw new AppError(403, 'Aún te faltan sellos para desbloquear este raspable.');
    }

    const actuales = tarjetaActual.premios_raspados ?? [];
    const actualizados = actuales.includes(selloNumero) ? actuales : [...actuales, selloNumero];

    if (!actuales.includes(selloNumero)) {
      await db
        .update(tarjetas)
        .set({ premios_raspados: actualizados, updated_at: new Date() })
        .where(eq(tarjetas.id, tarjetaActual.id));
    }

    return reply.send({
      ok: true,
      selloNumero,
      premio: premioCfg.premio,
      premiosRaspados: actualizados,
    });
  });

  // 4. Generar/regenerar QR personal con el enlace privado de la tarjeta (PNG o JSON)
  app.get('/public/tarjeta/:token/qr-personal', async (request, reply) => {
    const { token } = z.object({ token: z.string().trim().min(32).max(255) }).parse(request.params);
    const query = request.query as { format?: string };

    const [cliente] = await db
      .select()
      .from(clientes)
      .where(eq(clientes.token_enlace, token))
      .limit(1);

    if (!cliente) {
      throw new AppError(404, 'Cliente no encontrado para este comercio.');
    }

    const [comercio] = await db
      .select({ estado: comercios.estado })
      .from(comercios)
      .where(eq(comercios.id, cliente.comercio_id))
      .limit(1);

    if (!comercio || !esComercioOperativo(comercio.estado as EstadoComercio)) {
      throw new AppError(403, 'El comercio no está habilitado para operar en este momento.');
    }

    const qrData = await generarQRPersonalToken(app, cliente.id, cliente.comercio_id);

    if (query.format === 'png') {
      const pngBuffer = await generarQRPersonalPng(qrData.qrToken);
      return reply
        .header('Content-Type', 'image/png')
        .header('Cache-Control', 'no-store')
        .send(pngBuffer);
    }

    return reply.header('Cache-Control', 'no-store').send(qrData);
  });
}
