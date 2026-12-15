import type { FastifyInstance } from 'fastify';
import { requireComercio } from '../../middleware/auth.js';
import { comercioDashboardRoutes } from './dashboard.routes.js';
import { comercioClientesRoutes } from './clientes.routes.js';
import { comercioSellosRoutes } from './sellos.routes.js';
import { comercioProgramaRoutes } from './programa.routes.js';
import { comercioMensajesRoutes } from './mensajes.routes.js';

export async function comercioModuleRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireComercio);

  await app.register(comercioDashboardRoutes);
  await app.register(comercioClientesRoutes);
  await app.register(comercioSellosRoutes);
  await app.register(comercioProgramaRoutes);
  await app.register(comercioMensajesRoutes);
}
