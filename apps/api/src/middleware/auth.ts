import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { EstadoComercio, JwtPayload } from '@loyalty/shared';
import { db } from '../db/index.js';
import { comercios, usuarios_comercio, usuarios_superadmin } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { esComercioOperativo, mensajeBloqueoOperacion } from '../lib/state-machine.js';
import { registrarAuditoria } from '../lib/audit.js';
import { assertActiveSession } from '../modules/auth/auth.service.js';

export interface ComercioContext {
  id: string;
  nombre: string;
  slug: string;
  estado: EstadoComercio;
  planId: string | null;
  fechaVencimiento: string | null;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: JwtPayload;
    comercioContext?: ComercioContext;
  }
}

export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    const decoded = await request.jwtVerify<JwtPayload>();
    await assertActiveSession(decoded.jti);
    request.authUser = decoded;
  } catch {
    throw new AppError(401, 'No autorizado. Inicia sesión para continuar.');
  }
}

export async function requireSuperadmin(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  await requireAuth(request, _reply);
  if (request.authUser?.rol !== 'superadmin') {
    throw new AppError(403, 'Acceso no autorizado.');
  }
  const [admin] = await db
    .select({ id: usuarios_superadmin.id, estado: usuarios_superadmin.estado })
    .from(usuarios_superadmin)
    .where(eq(usuarios_superadmin.id, request.authUser.sub))
    .limit(1);

  if (!admin || admin.estado !== 'activo') {
    throw new AppError(403, 'Acceso no autorizado.');
  }
}

export async function requireComercio(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  await requireAuth(request, _reply);
  const auth = request.authUser;
  if (!auth || (auth.rol !== 'admin_comercio' && auth.rol !== 'empleado') || !auth.comercioId) {
    throw new AppError(403, 'No tienes permiso para acceder a esta sección.');
  }

  const [userRow] = await db
    .select({
      id: usuarios_comercio.id,
      estado: usuarios_comercio.estado,
      comercioId: usuarios_comercio.comercio_id,
    })
    .from(usuarios_comercio)
    .where(eq(usuarios_comercio.id, auth.sub))
    .limit(1);

  if (!userRow || userRow.estado !== 'activo' || userRow.comercioId !== auth.comercioId) {
    throw new AppError(403, 'Usuario de comercio inactivo o inválido.');
  }

  const [comercio] = await db
    .select({
      id: comercios.id,
      nombre: comercios.nombre,
      slug: comercios.slug,
      estado: comercios.estado,
      planId: comercios.plan_id,
      fechaVencimiento: comercios.fecha_vencimiento,
    })
    .from(comercios)
    .where(eq(comercios.id, auth.comercioId))
    .limit(1);

  if (!comercio) {
    throw new AppError(404, 'Comercio no encontrado.');
  }

  const estado = comercio.estado as EstadoComercio;
  if (estado === 'SUSPENDIDO') {
    throw new AppError(
      403,
      'La cuenta del comercio se encuentra suspendida. Contacta al administrador.',
    );
  }

  request.comercioContext = {
    ...comercio,
    estado,
  };
}

export async function requireComercioAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  await requireComercio(request, reply);
  if (request.authUser?.rol !== 'admin_comercio') {
    throw new AppError(403, 'Solo el administrador del comercio puede realizar esta acción.');
  }
}

export async function requireComercioOperativo(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  await requireComercio(request, reply);
  const estado = request.comercioContext?.estado;
  if (!estado || !esComercioOperativo(estado)) {
    throw new AppError(403, mensajeBloqueoOperacion(estado ?? 'SUSPENDIDO'));
  }
}

export async function assertSameComercio(
  request: FastifyRequest,
  targetComercioId: string,
): Promise<void> {
  const auth = request.authUser;
  if (!auth) {
    throw new AppError(401, 'No autorizado.');
  }
  if (auth.rol === 'superadmin') return;
  if (auth.comercioId !== targetComercioId) {
    await registrarAuditoria({
      usuarioId: auth.sub,
      comercioId: auth.comercioId,
      operacion: 'TENANT_VIOLATION',
      entidad: 'comercios',
      registroId: targetComercioId,
      datosNuevos: { ruta: request.url },
    });
    throw new AppError(403, 'No tienes permiso para acceder a esta sección.');
  }
}
