import type { FastifyInstance } from 'fastify';
import { requireSuperadmin } from '../../middleware/auth.js';
import { adminPlanesRoutes } from './planes.routes.js';
import { adminComerciosRoutes } from './comercios.routes.js';
import { adminSuscripcionesRoutes } from './suscripciones.routes.js';
import { adminDashboardRoutes } from './dashboard.routes.js';
import { adminMensajesRoutes } from './mensajes.routes.js';

export async function adminModuleRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireSuperadmin);

  await app.register(adminDashboardRoutes);
  await app.register(adminPlanesRoutes);
  await app.register(adminComerciosRoutes);
  await app.register(adminSuscripcionesRoutes);
  await app.register(adminMensajesRoutes);
}
