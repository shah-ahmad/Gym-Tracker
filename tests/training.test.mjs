import test from 'node:test';
import assert from 'node:assert/strict';
import { weekStartIso, weeklyTotals, workoutVolume, exerciseRecords, lastPerformance, bestWeight, setsPerMuscleGroup, estimatedOneRepMax } from '../src/services/training.js';

const bench = { id: 1, name: 'Bench Press', muscle_group: 'chest' };
const pull = { id: 2, name: 'Pull-Up', muscle_group: 'back' };
const ex = (exercise, sets, reps, weight) => ({ exercise_id: exercise.id, exercise, sets, reps, weight });
const workouts = [
  { id: 10, date: '2026-12-01', duration: 60, exercises: [ex(bench, 4, 8, 100), ex(pull, 3, 10, 0)] }, // Tuesday
  { id: 9, date: '2026-11-24', duration: 50, exercises: [ex(bench, 4, 8, 95)] },
  { id: 8, date: '2026-11-17', duration: null, exercises: [ex(bench, 5, 5, 102.5)] },
];

test('week start honours Monday and Sunday', () => {
  assert.equal(weekStartIso('2026-12-03', 1), '2026-11-30');
  assert.equal(weekStartIso('2026-12-03', 0), '2026-11-29');
  assert.equal(weekStartIso('2026-11-30', 1), '2026-11-30');
});

test('weekly totals bucket workouts by week, oldest first', () => {
  const weeks = weeklyTotals(workouts, { weeks: 3, today: '2026-12-03' });
  assert.deepEqual(weeks.map((w) => w.start), ['2026-11-16', '2026-11-23', '2026-11-30']);
  assert.deepEqual(weeks.map((w) => w.count), [1, 1, 1]);
  assert.equal(weeks[2].volume, 3200); // bodyweight pull-ups add nothing
  assert.equal(weeks[2].minutes, 60);
  assert.equal(weeks[0].minutes, 0);
});

test('volume ignores bodyweight sets', () => assert.equal(workoutVolume(workouts[0]), 3200));

test('records find the heaviest set, est. 1RM, first and latest', () => {
  const [b, p] = exerciseRecords(workouts);
  assert.equal(b.name, 'Bench Press');
  assert.equal(b.sessions, 3);
  assert.deepEqual([b.best.weight, b.best.reps, b.best.date], [102.5, 5, '2026-11-17']);
  assert.equal(b.first.weight, 102.5);
  assert.equal(b.latest.weight, 100);
  assert.ok(Math.abs(b.bestOneRepMax - 126.67) < 0.01);
  assert.equal(p.bestOneRepMax, null);
  assert.equal(estimatedOneRepMax(100, 20), null);
});

test('last performance skips the workout being edited', () => {
  assert.deepEqual(lastPerformance(workouts, 1), { sets: 4, reps: 8, weight: 100, set_details: [], date: '2026-12-01' });
  assert.equal(lastPerformance(workouts, 1, 10).date, '2026-11-24');
  assert.equal(lastPerformance(workouts, 99), null);
  assert.equal(bestWeight(workouts, 1), 102.5);
  assert.equal(bestWeight(workouts, 2), 0);
});

test('sets per muscle group from a date', () => {
  assert.deepEqual(setsPerMuscleGroup(workouts, '2026-11-30'), [['chest', 4], ['back', 3]]);
});

test('individual sets count in volume, records and last time', () => {
  const detailed = [{ id: 20, date: '2026-12-02', exercises: [{ ...ex(bench, 3, 8, 110), set_details: [{ reps: 3, weight: 110 }, { reps: 8, weight: 100 }, { reps: 10, weight: 80 }] }] }, ...workouts];
  assert.equal(workoutVolume(detailed[0]), 330 + 800 + 800);
  const [b] = exerciseRecords(detailed);
  assert.deepEqual([b.best.weight, b.best.reps], [110, 3]);
  assert.ok(Math.abs(b.bestOneRepMax - 126.67) < 0.01); // 100 x 8 beats 110 x 3 (121) as an estimate
  assert.equal(lastPerformance(detailed, 1).set_details.length, 3);
  assert.equal(workoutVolume({ exercises: [{ ...ex(bench, 3, 8, 100), volume: 999 }] }), 999);
});
