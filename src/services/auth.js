// Authentication calls to the backend (see backend/README.md, /api/auth).

import { api, ApiError } from './api.js';
import { API_BASE_URL } from './config.js';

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
