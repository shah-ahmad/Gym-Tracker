// Statistics (statistics.html): weekly workouts, volume and time, sets per muscle group
// and personal records, all calculated from the account's completed workouts.

import { loadInto } from '../components/async-state.js';
import { completedWorkouts, weeklyTotals, exerciseRecords, setsPerMuscleGroup, weekStartIso } from '../services/training.js';
import { esc, todayIso, formatDate, formatMinutes, formatNumber, formatWeight } from '../components/format.js';

const WEEKS = 8;
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Bar chart with the same look as the rest of the app (.mini-chart). */
function barChart(labels, values, description, format = (v) => formatNumber(v, 0)) {
  const max = Math.max(1, ...values);
  return `<div class="mini-chart" role="img" aria-label="${esc(description)}">${labels.map((label, i) => `<div><span>${esc(format(values[i]))}</span><i style="--height:${(values[i] / max) * 85}%"></i><small>${esc(label)}</small></div>`).join('')}</div>`;
}

export function mountStatistics(root) {
  root.innerHTML = `
    <div class="feature-heading">
      <h1>Statistics</h1>
      <p>Calculated from your completed workouts.</p>
    </div>
    <div data-stats aria-live="polite"></div>`;
  const box = root.querySelector('[data-stats]');

  loadInto(box, {
    loading: 'Loading your workouts…',
    load: () => completedWorkouts(),
    isEmpty: (list) => !list.length,
    empty: 'No completed workouts yet. Complete a workout and your weekly totals and personal records appear here. <a href="workouts.html">Go to workouts</a>.',
    render: (workouts) => render(workouts),
  });
}

function render(workouts) {
  const today = todayIso();
  const weeks = weeklyTotals(workouts, { weeks: WEEKS, today });
  const now = weeks.at(-1);
  const prev = weeks.at(-2);
  const labels = weeks.map((w) => formatDate(w.start, { year: false }));
  const groups = setsPerMuscleGroup(workouts, weekStartIso(today));
  const records = exerciseRecords(workouts);
  const avg = weeks.slice(0, -1).reduce((n, w) => n + w.count, 0) / (WEEKS - 1);

  return `
    <div class="metric-grid">
      <div class="metric"><span>Workouts this week</span><strong>${now.count}</strong><small>Average ${formatNumber(avg)} per week before this one</small></div>
      <div class="metric"><span>Volume this week</span><strong>${formatNumber(now.volume, 0)} kg</strong><small>${prev.volume ? `Last week: ${formatNumber(prev.volume, 0)} kg` : 'No volume last week'}</small></div>
      <div class="metric"><span>Time this week</span><strong>${esc(formatMinutes(now.minutes, '0 min'))}</strong><small>From recorded durations</small></div>
    </div>
    <div class="feature-grid">
      <section class="feature-panel"><h2>Workouts per week</h2>${barChart(labels, weeks.map((w) => w.count), `Completed workouts per week for the last ${WEEKS} weeks`)}</section>
      <section class="feature-panel"><h2>Volume per week (kg)</h2>${barChart(labels, weeks.map((w) => w.volume), `Training volume per week for the last ${WEEKS} weeks`, (v) => (v >= 1000 ? `${formatNumber(v / 1000)}k` : formatNumber(v, 0)))}</section>
    </div>
    <section class="feature-panel">
      <h2>Sets per muscle group this week</h2>
      ${groups.length ? `<div class="muscle-sets">${groups.map(([g, sets]) => `<div class="goal-progress"><div><strong>${esc(capitalize(g))}</strong><span>${sets} set${sets === 1 ? '' : 's'}</span></div><progress value="${Math.min(sets, 20)}" max="20"></progress></div>`).join('')}</div>
      <p class="field-hint">Many lifters aim for about 10–20 hard sets per muscle group each week.</p>` : '<p class="empty-state">No workouts completed this week yet.</p>'}
    </section>
    <section class="feature-panel">
      <h2>Personal records</h2>
      <div class="table-scroll"><table class="workout-table records-table">
        <thead><tr><th>Exercise</th><th>Best set</th><th class="num">Est. 1RM</th><th>First → latest</th><th class="num">Workouts</th></tr></thead>
        <tbody>${records.map((r) => `<tr>
          <td class="workout-name">${esc(r.name)}<small class="muted-group">${esc(capitalize(r.group))}</small></td>
          <td data-label="Best set">${r.best.weight ? `${esc(formatWeight(r.best.weight))} × ${r.best.reps}` : `${r.best.reps} reps (bodyweight)`}<small class="muted-group">${esc(formatDate(r.best.date, { year: false }))}</small></td>
          <td data-label="Est. 1RM" class="num">${r.bestOneRepMax ? `${formatNumber(r.bestOneRepMax)} kg` : '—'}</td>
          <td data-label="First → latest">${esc(progressText(r))}</td>
          <td data-label="Workouts" class="num">${r.sessions}</td>
        </tr>`).join('')}</tbody>
      </table></div>
      <p class="field-hint">Est. 1RM is an estimate of your one-rep max from sets of up to 12 reps (Epley formula).</p>
    </section>`;
}

function progressText(r) {
  if (r.sessions < 2) return 'Done once so far';
  if (!r.first.weight && !r.latest.weight) return `${r.first.reps} → ${r.latest.reps} reps`;
  const change = r.latest.weight - r.first.weight;
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±';
  return `${formatWeight(r.first.weight)} → ${formatWeight(r.latest.weight)} (${sign}${formatNumber(Math.abs(change))} kg)`;
}
