import fs from 'node:fs/promises';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { AppError, formatZodErrors } from './lib/errors.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { publicRoutes } from './modules/public/public.routes.js';
import { adminModuleRoutes } from './modules/admin/index.js';
import { comercioModuleRoutes } from './modules/comercio/index.js';

export async function buildApp(options?: { logger?: boolean }): Promise<FastifyInstance> {
  const useLogger = options?.logger ?? env.NODE_ENV === 'development';

  const app = Fastify({
    bodyLimit: 5 * 1024 * 1024,
    trustProxy: env.NODE_ENV === 'production',
    logger: useLogger
      ? {
          transport: {
            target: 'pino-pretty',
            options: { colorize: true },
          },
        }
      : false,
  });

  await app.register(helmet, {
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      error: 'Demasiadas solicitudes. Intenta nuevamente en un minuto.',
    }),
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(cookie, {
    secret: env.COOKIE_SECRET,
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 2 * 1024 * 1024 + 1024, // 2 MB + margen mínimo
      files: 1,
    },
  });

  await fs.mkdir(env.STORAGE_PATH, { recursive: true });
  await app.register(fastifyStatic, {
    root: env.STORAGE_PATH,
    prefix: '/uploads/',
    decorateReply: false,
    setHeaders: (res) => {
      res.header('X-Content-Type-Options', 'nosniff');
      res.header('Cache-Control', 'public, max-age=86400, immutable');
    },
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof ZodError) {
      return reply.status(422).send({
        error: 'Datos de entrada inválidos.',
        fields: formatZodErrors(err),
      });
    }

    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: err.message,
        ...(err.fields ? { fields: err.fields } : {}),
        ...(err.code ? { code: err.code } : {}),
      });
    }

    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr.code === 'FST_REQ_FILE_TOO_LARGE') {
      return reply.status(422).send({ error: 'El archivo supera el tamaño máximo de 2 MB.' });
    }

    if (fastifyErr.statusCode && fastifyErr.statusCode < 500) {
      return reply.status(fastifyErr.statusCode).send({
        error: fastifyErr.message ?? 'Solicitud inválida.',
      });
    }

    app.log.error(err);
    return reply.status(500).send({ error: 'Error interno del servidor.' });
  });

  app.get('/health', () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  await app.register(authRoutes);
  await app.register(publicRoutes);
  await app.register(adminModuleRoutes, { prefix: '/admin' });
  await app.register(comercioModuleRoutes, { prefix: '/comercio' });

  return app;
}
