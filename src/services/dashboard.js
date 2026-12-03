// Data for the dashboard cards.
//
// Each loader returns { data, placeholder }:
//   placeholder: false -> data came from the backend
//   placeholder: true  -> sample data from placeholders.js (endpoint not built yet)
//
// When the backend adds an endpoint, set its flag in ENDPOINTS_READY to true and
// fill in the API call in the matching loader below.

import { api, ApiError } from './api.js';
import { PLACEHOLDERS } from './placeholders.js';
import { waterToday, getWaterGoal } from './water.js';

export const ENDPOINTS_READY = {
  workouts: true, // GET /api/workouts, GET /api/workouts/history
  gym: true, //      GET /api/gym/weekly
  water: true, //    GET /api/water/today (goal is stored in the browser)
  weight: false, //  no body-weight endpoint in the backend yet
};

const real = (data) => ({ data, placeholder: false });
const sample = (data) => ({ data, placeholder: true });

/**
 * Today's workout: a planned workout dated today if there is one, otherwise
 * one already completed today, otherwise null.
 */
export async function loadTodaysWorkout(today) {
  const workouts = await api.get('/api/workouts?limit=100');
  const todays = workouts.filter((w) => w.date === today);
  return real(todays.find((w) => w.status === 'planned') || todays[0] || null);
}

/** Gym sessions this week: { week_start, sessions, total_minutes }. */
export async function loadWeeklyGym() {
  return real(await api.get('/api/gym/weekly'));
}

/** Today's water intake: { amountMl, goalMl }. Falls back to sample data if the backend has no water endpoints. */
export async function loadWater() {
  if (!ENDPOINTS_READY.water) return sample(PLACEHOLDERS.water);
  try {
    const res = await waterToday();
    return real({ amountMl: res.total_ml, goalMl: getWaterGoal() });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return sample(PLACEHOLDERS.water);
    throw error;
  }
}

/** Latest body weight: { valueKg, date, changeKg }. */
export async function loadWeight() {
  if (!ENDPOINTS_READY.weight) return sample(PLACEHOLDERS.weight);
  // Replace with the real endpoint once it exists, e.g.:
  // const [latest, previous] = await api.get('/api/weights?limit=2');
  // return real(latest ? { valueKg: latest.value, date: latest.date, changeKg: previous ? latest.value - previous.value : null } : null);
  throw new Error('Weight endpoint is not connected yet.');
}

/** Most recent completed workouts (WorkoutSummary list). */
export async function loadRecentWorkouts(limit = 5) {
  return real(await api.get(`/api/workouts/history?limit=${limit}`));
}
