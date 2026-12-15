import { pgTable, uuid, varchar, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { comercios } from './comercios.js';
import { clientes } from './clientes.js';
import { tarjetas } from './tarjetas.js';
import { usuarios_comercio } from './usuarios_comercio.js';

export const transacciones = pgTable(
  'transacciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transaction_id: uuid('transaction_id').notNull(),
    comercio_id: uuid('comercio_id')
      .notNull()
      .references(() => comercios.id),
    cliente_id: uuid('cliente_id')
      .notNull()
      .references(() => clientes.id),
    tarjeta_id: uuid('tarjeta_id')
      .notNull()
      .references(() => tarjetas.id),
    usuario_id: uuid('usuario_id')
      .notNull()
      .references(() => usuarios_comercio.id),
    tipo: varchar('tipo', { length: 20 }).notNull(), // 'SELLO' | 'CANJE'
    referencia_id: uuid('referencia_id').notNull(),
    descripcion: varchar('descripcion', { length: 255 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('transacciones_transaction_id_idx').on(table.transaction_id),
    index('transacciones_comercio_fecha_idx').on(table.comercio_id, table.created_at),
  ],
);
