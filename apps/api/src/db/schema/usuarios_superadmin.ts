import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

export const usuarios_superadmin = pgTable('usuarios_superadmin', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: varchar('username', { length: 100 }).notNull().unique(),
  nombre: varchar('nombre', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password_hash: varchar('password_hash', { length: 255 }).notNull(),
  estado: varchar('estado', { length: 50 }).notNull().default('activo'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
