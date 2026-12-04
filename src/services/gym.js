// Gym attendance API calls (backend: /api/gym). See backend/README.md.

import { api } from './api.js';

/** Start a gym session now. 400 if already checked in. */
export const checkIn = () => api.post('/api/gym/check-in');

/** End the open gym session. 400 if not checked in. */
export const checkOut = () => api.post('/api/gym/check-out');

/** The open session ({ id, check_in, check_out: null, ... }) or null. */
export const currentSession = () => api.get('/api/gym/current');

/** Past sessions, newest first. */
export const gymHistory = (limit = 30) => api.get(`/api/gym/history?limit=${encodeURIComponent(limit)}`);

/** This week (Monday to now, in this browser's time zone): { week_start, sessions, total_minutes }.
 *  Older backends ignore tz_offset and count the week in UTC. */
export const weeklyGymStats = () => api.get(`/api/gym/weekly?tz_offset=${new Date().getTimezoneOffset()}`);
