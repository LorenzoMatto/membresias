import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

/**
 * Genera una contraseña aleatoria segura de al menos 12 caracteres con mayúscula, minúscula y dígito.
 */
export function generateSecurePassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const pick = (chars: string) => chars[randomInt(chars.length)] ?? 'A';

  const chars: string[] = [pick(upper), pick(lower), pick(digits)];
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const current = chars[i];
    const target = chars[j];
    if (current !== undefined && target !== undefined) {
      chars[i] = target;
      chars[j] = current;
    }
  }
  return chars.join('');
}
