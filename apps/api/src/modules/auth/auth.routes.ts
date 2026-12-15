import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { REFRESH_TOKEN_TTL_DAYS } from '@loyalty/shared';
import { db } from '../../db/index.js';
import { comercios } from '../../db/schema/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../lib/errors.js';
import { env } from '../../config/env.js';
import { loginUsuario, logoutUsuario, refreshAccessToken } from './auth.service.js';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'El nombre de usuario es obligatorio').max(100),
  password: z.string().min(1, 'La contraseña es obligatoria').max(200),
  scope: z.enum(['superadmin', 'comercio']).optional(),
});

const REFRESH_COOKIE_NAME = 'loyalty_refresh';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/auth/login',
    {
      config: {
        rateLimit: {
          max: 8,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const { response, refreshToken } = await loginUsuario(app, body);

    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: env.COOKIE_SAME_SITE,
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: REFRESH_TOKEN_TTL_DAYS * 86_400,
    });

    return reply.send(response);
  });

  app.post('/auth/refresh', async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE_NAME];
    const { response, refreshToken } = await refreshAccessToken(app, token);
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: env.COOKIE_SAME_SITE,
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: REFRESH_TOKEN_TTL_DAYS * 86_400,
    });
    return reply.send(response);
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE_NAME];
    await logoutUsuario(app, token);
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/' });
    return reply.send({ ok: true });
  });

  app.get('/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    const auth = request.authUser;
    if (!auth) throw new AppError(401, 'No autorizado.');
    let comercio = null;

    if (auth.comercioId) {
      const [row] = await db
        .select({
          id: comercios.id,
          nombre: comercios.nombre,
          slug: comercios.slug,
          estado: comercios.estado,
          planId: comercios.plan_id,
          fechaInicioPrueba: comercios.fecha_inicio_prueba,
          fechaVencimiento: comercios.fecha_vencimiento,
        })
        .from(comercios)
        .where(eq(comercios.id, auth.comercioId))
        .limit(1);
      comercio = row ?? null;
    }

    return reply.send({
      usuario: {
        id: auth.sub,
        username: auth.username,
        nombre: auth.nombre,
        rol: auth.rol,
        comercioId: auth.comercioId,
      },
      comercio,
    });
  });
}
