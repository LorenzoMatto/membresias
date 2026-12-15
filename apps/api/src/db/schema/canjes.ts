import { pgTable, uuid, varchar, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { tarjetas } from './tarjetas.js';
import { clientes } from './clientes.js';
import { comercios } from './comercios.js';
import { usuarios_comercio } from './usuarios_comercio.js';

export const canjes = pgTable(
  'canjes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transaction_id: uuid('transaction_id').notNull(),
    tarjeta_id: uuid('tarjeta_id')
      .notNull()
      .references(() => tarjetas.id),
    cliente_id: uuid('cliente_id')
      .notNull()
      .references(() => clientes.id),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    empleado_id: uuid('empleado_id')
      .notNull()
      .references(() => usuarios_comercio.id),
    descripcion_recompensa: varchar('descripcion_recompensa', { length: 200 }).notNull(),
    canjeado_en: timestamp('canjeado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('canjes_transaction_id_idx').on(table.transaction_id),
    uniqueIndex('canjes_tarjeta_id_idx').on(table.tarjeta_id),
    index('canjes_comercio_fecha_idx').on(table.comercio_id, table.canjeado_en),
  ],
);
