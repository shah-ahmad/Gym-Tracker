// Authentication calls to the backend (see backend/README.md, /api/auth).

import { api, ApiError, getToken, setToken } from './api.js';
import { API_BASE_URL } from './config.js';

// Token storage: the backend returns a JWT from /api/auth/login. We keep it in
// localStorage (via api.js getToken/setToken) and send it as
// "Authorization: Bearer <token>" on every request.

// Field names the backend uses -> names used by the forms.
const FIELDS = ['email', 'password', 'first_name', 'last_name'];

/**
 * Turn any error from an auth request into something a form can show:
 *   { message: string, fields: { [fieldName]: string } }
 */
export function describeAuthError(error) {
  if (error instanceof ApiError) {
    const fields = {};
    const detail = error.data?.detail;
    // FastAPI validation errors (422): [{ loc: ['body', 'email'], msg: '...' }, ...]
    if (Array.isArray(detail)) {
      for (const item of detail) {
        const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : null;
        if (FIELDS.includes(field) && !fields[field]) fields[field] = cleanMessage(item.msg);
      }
      return { message: 'Please fix the highlighted fields.', fields };
    }
    if (error.status === 400 && /already registered/i.test(error.message)) {
      return { message: 'An account with this email already exists. Try logging in instead.', fields: { email: 'This email is already registered.' } };
    }
    if (error.status === 401) {
      return { message: 'Incorrect email or password.', fields };
    }
    if (error.status >= 500) {
      return { message: 'The server had a problem. Please try again in a moment.', fields };
    }
    return { message: error.message || `Request failed (${error.status}).`, fields };
  }
  // fetch() throws TypeError when the backend cannot be reached at all.
  return { message: `Could not reach the server at ${API_BASE_URL}. Check that the backend is running.`, fields: {} };
}

// Pydantic messages look like "value is not a valid email address: An email address must have an @-sign."
function cleanMessage(msg) {
  const text = String(msg || 'Invalid value.');
  const short = text.replace(/^value is not a valid email address:\s*/i, '');
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** Create an account. Resolves to the new user's public profile. */
export function register({ email, password, firstName, lastName }) {
  return api.post('/api/auth/register', {
    email,
    password,
    first_name: firstName,
    last_name: lastName,
  }, { auth: false });
}

/** Log in and store the returned access token. Resolves to the token. */
export async function login({ email, password }) {
  const data = await api.post('/api/auth/login', { email, password }, { auth: false });
  if (!data?.access_token) throw new Error('The server did not return a login token.');
  setToken(data.access_token);
  return data.access_token;
}

/** Forget the stored token. */
export function logout() {
  setToken(null);
}

/** Seconds since epoch when the token expires, or null if it cannot be read. */
function tokenExpiry(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * True when a token is stored and has not expired yet. This is only a local
 * check; the backend still verifies the token on every request.
 */
export function isAuthenticated() {
  const token = getToken();
  if (!token) return false;
  const exp = tokenExpiry(token);
  if (exp !== null && exp * 1000 <= Date.now()) {
    logout();
    return false;
  }
  return true;
}

/** Profile of the logged-in user (GET /api/users/me). */
export function fetchCurrentUser() {
  return api.get('/api/users/me');
}

/**
 * Only follow ?next= values that point at one of our own pages, so a crafted
 * link cannot send users to another site after login.
 */
export function safeNextPage(value, fallback = 'index.html') {
  return typeof value === 'string' && /^[a-z0-9-]+\.html$/.test(value) ? value : fallback;
}
