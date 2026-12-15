import type { LoginResponse } from '@loyalty/shared';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

/** Convierte rutas de archivos devueltas por la API en URLs utilizables en Vercel. */
export function apiAssetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE.replace(/\/$/, '')}${path}`;
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string | undefined;
  public readonly retryAfterSeconds: number | undefined;

  constructor(
    status: number,
    message: string,
    extra?: { code?: string; retryAfterSeconds?: number },
  ) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
  }
}

async function rawRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await rawRequest(path, init);

  if (res.status === 401 && path !== '/auth/login' && path !== '/auth/refresh') {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      res = await rawRequest(path, init);
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiError(res.status, 'Error en el servidor');
    }
    return undefined as T;
  }

  const data = (await res.json()) as {
    error?: string;
    code?: string;
    fields?: Record<string, string>;
  } & T;

  if (!res.ok) {
    const retrySec = data.fields?.retryAfterSeconds
      ? Number(data.fields.retryAfterSeconds)
      : undefined;
    const fieldDetails = data.fields
      ? Object.entries(data.fields)
          .filter(([k]) => k !== 'retryAfterSeconds')
          .map(([, v]) => v)
      : [];
    const message =
      fieldDetails.length > 0
        ? `${data.error ?? 'Error'} (${fieldDetails.join(' · ')})`
        : (data.error ?? 'Error inesperado');
    throw new ApiError(res.status, message, {
      ...(data.code ? { code: data.code } : {}),
      ...(retrySec !== undefined ? { retryAfterSeconds: retrySec } : {}),
    });
  }

  return data;
}

export async function tryRefreshSession(): Promise<LoginResponse | null> {
  try {
    const res = await rawRequest('/auth/refresh', { method: 'POST', body: '{}' });
    if (!res.ok) {
      accessToken = null;
      return null;
    }
    const data = (await res.json()) as LoginResponse;
    accessToken = data.accessToken;
    return data;
  } catch {
    accessToken = null;
    return null;
  }
}

export async function loginComercio(username: string, password: string): Promise<LoginResponse> {
  const data = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, scope: 'comercio' }),
  });
  accessToken = data.accessToken;
  return data;
}

export async function logoutComercio(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST', body: '{}' });
  } finally {
    accessToken = null;
  }
}

export async function downloadProtectedFile(path: string, filename: string): Promise<void> {
  const res = await rawRequest(path, { method: 'GET' });
  if (!res.ok) {
    throw new Error('No se pudo descargar el archivo');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
