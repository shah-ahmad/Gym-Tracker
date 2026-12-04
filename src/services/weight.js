// Body-weight API calls (backend: /api/weight).
// The backend keeps one entry per day: logging a day again replaces its value.

import { api } from './api.js';

export const WEIGHT_LIMITS = { min: 0.1, max: 500 }; // backend: weight_kg > 0 and <= 500
export const HISTORY_MAX_DAYS = 365; //                   backend: days <= 365

/** Log weight in kg for a day (YYYY-MM-DD, default today): -> { id, weight_kg, date }. */
export function logWeight(weightKg, date) {
  return api.post('/api/weight', date ? { weight_kg: weightKg, date } : { weight_kg: weightKg });
}

/** Entries of the last `days` days, newest first: [{ id, weight_kg, date }]. */
/** Remove a weight entry (204). 404 if it is gone or the backend is older than this app. */
export const deleteWeight = (id) => api.delete(`/api/weight/${encodeURIComponent(id)}`);

export const weightHistory = (days = 30) => api.get(`/api/weight/history?days=${encodeURIComponent(days)}`);

/** Kilograms from user input (comma or dot, at most 1 decimal), or null if invalid. */
export function parseKg(value) {
  const text = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d)?$/.test(text)) return null;
  const n = Number(text);
  return n >= WEIGHT_LIMITS.min && n <= WEIGHT_LIMITS.max ? n : null;
}
