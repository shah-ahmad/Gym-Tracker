// Workout detail (workout-detail.html?id=123): the exercises with their recorded
// sets, reps and weight, totals, and actions (edit, mark complete, delete).

import { ApiError } from '../services/api.js';
import { describeError, isNotFound } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import { getWorkout } from '../services/workouts.js';
import { esc, formatDate, formatMinutes, formatNumber, formatWeight, statusBadge } from '../components/format.js';
import { setFlash } from '../components/dialog.js';
import { setsOf, entryVolume } from '../services/training.js';
import { completeWithDialog, deleteWithConfirm } from '../components/workout-actions.js';

export async function mountWorkoutDetail(root) {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const fromHistory = params.get('from') === 'history';
  const back = fromHistory ? { href: 'history.html', label: 'Back to history' } : { href: 'workouts.html', label: 'Back to workouts' };

  root.innerHTML = `<a class="back-link" href="${back.href}">← ${back.label}</a><div data-detail aria-live="polite">${loadingHtml('Loading workout…')}</div>`;
  const box = root.querySelector('[data-detail]');

  let workout;
  try {
    if (!id) throw new ApiError(404, 'Workout not found');
    workout = await getWorkout(id);
  } catch (error) {
    const notFound = isNotFound(error);
    box.innerHTML = `<section class="feature-panel">${notFound ? `${errorHtml('This workout does not exist or is not yours.', { retry: false })}<a class="primary-action" href="${back.href}">${back.label}</a>` : errorHtml(describeError(error))}</section>`;
    box.querySelector('[data-retry]')?.addEventListener('click', () => mountWorkoutDetail(root));
    return;
  }

  const draw = () => { box.innerHTML = detailHtml(workout); document.title = `${workout.name} — GymTracker`; };
  draw();

  box.addEventListener('click', async (event) => {
    const action = event.target.closest('[data-detail-action]')?.dataset.detailAction;
    if (action === 'complete') {
      const updated = await completeWithDialog(workout);
      if (updated) { workout = updated; draw(); }
    } else if (action === 'delete') {
      if (await deleteWithConfirm(workout)) {
        setFlash(`“${workout.name}” deleted.`);
        location.href = back.href;
      }
    }
  });
}

function detailHtml(w) {
  const rows = [...w.exercises].sort((a, b) => a.id - b.id);
  const totals = rows.reduce((t, x) => ({ sets: t.sets + setsOf(x).length, reps: t.reps + setsOf(x).reduce((n, s) => n + s.reps, 0), volume: t.volume + entryVolume(x) }), { sets: 0, reps: 0, volume: 0 });
  // Individual sets: "8 / 7 / 10" reps and "100 / 100 / 80 kg".
  const perSet = (x, key) => x.set_details.map((d) => (key === 'weight' ? formatNumber(d.weight) : d.reps)).join(' / ') + (key === 'weight' ? ' kg' : '');
  const completed = w.status === 'completed' && w.completed_at
    ? new Date(w.completed_at.endsWith('Z') || /[+-]\d\d:\d\d$/.test(w.completed_at) ? w.completed_at : `${w.completed_at}Z`).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  const actions = [
    `<a class="small-button" href="workout-form.html?id=${encodeURIComponent(w.id)}">Edit</a>`,
    w.status === 'planned' ? '<button type="button" class="primary-action" data-detail-action="complete">Mark complete</button>' : '',
    '<button type="button" class="small-button danger-link" data-detail-action="delete">Delete</button>',
  ].join('');

  const table = rows.length
    ? `<div class="table-scroll"><table class="detail-table">
        <thead><tr><th>Exercise</th><th>Muscle group</th><th class="num">Sets</th><th class="num">Reps</th><th class="num">Weight</th><th class="num">Volume</th></tr></thead>
        <tbody>${rows.map((x) => `<tr>
          <td class="workout-name">${esc(x.exercise.name)}</td>
          <td data-label="Muscle group">${esc(capitalize(x.exercise.muscle_group))}</td>
          <td data-label="Sets" class="num">${x.sets}</td>
          <td data-label="Reps" class="num">${x.set_details?.length ? esc(perSet(x, 'reps')) : x.reps}</td>
          <td data-label="Weight" class="num">${x.set_details?.length ? esc(perSet(x, 'weight')) : esc(formatWeight(x.weight))}</td>
          <td data-label="Volume" class="num">${entryVolume(x) ? `${formatNumber(entryVolume(x), 0)} kg` : '—'}</td>
        </tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Total</th><td></td><td data-label="Sets" class="num">${totals.sets}</td><td data-label="Reps" class="num">${totals.reps}</td><td></td><td data-label="Volume" class="num">${formatNumber(totals.volume, 0)} kg</td></tr></tfoot>
      </table></div>`
    : `<p class="empty-state">No exercises recorded. <a href="workout-form.html?id=${encodeURIComponent(w.id)}">Add exercises</a>.</p>`;

  return `
    <div class="feature-heading page-heading">
      <div>
        <h1>${esc(w.name)}</h1>
        <p>${statusBadge(w.status)} ${esc(formatDate(w.date, { weekday: true }))}${completed ? ` · Completed ${esc(completed)}` : ''}</p>
      </div>
      <div class="page-actions">${actions}</div>
    </div>
    <div class="metric-grid">
      <div class="metric"><span>Duration</span><strong>${esc(formatMinutes(w.duration))}</strong><small>${w.status === 'planned' ? 'Planned' : 'Recorded'}</small></div>
      <div class="metric"><span>Exercises</span><strong>${rows.length}</strong><small>${totals.sets} sets · ${totals.reps} reps</small></div>
      <div class="metric"><span>Total volume</span><strong>${formatNumber(totals.volume, 0)} kg</strong><small>Sets × reps × weight</small></div>
    </div>
    <section class="feature-panel">
      <h2>${w.status === 'completed' ? 'Recorded exercises' : 'Planned exercises'}</h2>
      ${table}
    </section>`;
}

const capitalize = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
