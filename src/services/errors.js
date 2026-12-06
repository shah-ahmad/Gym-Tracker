// One place that turns any error from the API layer into a message for the user.
// Pages show describeError(error) instead of writing their own error text.

import { ApiError } from './api.js';
import { API_BASE_URL } from './config.js';

/** Plain-language message for an error thrown by api.js (or anything else). */
export function describeError(error) {
  if (error instanceof ApiError) {
    if (error.kind === 'network') return `Could not reach the server at ${API_BASE_URL}. Check that the backend is running and try again.`;
    if (error.kind === 'timeout') return 'The server took too long to answer. Please try again.';
    if (error.status === 401) return 'Your session has ended. Please log in again.';
    if (error.status === 403) return 'You do not have access to this.';
    if (error.status === 404) return 'This item no longer exists.';
    if (error.status === 422) {
      const list = validationMessages(error);
      return list.length ? `Some values were not accepted: ${list.join('; ')}.` : 'Some values were not accepted.';
    }
    if (error.status >= 500) return 'The server had a problem. Please try again in a moment.';
    return error.message || `Request failed (${error.status}).`;
  }
  // fetch() itself failed outside api.js, or a programming error.
  if (error instanceof TypeError) return `Could not reach the server at ${API_BASE_URL}. Check that the backend is running and try again.`;
  return error?.message || 'Something went wrong. Please try again.';
}

/** FastAPI 422 details as short "field: message" strings. */
export function validationMessages(error) {
  const detail = error?.data?.detail;
  if (!Array.isArray(detail)) return typeof detail === 'string' ? [detail] : [];
  return detail.map((d) => {
    const field = Array.isArray(d?.loc) ? d.loc.filter((p) => p !== 'body').join('.') : '';
    return field ? `${field}: ${d.msg}` : String(d?.msg ?? 'invalid value');
  });
}

/** True when the request failed because the item does not exist (or is not the user's). */
export const isNotFound = (error) => error instanceof ApiError && (error.status === 404 || error.status === 422);
