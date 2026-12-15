import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';

export const usuarios_comercio = pgTable('usuarios_comercio', {
  id: uuid('id').primaryKey().defaultRandom(),
  comercio_id: uuid('comercio_id')
    .notNull()
    .references(() => comercios.id),
  nombre: varchar('nombre', { length: 255 }).notNull().default('Usuario'),
  username: varchar('username', { length: 100 }).notNull().unique(),
  password_hash: varchar('password_hash', { length: 255 }).notNull(),
  rol: varchar('rol', { length: 50 }).notNull(), // 'admin_comercio' | 'empleado'
  estado: varchar('estado', { length: 50 }).notNull().default('activo'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
