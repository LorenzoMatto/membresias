import { boolean, index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';

export const mensajes_soporte = pgTable(
  'mensajes_soporte',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    remitente_rol: varchar('remitente_rol', { length: 30 }).notNull(), // 'superadmin' | 'admin_comercio'
    remitente_id: uuid('remitente_id').notNull(),
    remitente_nombre: varchar('remitente_nombre', { length: 120 }).notNull(),
    contenido: text('contenido').notNull(),
    imagen_base64: text('imagen_base64'),
    leido: boolean('leido').notNull().default(false),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('mensajes_comercio_fecha_idx').on(table.comercio_id, table.created_at)],
);
