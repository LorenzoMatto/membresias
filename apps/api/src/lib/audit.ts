import { db } from '../db/index.js';
import { audit_log } from '../db/schema/index.js';

export interface AuditoriaInput {
  usuarioId?: string | null;
  comercioId?: string | null;
  operacion: string;
  entidad: string;
  registroId?: string | null;
  datosAnteriores?: unknown;
  datosNuevos?: unknown;
}

/**
 * Registra un evento en el historial de auditoría sin interrumpir la operación si se usa fuera de tx.
 */
export async function registrarAuditoria(
  input: AuditoriaInput,
  executor: Pick<typeof db, 'insert'> = db,
): Promise<void> {
  await executor.insert(audit_log).values({
    usuario_id: input.usuarioId ?? null,
    comercio_id: input.comercioId ?? null,
    operacion: input.operacion,
    entidad: input.entidad,
    registro_id: input.registroId ?? null,
    datos_anteriores: input.datosAnteriores ?? null,
    datos_nuevos: input.datosNuevos ?? null,
  });
}
