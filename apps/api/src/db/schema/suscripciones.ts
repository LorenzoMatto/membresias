import { pgTable, uuid, numeric, varchar, date, timestamp } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';
import { planes } from './planes.js';

export const suscripciones = pgTable('suscripciones', {
  id: uuid('id').primaryKey().defaultRandom(),
  comercio_id: uuid('comercio_id')
    .notNull()
    .references(() => comercios.id),
  plan_id: uuid('plan_id').references(() => planes.id),
  tipo: varchar('tipo', { length: 20 }).notNull().default('SUSCRIPCION'), // 'PRUEBA' | 'SUSCRIPCION'
  periodo_facturacion: varchar('periodo_facturacion', { length: 30 }).notNull().default('MENSUAL'), // 'PRUEBA' | 'MENSUAL' | 'ANUAL' | 'PERSONALIZADO'
  importe: numeric('importe', { precision: 10, scale: 2 }).notNull().default('0.00'),
  metodo_pago: varchar('metodo_pago', { length: 100 }),
  fecha_inicio: date('fecha_inicio').notNull(),
  fecha_vencimiento: date('fecha_vencimiento').notNull(),
  estado: varchar('estado', { length: 50 }).notNull().default('activa'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
