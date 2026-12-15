import type {
  ComercioPublico,
  IdentificarClienteResponse,
  TarjetaConHistorial,
} from '@loyalty/shared';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

/** Convierte rutas de archivos devueltas por la API en URLs utilizables en Vercel. */
export function apiAssetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE.replace(/\/$/, '')}${path}`;
}

export interface ComercioPublicoResponse {
  disponible: boolean;
  mensaje: string | null;
  comercio: ComercioPublico;
}

export interface QrPersonalData {
  qrToken: string;
  qrDataUrl: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface TarjetaPublicaResponse {
  tarjeta: TarjetaConHistorial & { estadoComercio?: string };
  qrPersonal: QrPersonalData | null;
}

export interface CuentaSesion {
  cuenta: { id: string; nombre: string; telefono: string };
  accessToken: string;
  tarjetas: Array<{
    comercio: string;
    tarjetaToken: string;
    sellos: number;
    necesarios: number;
    estado: string;
  }>;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? 'Error al comunicarse con el servidor');
  }
  return data;
}

export async function obtenerComercioPublico(slug: string): Promise<ComercioPublicoResponse> {
  return fetchJson<ComercioPublicoResponse>(`/public/comercio/${encodeURIComponent(slug)}`);
}

export async function identificarCliente(input: {
  slug: string;
  telefono: string;
  nombre?: string;
  pin: string;
  modo: 'login' | 'registro';
}): Promise<IdentificarClienteResponse> {
  return fetchJson<IdentificarClienteResponse>('/public/cliente/identificar', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function registrarCuenta(input: {
  nombre: string;
  telefono: string;
  pin: string;
}): Promise<CuentaSesion> {
  return fetchJson<CuentaSesion>('/public/cuenta/registro', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function iniciarSesionCuenta(input: {
  telefono: string;
  pin: string;
}): Promise<CuentaSesion> {
  return fetchJson<CuentaSesion>('/public/cuenta/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function misTarjetas(accessToken: string): Promise<Pick<CuentaSesion, 'tarjetas'>> {
  return fetchJson<Pick<CuentaSesion, 'tarjetas'>>('/public/cuenta/mis-tarjetas', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export async function vincularCuenta(
  accessToken: string,
  slug: string,
): Promise<{ estado: string; comercio: string }> {
  return fetchJson('/public/cuenta/vincular', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ slug }),
  });
}

export async function activarCuenta(
  accessToken: string,
  slug: string,
): Promise<{ estado: string; comercio: string; tarjetaToken: string }> {
  return fetchJson('/public/cuenta/activar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ slug }),
  });
}

export async function obtenerTarjetaPorToken(token: string): Promise<TarjetaPublicaResponse> {
  return fetchJson<TarjetaPublicaResponse>(`/public/tarjeta/${encodeURIComponent(token)}`);
}

export async function regenerarQrPersonal(token: string): Promise<QrPersonalData> {
  return fetchJson<QrPersonalData>(`/public/tarjeta/${encodeURIComponent(token)}/qr-personal`);
}

export async function rasparPremioCasilla(
  token: string,
  selloNumero: number,
): Promise<{ ok: boolean; selloNumero: number; premio: string; premiosRaspados: number[] }> {
  return fetchJson<{ ok: boolean; selloNumero: number; premio: string; premiosRaspados: number[] }>(
    `/public/tarjeta/${encodeURIComponent(token)}/raspar`,
    {
      method: 'POST',
      body: JSON.stringify({ selloNumero }),
    },
  );
}
