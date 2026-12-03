// Fitness goals (goals.html): weekly workouts, daily water and target weight, with progress
// from the account's data. The backend has no goals endpoint yet, so the targets are kept in
// this browser per account; the water goal is the same one the Water page uses.

import { loadInto } from '../components/async-state.js';
import { toast } from '../components/dialog.js';
import { completedWorkouts, weekStartIso } from '../services/training.js';
import { waterToday, getWaterGoal, setWaterGoal, parseMl, GOAL_LIMITS, userStorageKey } from '../services/water.js';
import { weightHistory } from '../services/weight.js';
import { esc, todayIso, formatDate, formatNumber } from '../components/format.js';

const KEY = 'gym-tracker-goals';
const DEFAULTS = { weeklyWorkouts: 3, targetWeight: null };

export function readGoals() {
  try {
    const saved = JSON.parse(localStorage.getItem(userStorageKey(KEY)) || '{}');
    return { ...DEFAULTS, ...saved, water: getWaterGoal() };
  } catch {
    return { ...DEFAULTS, water: getWaterGoal() };
  }
}

function saveGoals({ weeklyWorkouts, targetWeight, water }) {
  localStorage.setItem(userStorageKey(KEY), JSON.stringify({ weeklyWorkouts, targetWeight }));
  setWaterGoal(water);
}

const bar = (label, current, target, text) => `<div class="goal-progress"><div><strong>${esc(label)}</strong><span>${text}</span></div><progress value="${Math.min(current, target)}" max="${target}"></progress></div>`;

export function mountGoals(root) {
  root.innerHTML = `
    <div class="feature-heading">
      <h1>Fitness goals</h1>
      <p>Set your targets and see how this week is going.</p>
    </div>
    <section class="feature-panel"><h2>Your progress</h2><div data-progress aria-live="polite"></div></section>
    <section class="feature-panel">
      <h2>Edit goals</h2>
      <form class="goals-form" data-goals-form novalidate>
        <div class="workout-details">
          <label class="field">Workouts per week<input name="weeklyWorkouts" type="number" inputmode="numeric" min="1" max="14" step="1" required></label>
          <label class="field">Daily water (ml)<input name="water" type="number" inputmode="numeric" min="${GOAL_LIMITS.min}" max="${GOAL_LIMITS.max}" step="50" required></label>
          <label class="field">Target weight (kg)<input name="targetWeight" type="number" inputmode="decimal" min="20" max="500" step="0.1" placeholder="Optional"></label>
        </div>
        <p class="field-error" data-goals-error role="alert" hidden></p>
        <button class="primary-action" type="submit">Save goals</button>
        <p class="field-hint">Goals are saved in this browser for your account. The daily water goal is shared with the Water page.</p>
      </form>
    </section>`;
  const box = root.querySelector('[data-progress]');
  const form = root.querySelector('[data-goals-form]');

  const fillForm = () => {
    const g = readGoals();
    form.elements.weeklyWorkouts.value = g.weeklyWorkouts;
    form.elements.water.value = g.water;
    form.elements.targetWeight.value = g.targetWeight ?? '';
  };

  let data = null;
  const draw = () => { if (data) box.innerHTML = progressHtml(data, readGoals()); };

  fillForm();
  loadInto(box, {
    loading: 'Loading your progress…',
    load: async () => {
      const [workouts, water, weights] = await Promise.all([completedWorkouts(100), waterToday(), weightHistory(365)]);
      data = { workouts, water, weights };
      return data;
    },
    render: (d) => progressHtml(d, readGoals()),
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = form.querySelector('[data-goals-error]');
    const weekly = Number(form.elements.weeklyWorkouts.value);
    const water = parseMl(form.elements.water.value, GOAL_LIMITS);
    const rawTarget = form.elements.targetWeight.value.trim();
    const target = rawTarget === '' ? null : Number(rawTarget);
    let message = '';
    if (!Number.isInteger(weekly) || weekly < 1 || weekly > 14) message = 'Workouts per week must be a whole number from 1 to 14.';
    else if (water === null) message = `Daily water must be between ${formatNumber(GOAL_LIMITS.min)} and ${formatNumber(GOAL_LIMITS.max)} ml.`;
    else if (target !== null && (!Number.isFinite(target) || target < 20 || target > 500)) message = 'Target weight must be between 20 and 500 kg, or left empty.';
    error.textContent = message;
    error.hidden = !message;
    if (message) return;
    saveGoals({ weeklyWorkouts: weekly, targetWeight: target, water });
    fillForm();
    draw();
    toast('Goals saved.');
  });
}

function progressHtml({ workouts, water, weights }, goals) {
  const weekStart = weekStartIso(todayIso());
  const thisWeek = workouts.filter((w) => w.date >= weekStart).length;
  const left = Math.max(0, goals.weeklyWorkouts - thisWeek);
  const parts = [
    bar('Workouts this week', thisWeek, goals.weeklyWorkouts, `${thisWeek} / ${goals.weeklyWorkouts}${left ? ` · ${left} to go` : ' · goal reached'}`),
    bar('Water today', water.total_ml, goals.water, `${formatNumber(water.total_ml)} / ${formatNumber(goals.water)} ml`),
  ];

  const latest = weights[0];
  if (!latest) {
    parts.push('<p>Current weight: not recorded yet. <a href="weight.html">Log your weight</a> to track a target.</p>');
  } else if (goals.targetWeight === null) {
    parts.push(`<p>Current weight: <strong>${formatNumber(latest.weight_kg)} kg</strong> (${esc(formatDate(latest.date, { year: false }))}). Set a target weight below to track it.</p>`);
  } else {
    const start = weights.at(-1).weight_kg;
    const total = Math.abs(goals.targetWeight - start);
    const done = Math.max(0, total - Math.abs(goals.targetWeight - latest.weight_kg));
    const remaining = latest.weight_kg - goals.targetWeight;
    const text = Math.abs(remaining) < 0.05
      ? `${formatNumber(latest.weight_kg)} kg · target reached`
      : `${formatNumber(latest.weight_kg)} kg now · ${formatNumber(Math.abs(remaining))} kg to ${remaining > 0 ? 'lose' : 'gain'} to reach ${formatNumber(goals.targetWeight)} kg`;
    parts.push(bar('Target weight', total ? done : 1, total || 1, esc(text)));
    parts.push(`<p class="field-hint">Measured from your first entry in the last year (${formatNumber(start)} kg on ${esc(formatDate(weights.at(-1).date))}).</p>`);
  }
  return parts.join('');
}
