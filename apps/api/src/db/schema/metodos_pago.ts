import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

export const metodos_pago = pgTable('metodos_pago', {
  id: uuid('id').primaryKey().defaultRandom(),
  codigo: varchar('codigo', { length: 50 }).notNull().unique(),
  nombre: varchar('nombre', { length: 100 }).notNull().unique(),
  activo: boolean('activo').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
