import { pgTable, uuid, varchar, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';
import { cuentas_clientes } from './cuentas_clientes.js';

export const clientes = pgTable(
  'clientes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    telefono: varchar('telefono', { length: 15 }).notNull(),
    nombre: varchar('nombre', { length: 255 }),
    cuenta_id: uuid('cuenta_id').references(() => cuentas_clientes.id),
    pin_hash: varchar('pin_hash', { length: 255 }),
    token_enlace: varchar('token_enlace', { length: 255 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Índice único compuesto: un cliente por comercio con el mismo teléfono
    uniqueIndex('clientes_comercio_telefono_idx').on(table.comercio_id, table.telefono),
    // Índice único en token_enlace
    uniqueIndex('clientes_token_enlace_idx').on(table.token_enlace),
    // Índice para búsquedas por nombre dentro del comercio
    index('clientes_comercio_nombre_idx').on(table.comercio_id, table.nombre),
  ],
);
