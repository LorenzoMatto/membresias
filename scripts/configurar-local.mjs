import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const envPath = resolve(root, '.env');
const examplePath = resolve(root, '.env.example');
let content = readFileSync(existsSync(envPath) ? envPath : examplePath, 'utf8');

const secret = () => randomBytes(48).toString('base64url');
const values = {
  POSTGRES_PASSWORD: secret(),
  REDIS_PASSWORD: secret(),
  JWT_SECRET: secret(),
  REFRESH_TOKEN_SECRET: secret(),
  COOKIE_SECRET: secret(),
  QR_TOKEN_SECRET: secret(),
};

values.DATABASE_URL = `postgresql://loyalty_user:${values.POSTGRES_PASSWORD}@localhost:5434/loyalty_db`;
values.REDIS_URL = `redis://:${values.REDIS_PASSWORD}@localhost:6380`;

for (const [name, value] of Object.entries(values)) {
  const matcher = new RegExp(`^${name}=.*$`, 'm');
  content = matcher.test(content)
    ? content.replace(matcher, `${name}=${value}`)
    : `${content.trimEnd()}\n${name}=${value}\n`;
}

writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
console.log('Configuración local creada en .env con credenciales aleatorias.');
console.log(
  'Úsala antes del primer `docker compose up`; no la ejecutes sobre una base existente sin rotar sus credenciales.',
);
