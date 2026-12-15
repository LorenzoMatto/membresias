import { pgTable, uuid, integer, varchar, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { clientes } from './clientes.js';
import { comercios } from './comercios.js';
import { programas_fidelizacion } from './programas_fidelizacion.js';

export const tarjetas = pgTable(
  'tarjetas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cliente_id: uuid('cliente_id')
      .notNull()
      .references(() => clientes.id),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    programa_id: uuid('programa_id')
      .notNull()
      .references(() => programas_fidelizacion.id),
    sellos_necesarios_snapshot: integer('sellos_necesarios_snapshot').notNull(),
    recompensa_snapshot: varchar('recompensa_snapshot', { length: 200 }),
    sellos_acumulados: integer('sellos_acumulados').notNull().default(0),
    premios_raspados: jsonb('premios_raspados').$type<number[]>().notNull().default([]),
    estado: varchar('estado', { length: 50 }).notNull().default('activa'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Índice compuesto en cliente_id, comercio_id y estado
    index('tarjetas_cliente_comercio_estado_idx').on(
      table.cliente_id,
      table.comercio_id,
      table.estado,
    ),
  ],
);
