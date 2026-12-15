import { and, eq, lte } from 'drizzle-orm';
import cron, { type ScheduledTask } from 'node-cron';
import { db } from '../db/index.js';
import { comercios, estado_historial, suscripciones } from '../db/schema/index.js';
import { todayUtcDateString } from '../lib/dates.js';
import { registrarAuditoria } from '../lib/audit.js';
import { invalidateAdminDashboardCache } from '../lib/cache.js';

export interface ResultadoCronVencimientos {
  pruebasVencidas: number;
  suscripcionesVencidas: number;
}

export async function ejecutarRevisionVencimientos(
  fechaReferencia: string = todayUtcDateString(),
): Promise<ResultadoCronVencimientos> {
  let pruebasVencidas = 0;
  let suscripcionesVencidas = 0;

  // 1. Pruebas gratuitas vencidas (fecha_vencimiento <= hoy)
  const comerciosPruebaVencida = await db
    .select()
    .from(comercios)
    .where(
      and(eq(comercios.estado, 'PRUEBA_ACTIVA'), lte(comercios.fecha_vencimiento, fechaReferencia)),
    );

  for (const comercio of comerciosPruebaVencida) {
    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({ estado: 'PRUEBA_VENCIDA', updated_at: new Date() })
        .where(eq(comercios.id, comercio.id));

      await tx
        .update(suscripciones)
        .set({ estado: 'vencida', updated_at: new Date() })
        .where(
          and(
            eq(suscripciones.comercio_id, comercio.id),
            eq(suscripciones.tipo, 'PRUEBA'),
            eq(suscripciones.estado, 'activa'),
          ),
        );

      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: 'PRUEBA_ACTIVA',
        estado_nuevo: 'PRUEBA_VENCIDA',
        motivo: 'Vencimiento automático de prueba gratuita (00:00 UTC)',
        usuario_id: null,
      });

      await registrarAuditoria(
        {
          usuarioId: null,
          comercioId: comercio.id,
          operacion: 'AUTO_EXPIRE_TRIAL',
          entidad: 'comercios',
          registroId: comercio.id,
          datosAnteriores: { estado: 'PRUEBA_ACTIVA' },
          datosNuevos: { estado: 'PRUEBA_VENCIDA', fecha: fechaReferencia },
        },
        tx,
      );
    });
    pruebasVencidas++;
  }

  // 2. Suscripciones pagadas vencidas (CLIENTE_ACTIVO o PAGO_PENDIENTE con fecha_vencimiento <= hoy)
  const comerciosSubVencida = await db
    .select()
    .from(comercios)
    .where(lte(comercios.fecha_vencimiento, fechaReferencia));

  for (const comercio of comerciosSubVencida) {
    if (comercio.estado !== 'CLIENTE_ACTIVO' && comercio.estado !== 'PAGO_PENDIENTE') {
      continue;
    }

    const estadoAnterior = comercio.estado;
    await db.transaction(async (tx) => {
      await tx
        .update(comercios)
        .set({ estado: 'SUSCRIPCION_VENCIDA', updated_at: new Date() })
        .where(eq(comercios.id, comercio.id));

      await tx
        .update(suscripciones)
        .set({ estado: 'vencida', updated_at: new Date() })
        .where(
          and(
            eq(suscripciones.comercio_id, comercio.id),
            eq(suscripciones.tipo, 'SUSCRIPCION'),
            eq(suscripciones.estado, 'activa'),
          ),
        );

      await tx.insert(estado_historial).values({
        comercio_id: comercio.id,
        estado_anterior: estadoAnterior,
        estado_nuevo: 'SUSCRIPCION_VENCIDA',
        motivo: 'Vencimiento automático de suscripción (00:00 UTC)',
        usuario_id: null,
      });

      await registrarAuditoria(
        {
          usuarioId: null,
          comercioId: comercio.id,
          operacion: 'AUTO_EXPIRE_SUBSCRIPTION',
          entidad: 'comercios',
          registroId: comercio.id,
          datosAnteriores: { estado: estadoAnterior },
          datosNuevos: { estado: 'SUSCRIPCION_VENCIDA', fecha: fechaReferencia },
        },
        tx,
      );
    });
    suscripcionesVencidas++;
  }

  if (pruebasVencidas > 0 || suscripcionesVencidas > 0) {
    await invalidateAdminDashboardCache();
  }

  return { pruebasVencidas, suscripcionesVencidas };
}

export function iniciarCronVencimientos(): ScheduledTask {
  return cron.schedule(
    '0 0 * * *',
    async () => {
      try {
        const res = await ejecutarRevisionVencimientos();
        console.log(
          `[Cron 00:00 UTC] Vencimientos procesados: ${res.pruebasVencidas} pruebas, ${res.suscripcionesVencidas} suscripciones.`,
        );
      } catch (err) {
        console.error('[Cron 00:00 UTC] Error al procesar vencimientos:', err);
      }
    },
    { timezone: 'UTC' },
  );
}
