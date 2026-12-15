import { config as loadDotenv } from 'dotenv';
import path from 'node:path';
import { defineConfig } from 'drizzle-kit';

loadDotenv({ path: path.resolve(process.cwd(), '../../.env') });
loadDotenv({ path: path.resolve(process.cwd(), '.env') });

/**
 * Configuración de Drizzle Kit para generación de migraciones
 * y comandos de CLI
 */
export default defineConfig({
  schema: './src/db/schema/**/*.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
