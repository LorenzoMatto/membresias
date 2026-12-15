import {
  boolean,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
  index,
} from 'drizzle-orm/pg-core';
import type { PremioCasilla, VisibilidadPremios } from '@loyalty/shared';
import { comercios } from './comercios.js';

export const programas_fidelizacion = pgTable(
  'programas_fidelizacion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    nombre: varchar('nombre', { length: 60 }).notNull(),
    sellos_necesarios: integer('sellos_necesarios').notNull(),
    descripcion_recompensa: varchar('descripcion_recompensa', { length: 200 }).notNull(),
    logo_url: varchar('logo_url', { length: 500 }),
    color_primario: varchar('color_primario', { length: 7 }).notNull().default('#4f46e5'),
    color_secundario: varchar('color_secundario', { length: 7 }).notNull().default('#0f172a'),
    usar_logo_como_sello: boolean('usar_logo_como_sello').notNull().default(false),
    visibilidad_premios: varchar('visibilidad_premios', { length: 30 })
      .$type<VisibilidadPremios>()
      .notNull()
      .default('SIEMPRE'),
    premios_casillas: jsonb('premios_casillas').$type<PremioCasilla[]>().notNull().default([]),
    estado: varchar('estado', { length: 50 }).notNull().default('activo'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('programas_comercio_idx').on(table.comercio_id)],
);
