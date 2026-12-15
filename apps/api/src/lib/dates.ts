/**
 * Devuelve la fecha actual en formato YYYY-MM-DD (UTC).
 */
export function todayUtcDateString(baseDate: Date = new Date()): string {
  return baseDate.toISOString().slice(0, 10);
}

/**
 * Suma días calendario a una fecha YYYY-MM-DD o Date y devuelve YYYY-MM-DD (UTC).
 */
export function addDaysUtc(dateInput: Date | string, days: number): string {
  const date =
    typeof dateInput === 'string' ? new Date(`${dateInput}T00:00:00.000Z`) : new Date(dateInput);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Calcula diferencia en días completos entre dos fechas YYYY-MM-DD (end - start).
 */
export function diffDaysUtc(startDateStr: string, endDateStr: string): number {
  const start = Date.parse(`${startDateStr}T00:00:00.000Z`);
  const end = Date.parse(`${endDateStr}T00:00:00.000Z`);
  return Math.round((end - start) / 86_400_000);
}

/**
 * Normaliza un texto para generar un slug URL-safe único.
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
