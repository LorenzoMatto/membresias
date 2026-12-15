import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';

export const estado_historial = pgTable('estado_historial', {
  id: uuid('id').primaryKey().defaultRandom(),
  comercio_id: uuid('comercio_id')
    .notNull()
    .references(() => comercios.id),
  estado_anterior: varchar('estado_anterior', { length: 50 }),
  estado_nuevo: varchar('estado_nuevo', { length: 50 }).notNull(),
  motivo: text('motivo'),
  usuario_id: uuid('usuario_id'), // Puede ser null para transiciones automáticas
  cambiado_en: timestamp('cambiado_en', { withTimezone: true }).notNull().defaultNow(),
});
