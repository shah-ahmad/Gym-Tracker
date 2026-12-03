// Training numbers calculated from the user's completed workouts (GET /api/workouts?status=completed).
// Pure functions, so Statistics, Goals and the workout form show the same figures.

import { listWorkouts } from './workouts.js';

const kgText = (n) => `${Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 })} kg`;

/** "4 × 8 @ 100 kg", "3 × 10 (bodyweight)" or, for individual sets, "100 kg × 8, 100 kg × 7, 80 kg × 10". */
export function describeSets(e) {
  if (e.set_details?.length) return e.set_details.map((d) => (d.weight ? `${kgText(d.weight)} × ${d.reps}` : `${d.reps} reps`)).join(', ');
  return `${e.sets} × ${e.reps}${e.weight ? ` @ ${kgText(e.weight)}` : ' (bodyweight)'}`;
}

/** Completed workouts with their exercises, newest first (backend maximum: 200). */
export const completedWorkouts = (limit = 200) => listWorkouts({ status: 'completed', limit });

const toDate = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`);
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Start (YYYY-MM-DD) of the week containing `iso`. weekStart: 1 = Monday, 0 = Sunday. */
export function weekStartIso(iso, weekStart = 1) {
  const d = toDate(iso);
  d.setDate(d.getDate() - ((d.getDay() - weekStart + 7) % 7));
  return toIso(d);
}

export function addDaysIso(iso, days) {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

/** The sets of one workout exercise as [{ reps, weight }], from set_details or sets × reps × weight. */
export const setsOf = (e) => (e.set_details?.length ? e.set_details : Array.from({ length: e.sets }, () => ({ reps: e.reps, weight: e.weight })));

/** Total kg for one workout exercise (the backend sends it as `volume`). Bodyweight adds nothing. */
export const entryVolume = (e) => e.volume ?? setsOf(e).reduce((n, s) => n + s.reps * s.weight, 0);

/** Sets × reps × weight for one workout. */
export const workoutVolume = (w) => (w.exercises || []).reduce((n, e) => n + entryVolume(e), 0);

/** Estimated one-rep max (Epley). Only meaningful for loaded sets of up to 12 reps. */
export const estimatedOneRepMax = (weight, reps) => (weight > 0 && reps > 0 && reps <= 12 ? weight * (1 + reps / 30) : null);

/** Totals for the last `weeks` weeks, oldest first: [{ start, count, volume, minutes }]. */
export function weeklyTotals(workouts, { weeks = 8, weekStart = 1, today }) {
  const current = weekStartIso(today, weekStart);
  const buckets = Array.from({ length: weeks }, (_, i) => ({ start: addDaysIso(current, (i - weeks + 1) * 7), count: 0, volume: 0, minutes: 0 }));
  const byStart = new Map(buckets.map((b) => [b.start, b]));
  for (const w of workouts) {
    const b = byStart.get(weekStartIso(w.date, weekStart));
    if (!b) continue;
    b.count += 1;
    b.volume += workoutVolume(w);
    b.minutes += w.duration || 0;
  }
  return buckets;
}

/** Working sets per muscle group for workouts dated from `fromIso` on: [[group, sets], ...] largest first. */
export function setsPerMuscleGroup(workouts, fromIso) {
  const totals = new Map();
  for (const w of workouts) {
    if (w.date < fromIso) continue;
    for (const e of w.exercises || []) {
      const group = e.exercise?.muscle_group || 'other';
      totals.set(group, (totals.get(group) || 0) + e.sets);
    }
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
}

/**
 * Per-exercise records, most trained first:
 * { exerciseId, name, group, sessions, best: { weight, reps, date }, bestOneRepMax, first, latest }
 * first / latest are the earliest and most recent entries ({ weight, reps, sets, date }).
 */
export function exerciseRecords(workouts) {
  const map = new Map();
  const ordered = [...workouts].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  for (const w of ordered) {
    for (const e of w.exercises || []) {
      const entry = { weight: e.weight, reps: e.reps, sets: e.sets, set_details: e.set_details || [], date: w.date };
      let r = map.get(e.exercise_id);
      if (!r) {
        r = { exerciseId: e.exercise_id, name: e.exercise?.name ?? `Exercise ${e.exercise_id}`, group: e.exercise?.muscle_group ?? '', sessions: 0, best: { weight: -1, reps: 0 }, bestOneRepMax: null, first: entry };
        map.set(e.exercise_id, r);
      }
      r.sessions += 1;
      r.latest = entry;
      for (const s of setsOf(e)) {
        if (s.weight > r.best.weight || (s.weight === r.best.weight && s.reps > r.best.reps)) r.best = { weight: s.weight, reps: s.reps, date: w.date };
        const orm = estimatedOneRepMax(s.weight, s.reps);
        if (orm && (!r.bestOneRepMax || orm > r.bestOneRepMax)) r.bestOneRepMax = orm;
      }
    }
  }
  return [...map.values()].sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

/** The most recent completed entry for an exercise, skipping workout `excludeId`: { sets, reps, weight, set_details, date } or null. */
export function lastPerformance(workouts, exerciseId, excludeId = null) {
  let found = null;
  for (const w of workouts) {
    if (w.id === excludeId) continue;
    const e = (w.exercises || []).find((x) => x.exercise_id === exerciseId);
    if (e && (!found || w.date > found.date || (w.date === found.date && w.id > found.id))) found = { sets: e.sets, reps: e.reps, weight: e.weight, set_details: e.set_details || [], date: w.date, id: w.id };
  }
  return found && { sets: found.sets, reps: found.reps, weight: found.weight, set_details: found.set_details, date: found.date };
}

/** Heaviest weight ever used for an exercise (0 if only bodyweight or never done). */
export function bestWeight(workouts, exerciseId, excludeId = null) {
  let best = 0;
  for (const w of workouts) {
    if (w.id === excludeId) continue;
    for (const e of w.exercises || []) if (e.exercise_id === exerciseId && e.weight > best) best = e.weight;
  }
  return best;
}
