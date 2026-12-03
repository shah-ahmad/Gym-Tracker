// Workout history (history.html): completed workouts from GET /api/workouts/history,
// with totals and a link to each workout's recorded exercises.

import { describeError } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import { workoutHistory } from '../services/workouts.js';
import { esc, formatDate, formatMinutes, formatNumber } from '../components/format.js';
import { showFlash, toast } from '../components/dialog.js';

const toastError = (error) => toast(describeError(error));

const STEP = 20; // workouts per page (Load more asks for the next page with offset)

export function mountHistory(root) {
  let items = [];
  let hasMore = false;
  root.innerHTML = `
    <div class="feature-heading">
      <h1>Workout history</h1>
      <p>Your completed workouts, most recent first.</p>
    </div>
    <div data-history aria-live="polite">${loadingHtml('Loading history…')}</div>`;
  const box = root.querySelector('[data-history]');

  async function load({ next = false } = {}) {
    box.setAttribute('aria-busy', 'true');
    const more = box.querySelector('[data-more]');
    if (more) { more.disabled = true; more.textContent = 'Loading…'; }
    try {
      const page = await workoutHistory(STEP, next ? items.length : 0);
      const known = new Set(items.map((w) => w.id));
      // An older backend ignores offset and sends the first page again: stop there.
      const fresh = next ? page.filter((w) => !known.has(w.id)) : page;
      items = next ? [...items, ...fresh] : fresh;
      hasMore = page.length === STEP && fresh.length > 0;
      draw();
    } catch (error) {
      if (next && more) { more.disabled = false; more.textContent = 'Load more'; toastError(error); return; }
      box.innerHTML = errorHtml(describeError(error));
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
    const scope = hasMore ? `Your latest ${items.length}` : 'All time';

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
        ${hasMore ? '<button type="button" class="small-button load-more" data-more>Load more</button>' : ''}
      </section>`;
  }

  box.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) load();
    if (event.target.closest('[data-more]')) load({ next: true });
  });

  showFlash();
  load();
}
