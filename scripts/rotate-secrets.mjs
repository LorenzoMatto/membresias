import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve(process.cwd(), '.env');

if (!existsSync(envPath)) {
  throw new Error('No se encontró .env. Copia .env.example antes de rotar secretos.');
}

const secretNames = ['JWT_SECRET', 'REFRESH_TOKEN_SECRET', 'COOKIE_SECRET', 'QR_TOKEN_SECRET'];
const secrets = new Map(secretNames.map((name) => [name, randomBytes(48).toString('base64url')]));

let content = readFileSync(envPath, 'utf8');
for (const [name, value] of secrets) {
  const matcher = new RegExp(`^${name}=.*$`, 'm');
  content = matcher.test(content)
    ? content.replace(matcher, `${name}=${value}`)
    : `${content.trimEnd()}\n${name}=${value}\n`;
}

writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
console.log(
  'Se rotaron JWT_SECRET, REFRESH_TOKEN_SECRET, COOKIE_SECRET y QR_TOKEN_SECRET en .env.',
);
