/** Duración del QR Personal en segundos (5 minutos) */
export const QR_PERSONAL_TTL_SECONDS = 300;

/** Duración máxima del access token JWT en segundos (15 minutos) */
export const ACCESS_TOKEN_TTL_SECONDS = 900;

/** Duración del refresh token en días */
export const REFRESH_TOKEN_TTL_DAYS = 7;

/** Intentos fallidos de login antes del bloqueo */
export const MAX_LOGIN_ATTEMPTS = 3;

/** Duración del bloqueo de cuenta en segundos (5 minutos) */
export const ACCOUNT_LOCK_TTL_SECONDS = 300;

/** Rango válido de sellos por programa de fidelización */
export const SELLOS_MIN = 1;
export const SELLOS_MAX = 30;

/** Validación de número de teléfono */
export const TELEFONO_MIN_DIGITOS = 7;
export const TELEFONO_MAX_DIGITOS = 15;

/** Duración máxima de prueba gratuita en días */
export const PRUEBA_GRATUITA_MAX_DIAS = 90;

/** Opciones estándar de duración de prueba gratuita en días */
export const PRUEBA_GRATUITA_OPCIONES_DIAS = [7, 15, 30] as const;

/** Métodos de pago aceptados */
export const METODOS_PAGO = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'OTRO'] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

/** Moneda de la plataforma: Guaraní paraguayo (PYG) */
export const MONEDA_CODIGO = 'PYG';
export const MONEDA_SIMBOLO = 'Gs.';

export function formatGuaranies(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : (value ?? 0);
  if (!Number.isFinite(num)) return `${MONEDA_SIMBOLO} 0`;
  return `${MONEDA_SIMBOLO} ${Math.round(num).toLocaleString('es-PY')}`;
}

/**
 * Formatea una fecha (YYYY-MM-DD o ISO) en dd/mm/aaaa sin desfase de zona horaria.
 */
export function formatFecha(value: string | Date | null | undefined): string {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * Formatea fecha y hora en dd/mm/aaaa HH:mm.
 */
export function formatFechaHora(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatFecha(date)} ${hh}:${mm}`;
}
