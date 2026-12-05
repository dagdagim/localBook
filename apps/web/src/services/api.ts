import type { ApiResponse, PaginationMeta } from '@localbook/shared';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

let accessTokenMemory: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

async function attemptTokenRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!res.ok) {
          setAccessToken(null);
          return null;
        }
        const json = (await res.json()) as ApiResponse<{ accessToken: string }>;
        if (json.success) {
          setAccessToken(json.data.accessToken);
          return json.data.accessToken;
        }
        return null;
      } catch {
        setAccessToken(null);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  skipAuthRefresh?: boolean;
  isFormData?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta?: PaginationMeta }> {
  const execute = async (tokenOverride?: string | null) => {
    const headers: Record<string, string> = {};
    if (!options.isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    const token = tokenOverride !== undefined ? tokenOverride : accessTokenMemory;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body: options.body
        ? options.isFormData
          ? (options.body as FormData)
          : JSON.stringify(options.body)
        : undefined,
    });
  };

  let res = await execute();

  if (res.status === 401 && !options.skipAuthRefresh) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      res = await execute(newToken);
    }
  }

  const json = (await res.json().catch(() => ({
    success: false,
    error: { code: 'INVALID_RESPONSE', message: 'Unexpected server response' },
  }))) as ApiResponse<T>;

  if (!res.ok || !json.success) {
    const errPayload = !json.success
      ? json.error
      : { code: 'REQUEST_FAILED', message: `HTTP ${res.status}` };
    throw new ApiClientError(res.status, errPayload.code, errPayload.message, errPayload.details);
  }

  return { data: json.data, meta: json.meta };
}
