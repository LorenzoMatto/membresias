import { pgTable, uuid, varchar, date, timestamp } from 'drizzle-orm/pg-core';
import { planes } from './planes.js';

export const comercios = pgTable('comercios', {
  id: uuid('id').primaryKey().defaultRandom(),
  nombre: varchar('nombre', { length: 255 }).notNull(),
  nombre_responsable: varchar('nombre_responsable', { length: 255 }).notNull(),
  telefono: varchar('telefono', { length: 50 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  username: varchar('username', { length: 100 }).notNull().unique(),
  password_hash: varchar('password_hash', { length: 255 }).notNull(),
  estado: varchar('estado', { length: 50 }).notNull().default('PRUEBA_ACTIVA'),
  plan_id: uuid('plan_id').references(() => planes.id),
  fecha_inicio_prueba: date('fecha_inicio_prueba'),
  fecha_vencimiento: date('fecha_vencimiento'),
  politicas_aceptadas_at: timestamp('politicas_aceptadas_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
