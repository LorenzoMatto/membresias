import { pgTable, timestamp, uuid, varchar, uniqueIndex } from 'drizzle-orm/pg-core';

export const cuentas_clientes = pgTable(
  'cuentas_clientes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    telefono: varchar('telefono', { length: 15 }).notNull(),
    nombre: varchar('nombre', { length: 120 }).notNull(),
    pin_hash: varchar('pin_hash', { length: 255 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('cuentas_clientes_telefono_idx').on(table.telefono)],
);
