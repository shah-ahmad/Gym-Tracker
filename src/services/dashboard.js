// Data for the dashboard cards.
//
// Each loader returns { data, placeholder }:
//   placeholder: false -> data came from the backend
//   placeholder: true  -> sample data from placeholders.js (endpoint not built yet)
//
// When the backend adds an endpoint, set its flag in ENDPOINTS_READY to true and
// fill in the API call in the matching loader below.

import { ApiError } from './api.js';
import { listWorkouts, workoutHistory } from './workouts.js';
import { weeklyGymStats } from './gym.js';
import { PLACEHOLDERS } from './placeholders.js';
import { waterToday, getWaterGoal } from './water.js';
import { weightHistory, HISTORY_MAX_DAYS } from './weight.js';
import { fetchGoals } from './goals.js';

export const ENDPOINTS_READY = {
  workouts: true, // GET /api/workouts, GET /api/workouts/history
  gym: true, //      GET /api/gym/weekly
  water: true, //    GET /api/water/today (goal is stored in the browser)
  weight: true, //   GET /api/weight/history
};

const real = (data) => ({ data, placeholder: false });
const sample = (data) => ({ data, placeholder: true });

/**
 * Today's workout: a planned workout dated today if there is one, otherwise
 * one already completed today, otherwise null.
 */
export async function loadTodaysWorkout(today) {
  const workouts = await listWorkouts({ limit: 100 });
  const todays = workouts.filter((w) => w.date === today);
  return real(todays.find((w) => w.status === 'planned') || todays[0] || null);
}

/** Gym sessions this week: { week_start, sessions, total_minutes }. */
export async function loadWeeklyGym() {
  return real(await weeklyGymStats());
}

/** Today's water intake: { amountMl, goalMl }. Falls back to sample data if the backend has no water endpoints. */
export async function loadWater() {
  if (!ENDPOINTS_READY.water) return sample(PLACEHOLDERS.water);
  try {
    const [res, goals] = await Promise.all([waterToday(), fetchGoals().catch(() => null)]);
    return real({ amountMl: res.total_ml, goalMl: goals?.daily_water_ml ?? getWaterGoal() });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return sample(PLACEHOLDERS.water);
    throw error;
  }
}

/** Latest body weight: { valueKg, date, changeKg }, or null. Falls back to sample data if the backend has no weight endpoints. */
export async function loadWeight() {
  if (!ENDPOINTS_READY.weight) return sample(PLACEHOLDERS.weight);
  try {
    const [latest, previous] = await weightHistory(HISTORY_MAX_DAYS);
    return real(latest ? { valueKg: latest.weight_kg, date: latest.date, changeKg: previous ? latest.weight_kg - previous.weight_kg : null } : null);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return sample(PLACEHOLDERS.weight);
    throw error;
  }
}

/** Most recent completed workouts (WorkoutSummary list). */
export async function loadRecentWorkouts(limit = 5) {
  return real(await workoutHistory(limit));
}
