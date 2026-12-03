// Exercises (exercises.html): the shared exercise library from GET /api/exercises, the same
// list the workout form uses. Muscle maps and descriptions come from components/muscles.js.
// New exercises are added with POST /api/exercises; the backend has no edit or delete yet.

import { describeError } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import { openDialog, toast } from '../components/dialog.js';
import { muscleInfo, muscleDiagram } from '../components/muscles.js';
import { listExercises, createExercise } from '../services/workouts.js';
import { completedWorkouts, exerciseRecords } from '../services/training.js';
import { esc, formatDate, formatNumber, formatWeight } from '../components/format.js';

const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio'];
const groupOf = (e) => (e.muscle_group ? e.muscle_group[0].toUpperCase() + e.muscle_group.slice(1).toLowerCase() : 'Other');

export function mountExercises(root) {
  let exercises = [];
  let records = new Map();
  let filter = 'All';
  let search = '';
  let selected = Number(new URLSearchParams(location.search).get('id')) || null;

  root.innerHTML = `
    <div class="feature-heading page-heading">
      <div><h1>Exercises</h1><p>Find an exercise, see which muscles it works and your best results.</p></div>
      <button type="button" class="primary-action" data-add-exercise>+ Add exercise</button>
    </div>
    <div data-exercises aria-live="polite">${loadingHtml('Loading exercises…')}</div>`;
  const box = root.querySelector('[data-exercises]');

  async function load() {
    box.setAttribute('aria-busy', 'true');
    try {
      exercises = await listExercises();
      if (!exercises.some((e) => e.id === selected)) selected = exercises[0]?.id ?? null;
      draw();
      // Personal bests are a bonus: the page works without them.
      completedWorkouts().then((w) => { records = new Map(exerciseRecords(w).map((r) => [r.exerciseId, r])); drawDetail(); }).catch(() => {});
    } catch (error) {
      box.innerHTML = errorHtml(describeError(error));
    } finally {
      box.setAttribute('aria-busy', 'false');
    }
  }

  const visible = () => exercises.filter((e) => (filter === 'All' || groupOf(e) === filter) && e.name.toLowerCase().includes(search.toLowerCase().trim()));

  function draw() {
    const groups = GROUPS.filter((g) => exercises.some((e) => groupOf(e) === g));
    box.innerHTML = `
      <div class="exercise-layout live-exercises">
        <section class="library-panel">
          <label class="search-box"><input type="search" data-search placeholder="Search ${exercises.length} exercises…" aria-label="Search exercises" value="${esc(search)}"></label>
          <div class="filters" role="group" aria-label="Muscle group">${['All', ...groups].map((g) => `<button type="button" class="filter ${filter === g ? 'chosen' : ''}" data-filter="${g}" aria-pressed="${filter === g}">${g}</button>`).join('')}</div>
          <div class="exercise-list" data-list></div>
        </section>
        <article class="exercise-detail" id="exercise-detail" tabindex="-1" data-detail></article>
      </div>`;
    drawList();
    drawDetail();
  }

  function drawList() {
    const list = visible();
    box.querySelector('[data-list]').innerHTML = list.map((e) => `<button type="button" class="exercise-row ${e.id === selected ? 'selected' : ''}" data-id="${e.id}" aria-current="${e.id === selected}"><span>${esc(e.name)}</span><span class="tag ${esc(groupOf(e).toLowerCase())}">${esc(groupOf(e))}</span><span aria-hidden="true">›</span></button>`).join('')
      || '<p class="empty-state">No matching exercises. Try another word, or add it with “Add exercise”.</p>';
  }

  function drawDetail() {
    const el = box.querySelector('[data-detail]');
    const e = exercises.find((x) => x.id === selected);
    if (!el) return;
    if (!e) { el.innerHTML = '<p>Select an exercise.</p>'; return; }
    const group = groupOf(e);
    const info = muscleInfo({ name: e.name, group });
    const r = records.get(e.id);
    el.innerHTML = `
      <div class="detail-heading"><h2>${esc(e.name)}</h2><a class="small-button" href="workout-form.html?exercise=${encodeURIComponent(e.id)}">Use in a new workout</a></div>
      <p class="exercise-intro">${esc(info.description)}</p>
      ${r ? `<div class="metric-grid exercise-pr">
        <div class="metric"><span>Best set</span><strong>${r.best.weight ? `${esc(formatWeight(r.best.weight))} × ${r.best.reps}` : `${r.best.reps} reps`}</strong><small>${esc(formatDate(r.best.date))}</small></div>
        <div class="metric"><span>Last time</span><strong>${r.latest.sets} × ${r.latest.reps}${r.latest.weight ? ` @ ${esc(formatWeight(r.latest.weight))}` : ''}</strong><small>${esc(formatDate(r.latest.date))}</small></div>
        <div class="metric"><span>Est. 1RM</span><strong>${r.bestOneRepMax ? `${formatNumber(r.bestOneRepMax)} kg` : '—'}</strong><small>${r.sessions} completed workout${r.sessions === 1 ? '' : 's'}</small></div>
      </div>` : '<p class="field-hint">You have not done this exercise in a completed workout yet.</p>'}
      ${muscleDiagram(info)}
      <dl class="muscle-facts">
        <div><dt>Primary muscles</dt><dd><span class="tag ${esc(group.toLowerCase())}">${esc(group)}</span> ${esc(info.primary)}</dd></div>
        <div><dt>Secondary muscles</dt><dd>${esc(info.secondary)}</dd></div>
        <div><dt>Equipment</dt><dd>${esc(info.equipment)}</dd></div>
        <div><dt>Exercise type</dt><dd>${esc(info.type || 'Compound')}</dd></div>
      </dl>`;
  }

  async function addExercise() {
    const values = await openDialog({
      title: 'Add exercise',
      confirmLabel: 'Add exercise',
      bodyHtml: `
        <label class="field">Name<input name="name" type="text" maxlength="100" required placeholder="e.g. Cable row"></label>
        <label class="field">Muscle group<select name="muscle_group">${GROUPS.map((g) => `<option value="${g.toLowerCase()}" ${filter === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <p class="field-hint">The exercise is added to the shared library, so it appears in the workout form too.</p>`,
      validate: (v) => {
        const name = v.name.trim();
        if (!name) return 'Enter a name.';
        if (exercises.some((e) => e.name.toLowerCase() === name.toLowerCase())) return 'An exercise with that name already exists.';
        return '';
      },
    });
    if (!values) return;
    try {
      const created = await createExercise({ name: values.name.trim(), muscle_group: values.muscle_group });
      exercises = [...exercises, created].sort((a, b) => a.name.localeCompare(b.name));
      selected = created.id;
      filter = 'All';
      search = '';
      draw();
      toast(`${created.name} added.`);
    } catch (error) {
      toast(describeError(error));
    }
  }

  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-add-exercise]')) return addExercise();
    if (event.target.closest('[data-retry]')) return load();
    const f = event.target.closest('[data-filter]');
    if (f) { filter = f.dataset.filter; draw(); return; }
    const row = event.target.closest('.exercise-row[data-id]');
    if (row) {
      selected = Number(row.dataset.id);
      drawList();
      drawDetail();
      if (matchMedia('(max-width: 900px)').matches) box.querySelector('[data-detail]').focus();
    }
  });
  root.addEventListener('input', (event) => {
    if (!event.target.matches('[data-search]')) return;
    search = event.target.value;
    drawList();
  });

  load();
}
