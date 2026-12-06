// Water API calls (backend: /api/water) and the daily water goal.
//
// The backend stores water entries but has no goal field yet, so the daily goal
// is kept in this browser (one value per logged-in user).

import { api, getToken } from './api.js';

export const AMOUNT_LIMITS = { min: 1, max: 5000 }; //   backend: amount_ml > 0 and <= 5000
export const GOAL_LIMITS = { min: 500, max: 10000 };
export const DEFAULT_GOAL_ML = 2500;
export const QUICK_ADD_ML = [150, 250, 330, 500, 750];

/** Log an amount of water for today: { amount_ml } -> { id, amount_ml, date, created_at }. */
export const addWater = (amountMl) => api.post('/api/water', { amount_ml: amountMl });

/** Today's entries and total: { date, total_ml, entries: [...] }. */
/** Remove one of today's entries (204). 404 if it is gone or the backend is older than this app. */
export const deleteWater = (id) => api.delete(`/api/water/${encodeURIComponent(id)}`);

export const waterToday = () => api.get('/api/water/today');

/** Total per day for the last `days` days, newest first, only days with entries: [{ date, total_ml }]. */
export const waterHistory = (days = 7) => api.get(`/api/water/history?days=${encodeURIComponent(days)}`);

/** Whole number of ml inside [min, max], or null if the value is not valid. */
export function parseMl(value, { min, max }) {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

// --- Daily goal (browser storage) ---

const GOAL_KEY = 'gym-tracker-water-goal';

/** Browser-storage key for the current user: the token's `sub` claim keeps users apart on shared browsers. */
export function userStorageKey(base) {
  try {
    const part = getToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { sub } = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
    return sub ? `${base}:${sub}` : base;
  } catch {
    return base;
  }
}

const goalKey = () => userStorageKey(GOAL_KEY);

export function getWaterGoal() {
  try {
    return parseMl(localStorage.getItem(goalKey()), GOAL_LIMITS) ?? DEFAULT_GOAL_ML;
  } catch {
    return DEFAULT_GOAL_ML;
  }
}

export function setWaterGoal(ml) {
  try { localStorage.setItem(goalKey(), String(ml)); } catch { /* storage blocked: goal only lasts for this page */ }
}
