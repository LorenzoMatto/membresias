import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.js';

/**
 * Cliente de conexión PostgreSQL
 * Se configura con la variable de entorno DATABASE_URL
 */
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL no está definida en las variables de entorno');
}

// Conexión al servidor PostgreSQL
export const sql = postgres(connectionString, {
  max: 10, // Pool de 10 conexiones máximas
  idle_timeout: 20, // Cierra conexión inactiva después de 20 segundos
  connect_timeout: 10, // Timeout de conexión 10 segundos
  // Required by Supabase shared pooler (port 6543).
  prepare: false,
});

/**
 * Instancia de Drizzle ORM
 * Esta es la interfaz principal para realizar queries
 */
export const db = drizzle(sql, { schema });
export type Database = typeof db;
