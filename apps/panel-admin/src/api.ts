import type { LoginResponse } from '@loyalty/shared';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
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

  const data = (await res.json().catch(() => ({}))) as {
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
    if (data.usuario.rol !== 'superadmin') {
      accessToken = null;
      return null;
    }
    accessToken = data.accessToken;
    return data;
  } catch {
    accessToken = null;
    return null;
  }
}

export async function loginAdmin(username: string, password: string): Promise<LoginResponse> {
  const data = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password, scope: 'superadmin' }),
  });
  accessToken = data.accessToken;
  return data;
}

export async function logoutAdmin(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST', body: '{}' });
  } finally {
    accessToken = null;
  }
}
