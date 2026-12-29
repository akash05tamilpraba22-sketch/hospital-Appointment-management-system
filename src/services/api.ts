import axios, { type AxiosInstance } from 'axios';

const LOCAL_DEV_API_ORIGIN = 'http://127.0.0.1:8000';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizeApiBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  const candidate = trimmed || `${LOCAL_DEV_API_ORIGIN}/api/v1`;
  return /\/api\/v1$/i.test(candidate) ? candidate : `${candidate}/api/v1`;
}

function deriveBackendOrigin(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
}

function deriveWsBaseUrl(backendOrigin: string, rawWs?: string): string {
  const trimmed = (rawWs || '').trim().replace(/\/+$/, '');
  if (trimmed) return trimmed;
  return `${backendOrigin.replace(/^http/i, 'ws')}/ws`;
}

function isLoopbackUrl(urlString: string): boolean {
  try {
    return LOOPBACK_HOSTS.has(new URL(urlString).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isHostedPreviewTargetingLoopback(): boolean {
  if (typeof window === 'undefined') return false;
  const pageIsLoopback = LOOPBACK_HOSTS.has(window.location.hostname.toLowerCase());
  return !pageIsLoopback && isLoopbackUrl(API_BASE_URL);
}

export const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
);

export const BACKEND_ORIGIN = deriveBackendOrigin(API_BASE_URL);

export const BACKEND_HEALTH_URL = `${BACKEND_ORIGIN}/health`;

export const WS_BASE_URL = deriveWsBaseUrl(
  BACKEND_ORIGIN,
  import.meta.env.VITE_WS_BASE_URL as string | undefined,
);

export const API_DISPLAY_HOST = (() => {
  try {
    return new URL(BACKEND_ORIGIN).host;
  } catch {
    return BACKEND_ORIGIN;
  }
})();

// Security rule: sensitive authentication tokens are held strictly in JS memory,
// never in localStorage or sessionStorage.
let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;

export function setAuthTokens(access: string | null, refresh: string | null) {
  inMemoryAccessToken = access;
  inMemoryRefreshToken = refresh;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function getRefreshToken(): string | null {
  return inMemoryRefreshToken;
}

export function clearAuthTokens() {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
}

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

export interface BackendHealthStatus {
  reachable: boolean;
  databaseConnected: boolean;
  databaseError?: string;
  error?: string;
  emailConfigured: boolean;
}

function getOfflineMessage(): string {
  if (isHostedPreviewTargetingLoopback()) {
    return (
      `This hosted preview (${window.location.origin}) cannot reach a local backend at ${API_BASE_URL}. ` +
      'Run both the frontend and FastAPI locally in VS Code, or expose FastAPI over a reachable HTTPS URL and set VITE_API_BASE_URL.'
    );
  }
  return (
    `Unable to reach the FastAPI backend at ${API_BASE_URL}. ` +
    `Confirm Uvicorn is running and CORS allows ${window.location.origin}.`
  );
}

export function extractApiError(err: unknown, fallback: string): {
  isNetworkError: boolean;
  message: string;
} {
  const axiosErr = err as {
    code?: string;
    message?: string;
    response?: {
      status?: number;
      data?: {
        detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
        database_error?: string;
      };
    };
  };

  if (!axiosErr.response) {
    return {
      isNetworkError: true,
      message: getOfflineMessage(),
    };
  }

  const { status, data } = axiosErr.response;
  const detail = data?.detail;

  if (Array.isArray(detail)) {
    const formatted = detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : '';
        return field ? `${field}: ${item.msg || 'Invalid value'}` : item.msg || 'Invalid value';
      })
      .join('; ');
    return { isNetworkError: false, message: formatted || fallback };
  }

  const detailText = typeof detail === 'string' && detail.trim() ? detail.trim() : '';

  if (status === 401) {
    if (detailText && /token|expired|revoked/i.test(detailText)) {
      return { isNetworkError: false, message: detailText };
    }
    if (detailText && /mfa|authenticator/i.test(detailText)) {
      return { isNetworkError: false, message: detailText };
    }
    return {
      isNetworkError: false,
      message: detailText || 'Incorrect email or password.',
    };
  }
  if (status === 403) {
    return {
      isNetworkError: false,
      message: detailText || 'You do not have permission to access this role portal.',
    };
  }
  if (status === 423) {
    return {
      isNetworkError: false,
      message:
        detailText ||
        'Account temporarily locked due to repeated failed login attempts. Try again later.',
    };
  }
  if (status === 503) {
    return {
      isNetworkError: false,
      message:
        detailText ||
        data?.database_error ||
        'PostgreSQL database is unavailable. Verify PostgreSQL is running and backend/.env is configured.',
    };
  }
  if (status === 409) {
    return {
      isNetworkError: false,
      message: detailText || 'An account with this email already exists.',
    };
  }
  if (status && status >= 500) {
    return {
      isNetworkError: false,
      message: detailText || 'Server error occurred while processing the request.',
    };
  }

  return { isNetworkError: false, message: detailText || fallback };
}

export async function checkBackendHealth(): Promise<BackendHealthStatus> {
  if (isHostedPreviewTargetingLoopback()) {
    return {
      reachable: false,
      databaseConnected: false,
      error: getOfflineMessage(),
      emailConfigured: false,
    };
  }

  try {
    const res = await axios.get(BACKEND_HEALTH_URL, {
      timeout: 4000,
      params: { _: Date.now() },
      validateStatus: (status) => status === 200 || status === 503,
    });
    const data = res.data as {
      status?: string;
      service?: string;
      database?: string;
      database_error?: string;
      email_configured?: boolean;
    } | null;

    const isMediCareHealth =
      Boolean(data) &&
      (data?.service === 'MediCare Secure API' || typeof data?.database === 'string');

    if (!isMediCareHealth) {
      return {
        reachable: false,
        databaseConnected: false,
        error: `A different service responded at ${BACKEND_HEALTH_URL} instead of the MediCare Secure FastAPI API.`,
        emailConfigured: false,
      };
    }

    const dbConnected =
      res.status === 200 && data?.status === 'ok' && data?.database === 'connected';
    const dbError = dbConnected
      ? undefined
      : data?.database_error ||
        'PostgreSQL database is unavailable. Verify PostgreSQL is running and backend/.env is configured.';

    return {
      reachable: true,
      databaseConnected: dbConnected,
      databaseError: dbError,
      error: dbError,
      emailConfigured: Boolean(data?.email_configured),
    };
  } catch {
    return {
      reachable: false,
      databaseConnected: false,
      error: getOfflineMessage(),
      emailConfigured: false,
    };
  }
}
