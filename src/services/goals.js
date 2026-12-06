// Goals API (backend: /api/goals): weekly workouts, daily water and target weight.
// The last values are also kept in this browser, so pages can show them straight away
// and still work with a backend that does not have /api/goals yet.

import { api, ApiError } from './api.js';
import { getWaterGoal, setWaterGoal, userStorageKey } from './water.js';

const KEY = 'gym-tracker-goals';
const DEFAULTS = { weekly_workouts: 3, target_weight_kg: null };

/** Goals as last seen: { weekly_workouts, daily_water_ml, target_weight_kg }. */
export function cachedGoals() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(userStorageKey(KEY)) || '{}'); } catch { /* ignore */ }
  // Older versions stored { weeklyWorkouts, targetWeight }.
  if ('weeklyWorkouts' in saved) saved = { weekly_workouts: saved.weeklyWorkouts, target_weight_kg: saved.targetWeight ?? null };
  return { ...DEFAULTS, ...saved, daily_water_ml: getWaterGoal() };
}

function remember(goals) {
  try {
    localStorage.setItem(userStorageKey(KEY), JSON.stringify({ weekly_workouts: goals.weekly_workouts, target_weight_kg: goals.target_weight_kg }));
  } catch { /* storage blocked */ }
  setWaterGoal(goals.daily_water_ml);
  return goals;
}

const missing = (error) => error instanceof ApiError && (error.status === 404 || error.status === 405);

/** Goals from the account. With an older backend (no /api/goals) the browser copy is used. */
export async function fetchGoals() {
  try {
    return remember(await api.get('/api/goals'));
  } catch (error) {
    if (missing(error)) return cachedGoals();
    throw error;
  }
}

/**
 * Save some goals: { weekly_workouts?, daily_water_ml?, target_weight_kg? }.
 * Resolves with { goals, savedTo: 'account' | 'browser' }.
 */
export async function saveGoals(changes) {
  try {
    return { goals: remember(await api.put('/api/goals', changes)), savedTo: 'account' };
  } catch (error) {
    if (!missing(error)) throw error;
    return { goals: remember({ ...cachedGoals(), ...changes }), savedTo: 'browser' };
  }
}
