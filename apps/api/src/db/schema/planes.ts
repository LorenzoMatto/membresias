import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  jsonb,
  timestamp,
} from 'drizzle-orm/pg-core';

export const planes = pgTable('planes', {
  id: uuid('id').primaryKey().defaultRandom(),
  nombre: varchar('nombre', { length: 255 }).notNull().unique(),
  precio_mensual: numeric('precio_mensual', { precision: 10, scale: 2 }).notNull(),
  precio_anual: numeric('precio_anual', { precision: 10, scale: 2 }),
  descripcion: text('descripcion'),
  limite_clientes: integer('limite_clientes'),
  limite_transacciones: integer('limite_transacciones'),
  limite_usuarios: integer('limite_usuarios'),
  funcionalidades: jsonb('funcionalidades').$type<string[]>().notNull().default([]),
  estado: varchar('estado', { length: 50 }).notNull().default('activo'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
