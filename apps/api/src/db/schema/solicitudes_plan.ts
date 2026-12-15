import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';
import { planes } from './planes.js';

export const solicitudes_plan = pgTable('solicitudes_plan', {
  id: uuid('id').primaryKey().defaultRandom(),
  comercio_id: uuid('comercio_id')
    .notNull()
    .references(() => comercios.id),
  plan_id: uuid('plan_id')
    .notNull()
    .references(() => planes.id),
  periodo_solicitado: varchar('periodo_solicitado', { length: 30 }).notNull().default('MENSUAL'),
  mensaje: text('mensaje'),
  estado: varchar('estado', { length: 30 }).notNull().default('PENDIENTE'), // 'PENDIENTE' | 'ATENDIDA' | 'RECHAZADA'
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  atendida_en: timestamp('atendida_en', { withTimezone: true }),
});
