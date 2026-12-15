import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, count, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { SELLOS_MAX, SELLOS_MIN } from '@loyalty/shared';
import { db } from '../../db/index.js';
import {
  comercios,
  planes,
  programas_fidelizacion,
  solicitudes_plan,
  suscripciones,
  tarjetas,
  usuarios_comercio,
} from '../../db/schema/index.js';
import { requireComercioAdmin, requireComercioOperativo } from '../../middleware/auth.js';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { registrarAuditoria } from '../../lib/audit.js';
import { invalidateAdminDashboardCache, invalidatePublicComercioCache } from '../../lib/cache.js';
import { hashPassword } from '../../lib/password.js';
import {
  generarQRPublicoDataUrl,
  generarQRPublicoPdf,
  generarQRPublicoPng,
  getPublicPortalUrl,
} from '../qr/qr.service.js';

const premioCasillaSchema = z.object({
  selloNumero: z.coerce.number().int().min(1).max(SELLOS_MAX),
  premio: z.string().trim().min(1, 'El texto del premio es obligatorio').max(120),
  raspable: z.boolean().default(false),
});

const programaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del programa es obligatorio')
    .max(60, 'El nombre no puede superar 60 caracteres'),
  sellosNecesarios: z.coerce
    .number()
    .int('Debe ser un número entero')
    .min(SELLOS_MIN, `Mínimo ${SELLOS_MIN} sello`)
    .max(SELLOS_MAX, `Máximo ${SELLOS_MAX} sellos`),
  descripcionRecompensa: z
    .string()
    .trim()
    .min(1, 'La descripción de la recompensa es obligatoria')
    .max(200, 'La descripción no puede superar 200 caracteres'),
  colorPrimario: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'El color primario debe estar en formato hexadecimal (#RRGGBB)'),
  colorSecundario: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'El color secundario debe estar en formato hexadecimal (#RRGGBB)'),
  usarLogoComoSello: z.boolean().default(false),
  visibilidadPremios: z.enum(['SIEMPRE', 'UNA_CASILLA_ANTES']).default('SIEMPRE'),
  premiosCasillas: z.array(premioCasillaSchema).max(30).default([]),
  estado: z.enum(['activo', 'inactivo']).default('activo'),
});

const crearEmpleadoSchema = z.object({
  nombre: z.string().trim().min(2, 'Nombre obligatorio').max(120),
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_.\- ]{2,50}$/,
      'Usuario inválido (2–50 caracteres: letras, números, espacios o _ . -)',
    ),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(100),
  rol: z.enum(['admin_comercio', 'empleado']).default('empleado'),
});

const solicitarPlanSchema = z.object({
  planId: z.string().uuid('Plan inválido'),
  periodoSolicitado: z.enum(['MENSUAL', 'ANUAL']).default('MENSUAL'),
  mensaje: z.string().trim().max(400).optional(),
});

const ALLOWED_LOGO_MIMES = new Map<string, string>([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
]);

function hasValidImageSignature(buffer: Buffer, mimetype: string): boolean {
  if (mimetype === 'image/png') {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

export async function comercioProgramaRoutes(app: FastifyInstance): Promise<void> {
  // Consultar programa de fidelización + info de QR público
  app.get('/programa', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const [programa] = await db
      .select()
      .from(programas_fidelizacion)
      .where(eq(programas_fidelizacion.comercio_id, comercio.id))
      .orderBy(desc(programas_fidelizacion.updated_at))
      .limit(1);

    const qrDataUrl = await generarQRPublicoDataUrl(comercio.slug);
    const qrUrl = getPublicPortalUrl(comercio.slug);

    return reply.send({
      programa: programa
        ? {
            id: programa.id,
            nombre: programa.nombre,
            sellosNecesarios: programa.sellos_necesarios,
            descripcionRecompensa: programa.descripcion_recompensa,
            logoUrl: programa.logo_url,
            colorPrimario: programa.color_primario,
            colorSecundario: programa.color_secundario,
            usarLogoComoSello: programa.usar_logo_como_sello,
            visibilidadPremios: programa.visibilidad_premios,
            premiosCasillas: programa.premios_casillas,
            estado: programa.estado,
          }
        : null,
      qrPublico: {
        url: qrUrl,
        qrDataUrl,
      },
    });
  });

  // Actualizar programa de fidelización (conserva sellos_necesarios_snapshot en tarjetas existentes)
  app.put(
    '/programa',
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

      const body = programaSchema.parse(request.body);

      const seenCasillas = new Set<number>();
      for (const p of body.premiosCasillas) {
        if (p.selloNumero > body.sellosNecesarios) {
          throw new AppError(
            422,
            `El premio de la casilla ${p.selloNumero} supera el total de sellos (${body.sellosNecesarios}).`,
          );
        }
        if (seenCasillas.has(p.selloNumero)) {
          throw new AppError(
            422,
            `Hay más de un premio configurado en la casilla ${p.selloNumero}.`,
          );
        }
        seenCasillas.add(p.selloNumero);
      }

      const [existente] = await db
        .select()
        .from(programas_fidelizacion)
        .where(eq(programas_fidelizacion.comercio_id, comercio.id))
        .limit(1);

      let programaGuardado;
      if (existente) {
        const [actualizado] = await db
          .update(programas_fidelizacion)
          .set({
            nombre: body.nombre,
            sellos_necesarios: body.sellosNecesarios,
            descripcion_recompensa: body.descripcionRecompensa,
            color_primario: body.colorPrimario,
            color_secundario: body.colorSecundario,
            usar_logo_como_sello: body.usarLogoComoSello,
            visibilidad_premios: body.visibilidadPremios,
            premios_casillas: body.premiosCasillas,
            estado: body.estado,
            updated_at: new Date(),
          })
          .where(eq(programas_fidelizacion.id, existente.id))
          .returning();
        programaGuardado = actualizado;

        await db
          .update(tarjetas)
          .set({ recompensa_snapshot: body.descripcionRecompensa, updated_at: new Date() })
          .where(and(eq(tarjetas.programa_id, existente.id), eq(tarjetas.estado, 'activa')));
      } else {
        const [creado] = await db
          .insert(programas_fidelizacion)
          .values({
            comercio_id: comercio.id,
            nombre: body.nombre,
            sellos_necesarios: body.sellosNecesarios,
            descripcion_recompensa: body.descripcionRecompensa,
            color_primario: body.colorPrimario,
            color_secundario: body.colorSecundario,
            usar_logo_como_sello: body.usarLogoComoSello,
            visibilidad_premios: body.visibilidadPremios,
            premios_casillas: body.premiosCasillas,
            estado: body.estado,
          })
          .returning();
        programaGuardado = creado;
      }

      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: existente ? 'UPDATE' : 'CREATE',
        entidad: 'programas_fidelizacion',
        registroId: programaGuardado?.id ?? null,
        datosAnteriores: existente
          ? {
              nombre: existente.nombre,
              sellosNecesarios: existente.sellos_necesarios,
              colorPrimario: existente.color_primario,
            }
          : null,
        datosNuevos: body,
      });

      await invalidatePublicComercioCache(comercio.slug);

      return reply.send({
        programa: programaGuardado
          ? {
              id: programaGuardado.id,
              nombre: programaGuardado.nombre,
              sellosNecesarios: programaGuardado.sellos_necesarios,
              descripcionRecompensa: programaGuardado.descripcion_recompensa,
              logoUrl: programaGuardado.logo_url,
              colorPrimario: programaGuardado.color_primario,
              colorSecundario: programaGuardado.color_secundario,
              usarLogoComoSello: programaGuardado.usar_logo_como_sello,
              visibilidadPremios: programaGuardado.visibilidad_premios,
              premiosCasillas: programaGuardado.premios_casillas,
              estado: programaGuardado.estado,
            }
          : null,
      });
    },
  );

  // Subir logotipo del comercio (JPG/PNG <= 2 MB)
  app.post(
    '/programa/logo',
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

      const file = await request.file();
      if (!file) {
        throw new AppError(422, 'Debes adjuntar un archivo de imagen PNG o JPG.');
      }

      const ext = ALLOWED_LOGO_MIMES.get(file.mimetype);
      if (!ext) {
        throw new AppError(422, 'Formato no soportado. Usa PNG o JPG.');
      }

      const buffer = await file.toBuffer();
      if (buffer.length > 2 * 1024 * 1024) {
        throw new AppError(422, 'El logotipo no puede superar los 2 MB.');
      }
      if (!hasValidImageSignature(buffer, file.mimetype)) {
        throw new AppError(422, 'El contenido del archivo no coincide con una imagen válida.');
      }

      const logosDir = path.join(env.STORAGE_PATH, 'logos');
      await fs.mkdir(logosDir, { recursive: true });
      const fileName = `${comercio.id}-${randomUUID()}${ext}`;
      const filePath = path.join(logosDir, fileName);
      await fs.writeFile(filePath, buffer);

      const logoUrl = `/uploads/logos/${fileName}`;

      await db
        .update(programas_fidelizacion)
        .set({ logo_url: logoUrl, updated_at: new Date() })
        .where(eq(programas_fidelizacion.comercio_id, comercio.id));

      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: 'UPLOAD_LOGO',
        entidad: 'programas_fidelizacion',
        datosNuevos: { logoUrl },
      });

      await invalidatePublicComercioCache(comercio.slug);

      return reply.send({ logoUrl });
    },
  );

  // Descargar / consultar QR Público (PNG, PDF o JSON)
  app.get('/qr-publico', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const query = request.query as { format?: string };

    if (query.format === 'png') {
      const pngBuffer = await generarQRPublicoPng(comercio.slug);
      return reply
        .header('Content-Type', 'image/png')
        .header('Content-Disposition', `attachment; filename="qr-${comercio.slug}.png"`)
        .send(pngBuffer);
    }

    if (query.format === 'pdf') {
      const [programa] = await db
        .select()
        .from(programas_fidelizacion)
        .where(eq(programas_fidelizacion.comercio_id, comercio.id))
        .limit(1);

      const pdfBuffer = await generarQRPublicoPdf({
        comercioNombre: comercio.nombre,
        programaNombre: programa?.nombre ?? null,
        descripcionRecompensa: programa?.descripcion_recompensa ?? null,
        slug: comercio.slug,
      });

      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `attachment; filename="qr-${comercio.slug}.pdf"`)
        .send(pdfBuffer);
    }

    return reply.send({
      url: getPublicPortalUrl(comercio.slug),
      qrDataUrl: await generarQRPublicoDataUrl(comercio.slug),
      slug: comercio.slug,
    });
  });

  // Gestión de empleados del comercio (solo admin_comercio)
  app.get('/usuarios', { preHandler: requireComercioAdmin }, async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const lista = await db
      .select({
        id: usuarios_comercio.id,
        nombre: usuarios_comercio.nombre,
        username: usuarios_comercio.username,
        rol: usuarios_comercio.rol,
        estado: usuarios_comercio.estado,
        createdAt: usuarios_comercio.created_at,
      })
      .from(usuarios_comercio)
      .where(eq(usuarios_comercio.comercio_id, comercio.id))
      .orderBy(desc(usuarios_comercio.created_at));

    return reply.send({
      usuarios: lista.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
    });
  });

  app.post(
    '/usuarios',
    { preHandler: [requireComercioAdmin, requireComercioOperativo] },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

      const body = crearEmpleadoSchema.parse(request.body);
      const usernameNorm = body.username.toLowerCase();

      if (comercio.planId) {
        const [plan] = await db
          .select({ limiteUsuarios: planes.limite_usuarios })
          .from(planes)
          .where(eq(planes.id, comercio.planId))
          .limit(1);

        if (plan?.limiteUsuarios != null) {
          const [conteo] = await db
            .select({ total: count(usuarios_comercio.id) })
            .from(usuarios_comercio)
            .where(eq(usuarios_comercio.comercio_id, comercio.id));
          if (Number(conteo?.total ?? 0) >= plan.limiteUsuarios) {
            throw new AppError(403, 'Has alcanzado el límite de usuarios de tu plan actual.');
          }
        }
      }

      const [dup] = await db
        .select({ id: usuarios_comercio.id })
        .from(usuarios_comercio)
        .where(eq(usuarios_comercio.username, usernameNorm))
        .limit(1);

      if (dup) {
        throw new AppError(409, 'El nombre de usuario ya está en uso.');
      }

      const passwordHash = await hashPassword(body.password);
      const [nuevo] = await db
        .insert(usuarios_comercio)
        .values({
          comercio_id: comercio.id,
          nombre: body.nombre,
          username: usernameNorm,
          password_hash: passwordHash,
          rol: body.rol,
          estado: 'activo',
        })
        .returning();

      if (!nuevo) throw new AppError(500, 'No se pudo crear el usuario.');

      await registrarAuditoria({
        usuarioId: authUser.sub,
        comercioId: comercio.id,
        operacion: 'CREATE',
        entidad: 'usuarios_comercio',
        registroId: nuevo.id,
        datosNuevos: { username: nuevo.username, rol: nuevo.rol },
      });

      return reply.status(201).send({
        usuario: {
          id: nuevo.id,
          nombre: nuevo.nombre,
          username: nuevo.username,
          rol: nuevo.rol,
          estado: nuevo.estado,
          createdAt: nuevo.created_at.toISOString(),
        },
      });
    },
  );

  app.put(
    '/usuarios/:usuarioId/estado',
    { preHandler: requireComercioAdmin },
    async (request, reply) => {
      const comercio = request.comercioContext;
      const authUser = request.authUser;
      if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');

      const { usuarioId } = z
        .object({ usuarioId: z.string().uuid('ID inválido') })
        .parse(request.params);
      const { estado } = z.object({ estado: z.enum(['activo', 'inactivo']) }).parse(request.body);

      if (usuarioId === authUser.sub && estado === 'inactivo') {
        throw new AppError(422, 'No puedes desactivar tu propio usuario.');
      }

      const [user] = await db
        .select()
        .from(usuarios_comercio)
        .where(
          and(eq(usuarios_comercio.id, usuarioId), eq(usuarios_comercio.comercio_id, comercio.id)),
        )
        .limit(1);

      if (!user) throw new AppError(404, 'Usuario no encontrado en este comercio.');

      await db.update(usuarios_comercio).set({ estado }).where(eq(usuarios_comercio.id, usuarioId));

      return reply.send({ ok: true, estado });
    },
  );

  // Consultar planes disponibles y solicitudes propias (accesible incluso con prueba/suscripción vencida)
  app.get('/planes', async (request, reply) => {
    const comercio = request.comercioContext;
    if (!comercio) throw new AppError(403, 'Contexto de comercio requerido.');

    const [planesActivos, solicitudes, subActivaRows] = await Promise.all([
      db.select().from(planes).where(eq(planes.estado, 'activo')).orderBy(planes.precio_mensual),
      db
        .select({
          id: solicitudes_plan.id,
          planId: solicitudes_plan.plan_id,
          planNombre: planes.nombre,
          periodoSolicitado: solicitudes_plan.periodo_solicitado,
          mensaje: solicitudes_plan.mensaje,
          estado: solicitudes_plan.estado,
          createdAt: solicitudes_plan.created_at,
        })
        .from(solicitudes_plan)
        .innerJoin(planes, eq(solicitudes_plan.plan_id, planes.id))
        .where(eq(solicitudes_plan.comercio_id, comercio.id))
        .orderBy(desc(solicitudes_plan.created_at)),
      db
        .select({ periodoFacturacion: suscripciones.periodo_facturacion })
        .from(suscripciones)
        .where(and(eq(suscripciones.comercio_id, comercio.id), eq(suscripciones.estado, 'activa')))
        .orderBy(desc(suscripciones.created_at))
        .limit(1),
    ]);

    return reply.send({
      planActualId: comercio.planId,
      estadoComercio: comercio.estado,
      fechaVencimiento: comercio.fechaVencimiento,
      periodoFacturacionActual: subActivaRows[0]?.periodoFacturacion ?? null,
      planes: planesActivos.map((p) => ({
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
      })),
      solicitudes: solicitudes.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  });

  app.post('/solicitudes-plan', async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');
    if (authUser.rol !== 'admin_comercio') {
      throw new AppError(403, 'Solo el administrador del comercio puede solicitar planes.');
    }

    const body = solicitarPlanSchema.parse(request.body);

    const [plan] = await db
      .select()
      .from(planes)
      .where(and(eq(planes.id, body.planId), eq(planes.estado, 'activo')))
      .limit(1);

    if (!plan) {
      throw new AppError(404, 'El plan seleccionado no está disponible.');
    }

    const [solicitud] = await db
      .insert(solicitudes_plan)
      .values({
        comercio_id: comercio.id,
        plan_id: body.planId,
        periodo_solicitado: body.periodoSolicitado,
        mensaje: body.mensaje ?? null,
        estado: 'PENDIENTE',
      })
      .returning();

    await registrarAuditoria({
      usuarioId: authUser.sub,
      comercioId: comercio.id,
      operacion: 'REQUEST_PLAN',
      entidad: 'solicitudes_plan',
      registroId: solicitud?.id ?? null,
      datosNuevos: { planId: body.planId, periodo: body.periodoSolicitado },
    });

    await invalidateAdminDashboardCache();

    return reply.status(201).send({
      solicitud: solicitud
        ? {
            id: solicitud.id,
            planId: solicitud.plan_id,
            periodoSolicitado: solicitud.periodo_solicitado,
            estado: solicitud.estado,
            createdAt: solicitud.created_at.toISOString(),
          }
        : null,
      mensaje:
        'Solicitud enviada correctamente. El administrador se pondrá en contacto para activar el plan.',
    });
  });

  app.delete('/solicitudes-plan/:id', async (request, reply) => {
    const comercio = request.comercioContext;
    const authUser = request.authUser;
    if (!comercio || !authUser) throw new AppError(403, 'Acceso denegado.');
    if (authUser.rol !== 'admin_comercio') {
      throw new AppError(403, 'Solo el administrador del comercio puede cancelar solicitudes.');
    }

    const { id } = z.object({ id: z.string().uuid('ID de solicitud inválido') }).parse(request.params);

    const [eliminada] = await db
      .delete(solicitudes_plan)
      .where(
        and(
          eq(solicitudes_plan.id, id),
          eq(solicitudes_plan.comercio_id, comercio.id),
          eq(solicitudes_plan.estado, 'PENDIENTE'),
        ),
      )
      .returning();

    if (!eliminada) {
      throw new AppError(404, 'Solicitud pendiente no encontrada.');
    }

    await invalidateAdminDashboardCache();
    return reply.send({ ok: true });
  });

  void comercios;
}
