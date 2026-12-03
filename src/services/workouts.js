// Workout API calls (backend: /api/workouts, /api/exercises). See backend/README.md.

import { api } from './api.js';

/** Workouts of the logged-in user, newest first. status: 'planned' | 'completed' | undefined (all). */
export function listWorkouts({ status, limit = 20, offset = 0 } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (status) query.set('status', status);
  return api.get(`/api/workouts?${query}`);
}

/** One workout with its exercises. */
export const getWorkout = (id) => api.get(`/api/workouts/${encodeURIComponent(id)}`);

/** { name, date?, duration?, exercises?: [{ exercise_id, sets, reps, weight }] } */
export const createWorkout = (data) => api.post('/api/workouts', data);

/** Only the fields sent are changed: { name?, date?, duration?, status? } */
export const updateWorkout = (id, data) => api.put(`/api/workouts/${encodeURIComponent(id)}`, data);

export const deleteWorkout = (id) => api.delete(`/api/workouts/${encodeURIComponent(id)}`);

/** Mark a planned workout as completed, optionally with its duration in minutes. */
export const completeWorkout = (id, duration) =>
  api.post(`/api/workouts/${encodeURIComponent(id)}/complete`, duration === undefined || duration === null ? {} : { duration });

/** Completed workouts (summaries with exercise_count and total_volume), most recent first. */
export const workoutHistory = (limit = 20, offset = 0) => api.get(`/api/workouts/history?limit=${limit}&offset=${offset}`);

// Exercises inside a workout
export const addWorkoutExercise = (workoutId, item) => api.post(`/api/workouts/${encodeURIComponent(workoutId)}/exercises`, item);
export const updateWorkoutExercise = (workoutId, itemId, changes) => api.put(`/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(itemId)}`, changes);
export const removeWorkoutExercise = (workoutId, itemId) => api.delete(`/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(itemId)}`);

/** Exercise library (id, name, muscle_group). */
export const listExercises = () => api.get('/api/exercises');

/** Add an exercise to the shared library: { name, muscle_group }. 400 if the name exists. */
export const createExercise = (data) => api.post('/api/exercises', data);
