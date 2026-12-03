// Small client for the FastAPI backend (see backend/README.md).
// Pages call the service functions (workouts.js, water.js, ...) which use these
// helpers instead of calling fetch() directly.
// The backend address comes from config.js (VITE_API_URL).

import { API_BASE_URL } from './config.js';

export { API_BASE_URL };
export const TOKEN_KEY = 'gym-tracker-token';

/** Requests that take longer than this fail with a "timeout" ApiError. */
export const REQUEST_TIMEOUT_MS = 15000;

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage blocked: token only lives for this page */ }
}

/**
 * Every failed request rejects with an ApiError.
 *   status: HTTP status, or 0 when no response arrived
 *   kind:   'http' | 'network' (backend unreachable) | 'timeout'
 *   data:   parsed JSON body of the error response, if any
 */
export class ApiError extends Error {
  constructor(status, message, data = null, kind = 'http') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.kind = kind;
  }
}

// Called when an authenticated request gets 401 (token expired or revoked).
// guard.js registers a handler that logs out and redirects to Login.
let unauthorizedHandler = null;
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

export async function request(path, { method = 'GET', body, auth = true, timeout = REQUEST_TIMEOUT_MS } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError(0, 'The server took too long to answer.', null, 'timeout');
    throw new ApiError(0, `Could not reach the server at ${API_BASE_URL}.`, null, 'network');
  } finally {
    clearTimeout(timer);
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : res.statusText;
    const error = new ApiError(res.status, detail || `Request failed (${res.status})`, data);
    if (res.status === 401 && token && unauthorizedHandler) unauthorizedHandler(error);
    throw error;
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};
