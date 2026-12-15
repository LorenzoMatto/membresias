import { redis } from '../lib/redis.js';

export const ADMIN_DASHBOARD_CACHE_KEY = 'admin:dashboard:summary';
export const ADMIN_DASHBOARD_CACHE_TTL_SECONDS = 300; // 5 minutos

export async function invalidateAdminDashboardCache(): Promise<void> {
  try {
    await redis.del(ADMIN_DASHBOARD_CACHE_KEY);
  } catch {
    // No bloquear operaciones si Redis falla momentáneamente en caché
  }
}

export async function invalidatePublicComercioCache(slug: string): Promise<void> {
  try {
    await redis.del(`public:comercio:${slug}`);
  } catch {
    // Ignorar fallo transitorio de caché
  }
}
