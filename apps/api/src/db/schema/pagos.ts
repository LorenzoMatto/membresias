import { pgTable, uuid, numeric, varchar, date, text, timestamp } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';
import { planes } from './planes.js';
import { suscripciones } from './suscripciones.js';

export const pagos = pgTable('pagos', {
  id: uuid('id').primaryKey().defaultRandom(),
  comercio_id: uuid('comercio_id')
    .notNull()
    .references(() => comercios.id),
  plan_id: uuid('plan_id')
    .notNull()
    .references(() => planes.id),
  suscripcion_id: uuid('suscripcion_id').references(() => suscripciones.id),
  importe: numeric('importe', { precision: 10, scale: 2 }).notNull(),
  fecha_pago: date('fecha_pago').notNull(),
  fecha_vencimiento_resultante: date('fecha_vencimiento_resultante'),
  metodo_pago: varchar('metodo_pago', { length: 100 }).notNull(),
  observaciones: text('observaciones'),
  estado: varchar('estado', { length: 50 }).notNull().default('PAGADO'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
