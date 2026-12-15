import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { JwtPayload, LoginResponse, RolUsuario } from '@loyalty/shared';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  ACCOUNT_LOCK_TTL_SECONDS,
  REFRESH_TOKEN_TTL_DAYS,
} from '@loyalty/shared';
import { db } from '../../db/index.js';
import { comercios, usuarios_comercio, usuarios_superadmin } from '../../db/schema/index.js';
import { env } from '../../config/env.js';
import { redis } from '../../lib/redis.js';
import { verifyPassword } from '../../lib/password.js';
import { AppError } from '../../lib/errors.js';
import { registrarAuditoria } from '../../lib/audit.js';

const INACTIVITY_TTL_SECONDS = 60 * 60; // 60 minutos

interface RefreshTokenPayload {
  sub: string;
  comercioId: string | null;
  rol: RolUsuario;
  username: string;
  nombre: string;
  jti: string;
  type: 'refresh';
}

function lockKey(scope: string, username: string): string {
  return `login:blocked:${scope}:${username.toLowerCase()}`;
}

function failsKey(scope: string, username: string): string {
  return `login:fails:${scope}:${username.toLowerCase()}`;
}

function sessionKey(jti: string): string {
  return `auth:session:${jti}`;
}

function blacklistKey(jti: string): string {
  return `auth:blacklist:${jti}`;
}

export async function assertActiveSession(jti: string): Promise<void> {
  const [blacklisted, activeSession] = await Promise.all([
    redis.get(blacklistKey(jti)),
    redis.get(sessionKey(jti)),
  ]);
  if (blacklisted || !activeSession) {
    throw new AppError(401, 'La sesión ha expirado o fue cerrada.');
  }
}

async function signRefreshToken(
  app: FastifyInstance,
  payload: RefreshTokenPayload,
): Promise<string> {
  return app.jwt.sign(payload, {
    key: env.REFRESH_TOKEN_SECRET,
    expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`,
  });
}

async function verifyRefreshToken(
  app: FastifyInstance,
  token: string,
): Promise<RefreshTokenPayload> {
  return app.jwt.verify<RefreshTokenPayload>(token, {
    key: env.REFRESH_TOKEN_SECRET,
  });
}

export async function loginUsuario(
  app: FastifyInstance,
  input: { username: string; password: string; scope?: 'superadmin' | 'comercio' | undefined },
): Promise<{ response: LoginResponse; refreshToken: string }> {
  const usernameNorm = input.username.trim().toLowerCase();
  const scopeKey = input.scope ?? 'all';
  const bKey = lockKey(scopeKey, usernameNorm);
  const fKey = failsKey(scopeKey, usernameNorm);

  const isBlocked = await redis.get(bKey);
  if (isBlocked) {
    const ttl = Math.max(1, await redis.ttl(bKey));
    throw new AppError(
      429,
      `Cuenta bloqueada temporalmente. Intenta de nuevo en ${ttl} segundos.`,
      {
        code: 'ACCOUNT_LOCKED',
        fields: { retryAfterSeconds: String(ttl) },
      },
    );
  }

  let usuarioEncontrado: {
    id: string;
    username: string;
    nombre: string;
    passwordHash: string;
    rol: RolUsuario;
    comercioId: string | null;
    estado: string;
    comercioEstado?: string;
  } | null = null;

  if (!input.scope || input.scope === 'superadmin') {
    const [admin] = await db
      .select()
      .from(usuarios_superadmin)
      .where(eq(usuarios_superadmin.username, usernameNorm))
      .limit(1);

    if (admin) {
      usuarioEncontrado = {
        id: admin.id,
        username: admin.username,
        nombre: admin.nombre,
        passwordHash: admin.password_hash,
        rol: 'superadmin',
        comercioId: null,
        estado: admin.estado,
      };
    }
  }

  if (!usuarioEncontrado && (!input.scope || input.scope === 'comercio')) {
    const [userCom] = await db
      .select({
        id: usuarios_comercio.id,
        username: usuarios_comercio.username,
        nombre: usuarios_comercio.nombre,
        passwordHash: usuarios_comercio.password_hash,
        rol: usuarios_comercio.rol,
        comercioId: usuarios_comercio.comercio_id,
        estado: usuarios_comercio.estado,
        comercioEstado: comercios.estado,
      })
      .from(usuarios_comercio)
      .innerJoin(comercios, eq(usuarios_comercio.comercio_id, comercios.id))
      .where(eq(usuarios_comercio.username, usernameNorm))
      .limit(1);

    if (userCom) {
      usuarioEncontrado = {
        id: userCom.id,
        username: userCom.username,
        nombre: userCom.nombre,
        passwordHash: userCom.passwordHash,
        rol: userCom.rol as RolUsuario,
        comercioId: userCom.comercioId,
        estado: userCom.estado,
        comercioEstado: userCom.comercioEstado,
      };
    }
  }

  const passwordValida = usuarioEncontrado
    ? await verifyPassword(input.password, usuarioEncontrado.passwordHash)
    : false;

  if (!usuarioEncontrado || !passwordValida) {
    const attempts = await redis.incr(fKey);
    if (attempts === 1) {
      await redis.expire(fKey, ACCOUNT_LOCK_TTL_SECONDS);
    }
    if (attempts >= 8) {
      const lockLevelKey = `auth:lock-level:${input.username.toLowerCase()}`;
      const level = await redis.incr(lockLevelKey);
      await redis.expire(lockLevelKey, 86_400 * 2);
      const lockDurations = [60, 180, 300, 600, 3600, 86400];
      const lockSeconds = lockDurations[Math.min(level - 1, lockDurations.length - 1)] ?? 86400;
      await redis.set(bKey, '1', 'EX', lockSeconds);
      await redis.del(fKey);
  await redis.del(`auth:lock-level:${input.username.toLowerCase()}`);
      throw new AppError(
        429,
        `Cuenta bloqueada temporalmente. Intenta de nuevo en ${lockSeconds} segundos.`,
        {
          code: 'ACCOUNT_LOCKED',
          fields: { retryAfterSeconds: String(lockSeconds) },
        },
      );
    }
    throw new AppError(401, 'Usuario o contraseña incorrectos.');
  }

  if (usuarioEncontrado.estado !== 'activo') {
    throw new AppError(403, 'Tu usuario se encuentra desactivado.');
  }

  if (usuarioEncontrado.comercioEstado === 'SUSPENDIDO') {
    throw new AppError(
      403,
      'La cuenta del comercio se encuentra suspendida. Contacta al administrador.',
    );
  }

  await redis.del(fKey);
  await redis.del(`auth:lock-level:${input.username.toLowerCase()}`);

  const jti = randomUUID();
  const userSessionKey = `auth:user-active-jti:${usuarioEncontrado.id}`;
  const prevJti = await redis.get(userSessionKey);
  if (prevJti) {
    await redis.del(sessionKey(prevJti));
  }
  await redis.set(userSessionKey, jti, 'EX', INACTIVITY_TTL_SECONDS);
  await redis.set(sessionKey(jti), usuarioEncontrado.id, 'EX', INACTIVITY_TTL_SECONDS);

  const accessPayload: Omit<JwtPayload, 'iat' | 'exp'> = {
    sub: usuarioEncontrado.id,
    comercioId: usuarioEncontrado.comercioId,
    rol: usuarioEncontrado.rol,
    username: usuarioEncontrado.username,
    nombre: usuarioEncontrado.nombre,
    jti,
  };

  const accessToken = app.jwt.sign(accessPayload, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });

  const refreshToken = await signRefreshToken(app, {
    ...accessPayload,
    jti,
    type: 'refresh',
  });

  await registrarAuditoria({
    usuarioId: usuarioEncontrado.id,
    comercioId: usuarioEncontrado.comercioId,
    operacion: 'LOGIN',
    entidad: usuarioEncontrado.rol === 'superadmin' ? 'usuarios_superadmin' : 'usuarios_comercio',
    registroId: usuarioEncontrado.id,
  });

  return {
    response: {
      accessToken,
      usuario: {
        id: usuarioEncontrado.id,
        username: usuarioEncontrado.username,
        nombre: usuarioEncontrado.nombre,
        rol: usuarioEncontrado.rol,
        comercioId: usuarioEncontrado.comercioId,
      },
    },
    refreshToken,
  };
}

export async function refreshAccessToken(
  app: FastifyInstance,
  refreshTokenCookie: string | undefined,
): Promise<{
  response: { accessToken: string; usuario: LoginResponse['usuario'] };
  refreshToken: string;
}> {
  if (!refreshTokenCookie) {
    throw new AppError(401, 'Sesión no iniciada o expirada.');
  }

  let decoded: RefreshTokenPayload;
  try {
    decoded = await verifyRefreshToken(app, refreshTokenCookie);
  } catch {
    throw new AppError(401, 'Token de actualización inválido o expirado.');
  }

  if (decoded.type !== 'refresh' || !decoded.jti) {
    throw new AppError(401, 'Token inválido.');
  }

  await assertActiveSession(decoded.jti);

  // Verificar estado actual en BD
  if (decoded.rol === 'superadmin') {
    const [admin] = await db
      .select()
      .from(usuarios_superadmin)
      .where(eq(usuarios_superadmin.id, decoded.sub))
      .limit(1);
    if (!admin || admin.estado !== 'activo') {
      throw new AppError(403, 'Usuario inactivo.');
    }
  } else {
    const [userCom] = await db
      .select({
        estado: usuarios_comercio.estado,
        comercioEstado: comercios.estado,
      })
      .from(usuarios_comercio)
      .innerJoin(comercios, eq(usuarios_comercio.comercio_id, comercios.id))
      .where(eq(usuarios_comercio.id, decoded.sub))
      .limit(1);

    if (!userCom || userCom.estado !== 'activo') {
      throw new AppError(403, 'Usuario de comercio inactivo.');
    }
    if (userCom.comercioEstado === 'SUSPENDIDO') {
      throw new AppError(403, 'La cuenta del comercio se encuentra suspendida.');
    }
  }

  // Rotar refresh token: el token anterior queda inutilizable tras el primer uso.
  const nextJti = randomUUID();
  const rotated = await redis
    .multi()
    .set(sessionKey(nextJti), decoded.sub, 'EX', INACTIVITY_TTL_SECONDS)
    .set(blacklistKey(decoded.jti), '1', 'EX', REFRESH_TOKEN_TTL_DAYS * 86_400)
    .del(sessionKey(decoded.jti))
    .exec();
  if (!rotated) {
    throw new AppError(503, 'No se pudo renovar la sesión. Intenta nuevamente.');
  }

  const accessToken = app.jwt.sign(
    {
      sub: decoded.sub,
      comercioId: decoded.comercioId,
      rol: decoded.rol,
      username: decoded.username,
      nombre: decoded.nombre,
      jti: nextJti,
    },
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS },
  );

  const usuario = {
    id: decoded.sub,
    username: decoded.username,
    nombre: decoded.nombre,
    rol: decoded.rol,
    comercioId: decoded.comercioId,
  };
  const refreshToken = await signRefreshToken(app, {
    sub: decoded.sub,
    comercioId: decoded.comercioId,
    rol: decoded.rol,
    username: decoded.username,
    nombre: decoded.nombre,
    jti: nextJti,
    type: 'refresh',
  });

  return {
    response: {
      accessToken,
      usuario,
    },
    refreshToken,
  };
}

export async function logoutUsuario(
  app: FastifyInstance,
  refreshTokenCookie: string | undefined,
): Promise<void> {
  if (!refreshTokenCookie) return;
  try {
    const decoded = await verifyRefreshToken(app, refreshTokenCookie);
    if (decoded.jti) {
      await redis.set(blacklistKey(decoded.jti), '1', 'EX', REFRESH_TOKEN_TTL_DAYS * 86_400);
      await redis.del(sessionKey(decoded.jti));
    }
  } catch {
    // Si ya expiró el refresh token, igualmente se limpia la cookie en el controlador
  }
}
