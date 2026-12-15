import { pgTable, uuid, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { tarjetas } from './tarjetas.js';
import { clientes } from './clientes.js';
import { comercios } from './comercios.js';
import { usuarios_comercio } from './usuarios_comercio.js';

export const sellos = pgTable(
  'sellos',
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
    acreditado_en: timestamp('acreditado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Índice único en transaction_id para prevenir duplicados
    uniqueIndex('sellos_transaction_id_idx').on(table.transaction_id),
    // Índice en tarjeta_id para consultas rápidas de sellos por tarjeta
    index('sellos_tarjeta_id_idx').on(table.tarjeta_id),
    index('sellos_comercio_fecha_idx').on(table.comercio_id, table.acreditado_en),
  ],
);
