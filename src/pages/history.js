// Workout history (history.html): completed workouts from GET /api/workouts/history,
// with totals and a link to each workout's recorded exercises.

import { describeAuthError } from '../services/auth.js';
import { workoutHistory } from '../services/workouts.js';
import { esc, formatDate, formatMinutes, formatNumber } from '../components/format.js';
import { showFlash } from '../components/dialog.js';

const STEP = 20;
const MAX = 100; // backend limit for /api/workouts/history

export function mountHistory(root) {
  let limit = STEP;
  let items = [];
  root.innerHTML = `
    <div class="feature-heading">
      <h1>Workout history</h1>
      <p>Your completed workouts, most recent first.</p>
    </div>
    <div data-history aria-live="polite"><p class="dash-loading">Loading history…</p></div>`;
  const box = root.querySelector('[data-history]');

  async function load() {
    box.setAttribute('aria-busy', 'true');
    const more = box.querySelector('[data-more]');
    if (more) { more.disabled = true; more.textContent = 'Loading…'; }
    try {
      items = await workoutHistory(limit);
      draw();
    } catch (error) {
      box.innerHTML = `<p class="dash-error" role="alert">${esc(describeAuthError(error).message)}</p><button type="button" class="small-button" data-retry>Try again</button>`;
    } finally {
      box.setAttribute('aria-busy', 'false');
    }
  }

  function draw() {
    if (!items.length) {
      box.innerHTML = '<section class="feature-panel"><p class="empty-state">No completed workouts yet. When you mark a workout as completed it shows up here. <a href="workouts.html">Go to workouts</a>.</p></section>';
      return;
    }
    const minutes = items.reduce((n, w) => n + (w.duration || 0), 0);
    const timed = items.filter((w) => w.duration).length;
    const volume = items.reduce((n, w) => n + w.total_volume, 0);
    const scope = items.length === limit ? `Your latest ${items.length}` : 'All time';
    const canLoadMore = items.length === limit && limit < MAX;

    box.innerHTML = `
      <div class="metric-grid">
        <div class="metric"><span>Completed workouts</span><strong>${items.length}</strong><small>${esc(scope)}</small></div>
        <div class="metric"><span>Time trained</span><strong>${esc(formatMinutes(minutes, '0 min'))}</strong><small>${timed ? `Average ${esc(formatMinutes(minutes / timed))} per workout` : 'No durations recorded'}</small></div>
        <div class="metric"><span>Total volume</span><strong>${formatNumber(volume, 0)} kg</strong><small>Sets × reps × weight</small></div>
      </div>
      <section class="feature-panel">
        <h2>Completed workouts</h2>
        <div class="table-scroll"><table class="workout-table">
          <thead><tr><th>Workout</th><th>Date</th><th>Duration</th><th>Exercises</th><th>Volume</th><th><span class="visually-hidden">Details</span></th></tr></thead>
          <tbody>${items.map((w) => `<tr>
            <td class="workout-name"><a href="workout-detail.html?id=${encodeURIComponent(w.id)}&from=history">${esc(w.name)}</a></td>
            <td data-label="Date">${esc(formatDate(w.date))}</td>
            <td data-label="Duration">${esc(formatMinutes(w.duration))}</td>
            <td data-label="Exercises">${w.exercise_count}</td>
            <td data-label="Volume">${w.total_volume ? `${formatNumber(w.total_volume, 0)} kg` : '—'}</td>
            <td class="row-actions-cell"><div class="row-actions"><a class="small-button" href="workout-detail.html?id=${encodeURIComponent(w.id)}&from=history" aria-label="View ${esc(w.name)}">View</a></div></td>
          </tr>`).join('')}</tbody>
        </table></div>
        ${canLoadMore ? '<button type="button" class="small-button load-more" data-more>Load more</button>' : ''}
        ${items.length === MAX ? `<p class="field-hint">Showing your latest ${MAX} completed workouts.</p>` : ''}
      </section>`;
  }

  box.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) load();
    if (event.target.closest('[data-more]')) { limit = Math.min(limit + STEP, MAX); load(); }
  });

  showFlash();
  load();
}
