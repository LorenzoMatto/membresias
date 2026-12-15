import { config as loadDotenv } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
  path.resolve(__dirname, '../../../../.env'),
];

for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    loadDotenv({ path: envPath });
    break;
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Variable de entorno obligatoria no definida: ${name}`);
  }
  return value;
}

function requiredSecret(name: string): string {
  const value = requiredEnv(name);
  if (value.length < 32 || /cambia-esto|local_dev|minimo_32|example|changeme/i.test(value)) {
    throw new Error(`${name} debe ser un secreto aleatorio de al menos 32 caracteres.`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const appDomain = requiredEnv('APP_DOMAIN');
const cookieSameSite = process.env.COOKIE_SAME_SITE ?? 'strict';
const corsOrigin = requiredEnv('CORS_ORIGIN')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (corsOrigin.length === 0) {
  throw new Error('CORS_ORIGIN debe contener al menos un origen.');
}

if (!['strict', 'lax', 'none'].includes(cookieSameSite)) {
  throw new Error('COOKIE_SAME_SITE debe ser "strict", "lax" o "none".');
}

if (
  nodeEnv === 'production' &&
  (!appDomain.startsWith('https://') || corsOrigin.some((origin) => !origin.startsWith('https://')))
) {
  throw new Error('APP_DOMAIN y CORS_ORIGIN deben usar HTTPS en producción.');
}

// El sistema de archivos de las funciones de Vercel es de solo lectura.
// /tmp es el único espacio escribible y se limpia entre instancias.
const storagePath = process.env.VERCEL
  ? '/tmp/loyalty-uploads'
  : path.resolve(path.resolve(__dirname, '../../../../'), process.env.STORAGE_PATH ?? './uploads');

export const env = {
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT ?? 3000),
  HOST: process.env.HOST ?? '0.0.0.0',
  DATABASE_URL: requiredEnv('DATABASE_URL'),
  REDIS_URL: requiredEnv('REDIS_URL'),
  JWT_SECRET: requiredSecret('JWT_SECRET'),
  REFRESH_TOKEN_SECRET: requiredSecret('REFRESH_TOKEN_SECRET'),
  COOKIE_SECRET: requiredSecret('COOKIE_SECRET'),
  QR_TOKEN_SECRET: requiredSecret('QR_TOKEN_SECRET'),
  APP_DOMAIN: appDomain,
  CORS_ORIGIN: corsOrigin,
  // Los paneles y la API se publican en dominios distintos (Vercel/Railway).
  // En ese caso Railway debe recibir COOKIE_SAME_SITE=none para permitir renovar
  // la sesi\u00f3n desde los paneles. Con un dominio propio compartido se puede usar strict.
  COOKIE_SAME_SITE: cookieSameSite as 'strict' | 'lax' | 'none',
  STORAGE_TYPE: process.env.STORAGE_TYPE ?? 'local',
  STORAGE_PATH: storagePath,
} as const;
