import { pgTable, uuid, varchar, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';

export const audit_log = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuario_id: uuid('usuario_id'),
    comercio_id: uuid('comercio_id').references(() => comercios.id),
    operacion: varchar('operacion', { length: 100 }).notNull(),
    entidad: varchar('entidad', { length: 100 }).notNull(),
    registro_id: uuid('registro_id'),
    datos_anteriores: jsonb('datos_anteriores'),
    datos_nuevos: jsonb('datos_nuevos'),
    ocurrido_en: timestamp('ocurrido_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Índice compuesto en comercio_id y ocurrido_en para consultas de auditoría
    index('audit_log_comercio_fecha_idx').on(table.comercio_id, table.ocurrido_en),
  ],
);
