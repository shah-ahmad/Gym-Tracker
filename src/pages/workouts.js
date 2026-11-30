// Workout list (workouts.html): name, date, duration, status and actions,
// loaded from GET /api/workouts with All / Planned / Completed filters.

import { describeAuthError } from '../services/auth.js';
import { listWorkouts, completeWorkout, deleteWorkout } from '../services/workouts.js';
import { esc, todayIso, formatDate, formatMinutes, statusBadge } from '../components/format.js';
import { openDialog, confirmDialog, toast, showFlash } from '../components/dialog.js';

const PAGE_SIZE = 20;
const FILTERS = [
  { id: '', label: 'All' },
  { id: 'planned', label: 'Planned' },
  { id: 'completed', label: 'Completed' },
];

export function mountWorkouts(root) {
  const params = new URLSearchParams(location.search);
  const state = {
    filter: FILTERS.some((f) => f.id === params.get('status')) ? params.get('status') : '',
    items: [],
    hasMore: false,
    loading: false,
    error: '',
  };

  root.innerHTML = `
    <div class="feature-heading page-heading">
      <div><h1>Workouts</h1><p>Your planned and completed workouts.</p></div>
      <div class="page-actions"><a class="primary-action" href="workout-form.html">+ New workout</a></div>
    </div>
    <section class="feature-panel">
      <div class="filter-tabs" role="group" aria-label="Filter by status">
        ${FILTERS.map((f) => `<button type="button" class="filter-tab" data-filter="${f.id}" aria-pressed="${f.id === state.filter}">${f.label}</button>`).join('')}
      </div>
      <div data-list aria-live="polite"></div>
    </section>`;

  const list = root.querySelector('[data-list]');

  async function load({ append = false } = {}) {
    state.loading = true;
    state.error = '';
    if (!append) state.items = [];
    draw();
    try {
      const batch = await listWorkouts({ status: state.filter || undefined, limit: PAGE_SIZE, offset: append ? state.items.length : 0 });
      state.items = append ? state.items.concat(batch) : batch;
      state.hasMore = batch.length === PAGE_SIZE;
    } catch (error) {
      state.error = describeAuthError(error).message;
    } finally {
      state.loading = false;
      draw();
    }
  }

  function draw() {
    root.querySelector('[data-list]').setAttribute('aria-busy', String(state.loading));
    if (state.error) {
      list.innerHTML = `<p class="dash-error" role="alert">${esc(state.error)}</p><button type="button" class="small-button" data-action-list="retry">Try again</button>`;
      return;
    }
    if (!state.items.length) {
      list.innerHTML = state.loading
        ? '<p class="dash-loading">Loading workouts…</p>'
        : `<p class="empty-state">${emptyMessage(state.filter)}</p>`;
      return;
    }
    list.innerHTML = `
      <div class="table-scroll">
        <table class="workout-table">
          <thead><tr><th>Workout</th><th>Date</th><th>Duration</th><th>Status</th><th>Exercises</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
          <tbody>${state.items.map(row).join('')}</tbody>
        </table>
      </div>
      ${state.loading ? '<p class="dash-loading">Loading more…</p>' : ''}
      ${state.hasMore && !state.loading ? '<button type="button" class="small-button load-more" data-action-list="more">Load more</button>' : ''}`;
  }

  root.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-filter]');
    if (tab) {
      state.filter = tab.dataset.filter;
      root.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === tab)));
      const url = new URL(location.href);
      if (state.filter) url.searchParams.set('status', state.filter); else url.searchParams.delete('status');
      history.replaceState(null, '', url);
      load();
      return;
    }
    const listAction = event.target.closest('[data-action-list]')?.dataset.actionList;
    if (listAction === 'retry') return load();
    if (listAction === 'more') return load({ append: true });

    const button = event.target.closest('[data-workout-action]');
    if (!button) return;
    const workout = state.items.find((w) => String(w.id) === button.dataset.id);
    if (!workout) return;
    if (button.dataset.workoutAction === 'complete') await onComplete(workout, button);
    if (button.dataset.workoutAction === 'delete') await onDelete(workout, button);
  });

  async function onComplete(workout, button) {
    const values = await openDialog({
      title: 'Mark workout as completed?',
      message: `“${workout.name}” will move to your workout history.`,
      bodyHtml: `<label class="field">Duration (minutes, optional)<input name="duration" type="number" inputmode="numeric" min="0" max="1440" step="1" value="${workout.duration ?? ''}"></label>`,
      confirmLabel: 'Mark completed',
      validate: ({ duration }) => (duration === '' || (/^\d+$/.test(duration) && Number(duration) <= 1440) ? '' : 'Enter whole minutes between 0 and 1440, or leave it empty.'),
    });
    if (!values) return;
    button.disabled = true;
    try {
      const updated = await completeWorkout(workout.id, values.duration === '' ? undefined : Number(values.duration));
      state.items = state.filter === 'planned'
        ? state.items.filter((w) => w.id !== workout.id)
        : state.items.map((w) => (w.id === workout.id ? updated : w));
      draw();
      toast(`“${workout.name}” marked as completed.`);
    } catch (error) {
      button.disabled = false;
      toast(describeAuthError(error).message);
    }
  }

  async function onDelete(workout, button) {
    const ok = await confirmDialog({
      title: 'Delete workout?',
      message: `“${workout.name}” and its recorded exercises will be deleted. This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    button.disabled = true;
    try {
      await deleteWorkout(workout.id);
      state.items = state.items.filter((w) => w.id !== workout.id);
      draw();
      toast(`“${workout.name}” deleted.`);
    } catch (error) {
      button.disabled = false;
      toast(describeAuthError(error).message);
    }
  }

  showFlash();
  load();
}

function emptyMessage(filter) {
  if (filter === 'planned') return 'No planned workouts. <a href="workout-form.html">Plan one</a>.';
  if (filter === 'completed') return 'No completed workouts yet.';
  return 'No workouts yet. <a href="workout-form.html">Create your first workout</a>.';
}

function row(w) {
  const today = w.date === todayIso() ? ' <span class="today-tag">Today</span>' : '';
  const count = w.exercises?.length ?? 0;
  const actions = [];
  actions.push(`<a class="small-button" href="workout-form.html?id=${encodeURIComponent(w.id)}" aria-label="Edit ${esc(w.name)}">Edit</a>`);
  if (w.status === 'planned') actions.push(`<button type="button" class="small-button" data-workout-action="complete" data-id="${w.id}">Mark complete</button>`);
  actions.push(`<button type="button" class="small-button danger-link" data-workout-action="delete" data-id="${w.id}" aria-label="Delete ${esc(w.name)}">Delete</button>`);
  return `<tr data-workout-id="${w.id}">
    <td class="workout-name">${esc(w.name)}</td>
    <td data-label="Date"><span>${esc(formatDate(w.date))}${today}</span></td>
    <td data-label="Duration">${esc(formatMinutes(w.duration))}</td>
    <td data-label="Status">${statusBadge(w.status)}</td>
    <td data-label="Exercises">${count}</td>
    <td class="row-actions-cell"><div class="row-actions">${actions.join('')}</div></td>
  </tr>`;
}
