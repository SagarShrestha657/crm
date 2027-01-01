import { API_V1 } from '../config/env';
import type { ApiErrorPayload } from '../types/api.types';
import { ApiRequestError } from './errors';

const authChannel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('opscrm_auth_sync') : null;

let inflightRefresh: Promise<boolean> | null = null;
let inflightRefreshJson: Promise<{ user: unknown; permissions: unknown } | null> | null = null;
let onForceLogout: (() => void) | null = null;

export function registerForceLogoutHandler(handler: () => void): void {
  onForceLogout = handler;
}

export function broadcastLogout(): void {
  authChannel?.postMessage({ type: 'logout' });
}

export function subscribeAuthBroadcast(handlers: { onLogout: () => void }): () => void {
  if (!authChannel) return () => { };
  const listener = (event: MessageEvent<{ type?: string }>) => {
    if (event.data?.type === 'logout') {
      handlers.onLogout();
    }
  };
  authChannel.addEventListener('message', listener);
  return () => authChannel.removeEventListener('message', listener);
}

/**
 * Single-flight refresh lock shared by BOTH 401 auto-retry and app-boot hydration.
 * Prevents React StrictMode double-mounts or concurrent API calls from sending the
 * same rotated refresh token twice and triggering false reuse detection.
 */
export async function performSingleFlightRefresh<T>(): Promise<T> {
  if (!inflightRefreshJson) {
    inflightRefreshJson = fetch(`${API_V1}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'fetch',
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { user: unknown; permissions: unknown };
      })
      .catch(() => null)
      .finally(() => {
        inflightRefreshJson = null;
      });
  }
  const data = await inflightRefreshJson;
  if (!data) {
    throw new ApiRequestError(401, 'SESSION_EXPIRED', 'Session expired. Please sign in again.');
  }
  return data as T;
}

async function attemptSilentRefresh(): Promise<boolean> {
  if (!inflightRefresh) {
    inflightRefresh = performSingleFlightRefresh()
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  stepUpPassword?: string;
  skipRefresh?: boolean;
  responseType?: 'json' | 'blob';
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, stepUpPassword, skipRefresh = false, responseType = 'json' } = options;

  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (stepUpPassword) {
    headers['X-Step-Up-Password'] = stepUpPassword;
  }

  const execute = () =>
    fetch(`${API_V1}${path}`, {
      method,
      credentials: 'include',
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  let response = await execute();

  if (response.status === 401 && !skipRefresh) {
    let errorCode = '';
    try {
      const clone = (await response.clone().json()) as ApiErrorPayload;
      errorCode = clone.error?.code ?? '';
    } catch {
      errorCode = '';
    }

    if (errorCode === 'TOKEN_EXPIRED' || errorCode === 'AUTH_MISSING') {
      const refreshed = await attemptSilentRefresh();
      if (refreshed) {
        response = await execute();
      } else {
        onForceLogout?.();
        throw new ApiRequestError(401, 'SESSION_EXPIRED', 'Your session expired. Please sign in again.');
      }
    } else if (
      errorCode === 'SESSION_REVOKED' ||
      errorCode === 'SESSION_ANOMALY' ||
      errorCode === 'SESSION_INVALIDATED' ||
      errorCode === 'TOKEN_REUSE_DETECTED'
    ) {
      onForceLogout?.();
    }
  }

  if (!response.ok) {
    let payload: ApiErrorPayload = {};
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      payload = {};
    }
    throw new ApiRequestError(
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? `Request failed (${response.status})`,
      payload.error?.details
    );
  }

  if (responseType === 'blob') {
    return (await response.blob()) as T;
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
