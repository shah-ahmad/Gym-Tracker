// Create / edit a workout (workout-form.html, or workout-form.html?id=123).
// Name, date, duration, and a list of exercises with sets, reps and weight.

import { ApiError } from '../services/api.js';
import { describeError, isNotFound } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import {
  getWorkout, createWorkout, updateWorkout, listExercises,
  addWorkoutExercise, updateWorkoutExercise, removeWorkoutExercise,
} from '../services/workouts.js';
import { esc, todayIso, formatNumber, formatDate, formatWeight, statusBadge } from '../components/format.js';
import { completedWorkouts, lastPerformance, bestWeight, describeSets } from '../services/training.js';
import { setFlash } from '../components/dialog.js';

const LIMITS = { name: 100, duration: 1440, sets: 100, reps: 1000, weight: 1000 };

export async function mountWorkoutForm(root) {
  const id = new URLSearchParams(location.search).get('id');
  const editing = id !== null;
  document.title = `${editing ? 'Edit' : 'New'} workout — GymTracker`;
  root.innerHTML = `
    <div class="feature-heading">
      <a class="back-link" href="workouts.html">← Back to workouts</a>
      <h1>${editing ? 'Edit workout' : 'New workout'}</h1>
      <p>${editing ? 'Change the details or the exercises, then save.' : 'Plan a workout and add the exercises with sets, reps and weight.'}</p>
    </div>
    <div data-form-root aria-live="polite">${loadingHtml()}</div>`;
  const box = root.querySelector('[data-form-root]');

  let exercises;
  let workout = null;
  try {
    [exercises, workout] = await Promise.all([listExercises(), editing ? getWorkout(id) : null]);
  } catch (error) {
    const notFound = isNotFound(error);
    box.innerHTML = `<section class="feature-panel">${notFound ? `${errorHtml('This workout does not exist or is not yours.', { retry: false })}<a class="primary-action" href="workouts.html">Back to workouts</a>` : errorHtml(describeError(error))}</section>`;
    box.querySelector('[data-retry]')?.addEventListener('click', () => mountWorkoutForm(root));
    return;
  }

  if (!exercises.length) {
    box.innerHTML = '<section class="feature-panel"><p class="empty-state">The exercise library is empty, so exercises cannot be added yet. You can still save the workout details.</p></section>';
  }
  // Past results for the "Last time" hints; the form works without them.
  const history = completedWorkouts().catch(() => []);
  const preselect = Number(new URLSearchParams(location.search).get('exercise')) || null;
  renderForm(box, { exercises, workout, history, preselect });
}

function renderForm(box, { exercises, workout, history, preselect }) {
  const groups = groupExercises(exercises);
  const items = workout?.exercises ?? [];

  box.innerHTML = `
    <form class="workout-form" data-workout-form novalidate>
      <p class="auth-message" data-form-message role="alert" hidden></p>

      <section class="feature-panel">
        <div class="panel-heading"><h2>Details</h2>${workout ? statusBadge(workout.status) : ''}</div>
        <div class="workout-details">
          <label class="field field-name">Workout name
            <input name="name" type="text" maxlength="${LIMITS.name}" required value="${esc(workout?.name ?? '')}" placeholder="e.g. Push day" aria-describedby="name-error">
            <small class="field-error" id="name-error" data-error-for="name" hidden></small>
          </label>
          <label class="field">Date
            <input name="date" type="date" required value="${esc(workout?.date ?? todayIso())}" aria-describedby="date-error">
            <small class="field-error" id="date-error" data-error-for="date" hidden></small>
          </label>
          <label class="field">Duration (minutes)
            <input name="duration" type="number" inputmode="numeric" min="0" max="${LIMITS.duration}" step="1" value="${workout?.duration ?? ''}" placeholder="Optional" aria-describedby="duration-error">
            <small class="field-error" id="duration-error" data-error-for="duration" hidden></small>
          </label>
        </div>
      </section>

      <section class="feature-panel">
        <div class="panel-heading"><h2>Exercises</h2><span class="volume-total" data-volume></span></div>
        <div class="wf-rows" data-rows>
          <div class="wf-row wf-row-head" aria-hidden="true"><span>Exercise</span><span>Sets</span><span>Reps</span><span>Weight (kg)</span><span></span></div>
        </div>
        <p class="empty-state" data-rows-empty hidden>No exercises yet. Add one below, or save the workout and add them later.</p>
        <p class="field-hint">Weight 0 means bodyweight.</p>
        <button type="button" class="small-button add-row" data-add-row ${exercises.length ? '' : 'disabled'}>+ Add exercise</button>
      </section>

      <div class="form-actions">
        <button type="submit" class="primary-action">${workout ? 'Save changes' : 'Create workout'}</button>
        <a class="small-button" href="workouts.html">Cancel</a>
      </div>
    </form>`;

  const form = box.querySelector('form');
  const rowsBox = form.querySelector('[data-rows]');
  let rowCounter = 0;

  function addRow(item = {}) {
    rowCounter += 1;
    const n = rowCounter;
    const selected = item.exercise_id ?? exercises[0]?.id;
    const row = document.createElement('div');
    row.className = 'wf-row';
    row.dataset.row = '';
    if (item.id) row.dataset.itemId = item.id;
    row.innerHTML = `
      <label class="cell cell-exercise"><span class="cell-label">Exercise</span>
        <select name="exercise_id" aria-label="Exercise">${groups.map(([group, list]) => `<optgroup label="${esc(capitalize(group))}">${list.map((e) => `<option value="${e.id}" ${e.id === selected ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      </label>
      <label class="cell"><span class="cell-label">Sets</span><input name="sets" type="number" inputmode="numeric" min="1" max="${LIMITS.sets}" step="1" value="${item.sets ?? 3}" aria-label="Sets"></label>
      <label class="cell"><span class="cell-label">Reps</span><input name="reps" type="number" inputmode="numeric" min="1" max="${LIMITS.reps}" step="1" value="${item.reps ?? 10}" aria-label="Reps"></label>
      <label class="cell"><span class="cell-label">Weight (kg)</span><input name="weight" type="number" inputmode="decimal" min="0" max="${LIMITS.weight}" step="0.5" value="${item.weight ?? 0}" aria-label="Weight in kilograms"></label>
      <button type="button" class="icon-remove" data-remove-row aria-label="Remove exercise ${n}" title="Remove">✕</button>
      <small class="field-error row-error" data-row-error hidden></small>
      <div class="wf-sets" data-sets hidden></div>
      <div class="wf-row-tools">
        <small class="wf-last" data-last></small>
        <button type="button" class="link-button" data-copy-last hidden>Repeat last time</button>
        <button type="button" class="link-button" data-toggle-sets aria-expanded="false">Different reps or weight per set</button>
      </div>`;
    rowsBox.append(row);
    if (item.set_details?.length) setPerSet(row, true, item.set_details);
    showLast(row);
    refresh();
    return row;
  }

  // ---- individual sets (e.g. 100 kg × 8, 100 kg × 7, 80 kg × 10) ----
  function setLine(reps, weight) {
    const line = document.createElement('div');
    line.className = 'wf-set';
    line.dataset.set = '';
    line.innerHTML = `
      <span class="wf-set-label"></span>
      <label class="cell"><span class="cell-label">Reps</span><input name="set_reps" type="number" inputmode="numeric" min="1" max="${LIMITS.reps}" step="1" value="${esc(reps)}"></label>
      <label class="cell"><span class="cell-label">Weight (kg)</span><input name="set_weight" type="number" inputmode="decimal" min="0" max="${LIMITS.weight}" step="0.5" value="${esc(weight)}"></label>
      <button type="button" class="icon-remove" data-remove-set title="Remove set">✕</button>`;
    return line;
  }

  function numberSets(row) {
    const lines = [...row.querySelectorAll('[data-set]')];
    lines.forEach((line, i) => {
      line.querySelector('.wf-set-label').textContent = `Set ${i + 1}`;
      line.querySelector('[name=set_reps]').setAttribute('aria-label', `Set ${i + 1} reps`);
      line.querySelector('[name=set_weight]').setAttribute('aria-label', `Set ${i + 1} weight in kilograms`);
      line.querySelector('[data-remove-set]').setAttribute('aria-label', `Remove set ${i + 1}`);
      line.querySelector('[data-remove-set]').disabled = lines.length === 1;
    });
    row.querySelector('[data-add-set]').disabled = lines.length >= LIMITS.sets;
  }

  /** Switch a row between "same for every set" and individual sets. */
  function setPerSet(row, on, details = null) {
    const box = row.querySelector('[data-sets]');
    const toggle = row.querySelector('[data-toggle-sets]');
    const field = (name) => row.querySelector(`[name="${name}"]`);
    if (on) {
      const simple = readRow(row);
      const list = details ?? Array.from({ length: Number.isInteger(simple.sets) && simple.sets > 0 ? Math.min(simple.sets, LIMITS.sets) : 3 }, () => ({ reps: Number.isFinite(simple.reps) ? simple.reps : 10, weight: simple.weight || 0 }));
      box.innerHTML = '<div class="wf-set-list" data-set-list></div><button type="button" class="small-button" data-add-set>+ Add set</button>';
      list.forEach((d) => box.querySelector('[data-set-list]').append(setLine(d.reps, d.weight)));
      numberSets(row);
    } else {
      const sets = readSets(row);
      const top = sets.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a), sets[0] || { reps: 10, weight: 0 });
      field('sets').value = sets.length || 3;
      field('reps').value = Number.isFinite(top.reps) ? top.reps : 10;
      field('weight').value = Number.isFinite(top.weight) ? top.weight : 0;
      box.innerHTML = '';
    }
    row.classList.toggle('per-set', on);
    box.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    toggle.textContent = on ? 'Same reps and weight for every set' : 'Different reps or weight per set';
    ['sets', 'reps', 'weight'].forEach((name) => { field(name).disabled = on; });
  }

  function refresh() {
    const rows = [...rowsBox.querySelectorAll('[data-row]')];
    form.querySelector('[data-rows-empty]').hidden = rows.length > 0;
    rowsBox.querySelector('.wf-row-head').hidden = rows.length === 0;
    const volume = rows.reduce((sum, r) => {
      const v = readRow(r);
      const kg = v.set_details ? v.set_details.reduce((n, d) => n + d.reps * d.weight, 0) : v.sets * v.reps * v.weight;
      return sum + (Number.isFinite(kg) ? kg : 0);
    }, 0);
    form.querySelector('[data-volume]').textContent = rows.length ? `Total volume: ${formatNumber(volume, 0)} kg` : '';
  }

  let past = null;
  /** "Last time: 4 × 8 @ 96 kg (Dec 1) · Best 100 kg" under a row, from completed workouts. */
  function showLast(row) {
    const el = row.querySelector('[data-last]');
    const copy = row.querySelector('[data-copy-last]');
    copy.hidden = true;
    if (!past) { el.textContent = ''; return; }
    const exerciseId = Number(row.querySelector('select').value);
    const last = lastPerformance(past, exerciseId, workout?.id ?? null);
    if (!last) { el.textContent = 'First time doing this exercise.'; return; }
    const best = bestWeight(past, exerciseId, workout?.id ?? null);
    el.textContent = `Last time: ${describeSets(last)} · ${formatDate(last.date, { year: false })}${best ? ` · Best ${formatWeight(best)}` : ''}`;
    copy.hidden = false;
  }

  /** Fill a row with what was done last time for its exercise. */
  function copyLast(row) {
    const last = lastPerformance(past || [], Number(row.querySelector('select').value), workout?.id ?? null);
    if (!last) return;
    if (last.set_details?.length) {
      setPerSet(row, true, last.set_details);
    } else {
      if (row.classList.contains('per-set')) setPerSet(row, false);
      row.querySelector('[name=sets]').value = last.sets;
      row.querySelector('[name=reps]').value = last.reps;
      row.querySelector('[name=weight]').value = last.weight;
    }
    clearRowError(row);
    refresh();
  }
  history.then((list) => { past = list; rowsBox.querySelectorAll('[data-row]').forEach(showLast); });

  items.forEach((item) => addRow(item));
  if (!workout && exercises.length) addRow(exercises.some((e) => e.id === preselect) ? { exercise_id: preselect } : {});
  const initial = snapshot(form);

  form.addEventListener('click', (event) => {
    if (event.target.closest('[data-add-row]')) {
      addRow().querySelector('select').focus();
    } else if (event.target.closest('[data-remove-row]')) {
      event.target.closest('[data-row]').remove();
      refresh();
      form.querySelector('[data-add-row]').focus();
    } else if (event.target.closest('[data-toggle-sets]')) {
      const row = event.target.closest('[data-row]');
      clearRowError(row);
      setPerSet(row, !row.classList.contains('per-set'));
      refresh();
      (row.querySelector('[data-set] input') || row.querySelector('[name=sets]')).focus();
    } else if (event.target.closest('[data-add-set]')) {
      const row = event.target.closest('[data-row]');
      const lines = row.querySelectorAll('[data-set]');
      const prev = lines[lines.length - 1];
      const line = setLine(prev?.querySelector('[name=set_reps]').value ?? 10, prev?.querySelector('[name=set_weight]').value ?? 0);
      row.querySelector('[data-set-list]').append(line);
      numberSets(row);
      refresh();
      line.querySelector('input').focus();
    } else if (event.target.closest('[data-remove-set]')) {
      const row = event.target.closest('[data-row]');
      event.target.closest('[data-set]').remove();
      numberSets(row);
      refresh();
      row.querySelector('[data-add-set]').focus();
    } else if (event.target.closest('[data-copy-last]')) {
      copyLast(event.target.closest('[data-row]'));
    }
  });
  form.addEventListener('input', (event) => {
    const row = event.target.closest('[data-row]');
    if (row) {
      clearRowError(row);
      if (event.target.matches('select')) showLast(row);
    } else if (event.target.name) {
      setFieldError(form, event.target.name, '');
    }
    refresh();
  });

  // Warn before leaving with unsaved changes.
  let saving = false;
  // Assigned (not added) so a re-render after a failed save replaces the old handler.
  window.onbeforeunload = (event) => {
    if (!saving && form.isConnected && snapshot(form) !== initial) { event.preventDefault(); event.returnValue = ''; }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(form, '');
    const values = readForm(form);
    if (!validate(form, values)) {
      setMessage(form, 'Please fix the highlighted fields.');
      return;
    }
    setBusy(form, true, workout ? 'Saving…' : 'Creating…');
    try {
      const saved = workout ? await saveChanges(workout, values) : await createWorkout(toCreatePayload(values));
      saving = true;
      setFlash(workout ? `“${saved.name}” saved.` : `“${saved.name}” created.`);
      location.href = 'workouts.html';
    } catch (error) {
      setBusy(form, false);
      setMessage(form, describeSaveError(error));
      if (workout) {
        // Some edits may have been saved before the failure: reload what the server has now.
        try {
          const fresh = await getWorkout(workout.id);
          renderForm(box, { exercises, workout: fresh, history, preselect: null });
          setMessage(box.querySelector('form'), `${describeSaveError(error)} The form now shows what was saved.`);
        } catch { /* keep the form as it is */ }
      }
    }
  });
}

// ---------- reading, validating, saving ----------

function readSets(row) {
  return [...row.querySelectorAll('[data-set]')].map((line) => {
    const reps = line.querySelector('[name=set_reps]').value.trim();
    const weight = line.querySelector('[name=set_weight]').value.trim();
    return { line, reps: reps === '' ? NaN : Number(reps), weight: weight === '' ? 0 : Number(weight) };
  });
}

function readRow(row) {
  const val = (name) => row.querySelector(`[name="${name}"]`).value.trim();
  const base = {
    itemId: row.dataset.itemId ? Number(row.dataset.itemId) : null,
    exercise_id: Number(val('exercise_id')),
  };
  if (row.classList.contains('per-set')) {
    const sets = readSets(row);
    return { ...base, set_details: sets.map(({ reps, weight }) => ({ reps, weight })), setLines: sets.map((s) => s.line) };
  }
  return {
    ...base,
    sets: val('sets') === '' ? NaN : Number(val('sets')),
    reps: val('reps') === '' ? NaN : Number(val('reps')),
    weight: val('weight') === '' ? 0 : Number(val('weight')),
  };
}


function readForm(form) {
  return {
    name: form.elements.name.value.trim(),
    date: form.elements.date.value,
    duration: form.elements.duration.value.trim(),
    rows: [...form.querySelectorAll('[data-row]')].map((row) => ({ row, ...readRow(row) })),
  };
}

function validate(form, values) {
  let ok = true;
  const fail = (name, message) => { setFieldError(form, name, message); ok = false; };
  ['name', 'date', 'duration'].forEach((name) => setFieldError(form, name, ''));
  if (!values.name) fail('name', 'Enter a workout name.');
  else if (values.name.length > LIMITS.name) fail('name', `Use ${LIMITS.name} characters or fewer.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) fail('date', 'Choose a date.');
  if (values.duration !== '' && !(/^\d+$/.test(values.duration) && Number(values.duration) <= LIMITS.duration)) {
    fail('duration', `Enter whole minutes from 0 to ${LIMITS.duration}, or leave it empty.`);
  }
  for (const r of values.rows) {
    clearRowError(r.row);
    if (r.set_details) {
      const bad = r.set_details.map((d, i) => (Number.isInteger(d.reps) && d.reps >= 1 && d.reps <= LIMITS.reps && Number.isFinite(d.weight) && d.weight >= 0 && d.weight <= LIMITS.weight ? null : i)).filter((i) => i !== null);
      if (bad.length || !r.set_details.length) {
        ok = false;
        bad.forEach((i) => r.setLines[i].querySelectorAll('input').forEach((input) => input.setAttribute('aria-invalid', 'true')));
        const box = r.row.querySelector('[data-row-error]');
        box.textContent = r.set_details.length ? `Check set ${bad.map((i) => i + 1).join(', ')}: reps 1–${LIMITS.reps} (whole number), weight 0–${LIMITS.weight} kg` : 'Add at least one set.';
        box.hidden = false;
      }
      continue;
    }
    const problems = [];
    if (!Number.isInteger(r.sets) || r.sets < 1 || r.sets > LIMITS.sets) problems.push(['sets', `Sets: 1–${LIMITS.sets}`]);
    if (!Number.isInteger(r.reps) || r.reps < 1 || r.reps > LIMITS.reps) problems.push(['reps', `Reps: 1–${LIMITS.reps}`]);
    if (!Number.isFinite(r.weight) || r.weight < 0 || r.weight > LIMITS.weight) problems.push(['weight', `Weight: 0–${LIMITS.weight} kg`]);
    if (problems.length) {
      ok = false;
      problems.forEach(([name]) => r.row.querySelector(`[name="${name}"]`).setAttribute('aria-invalid', 'true'));
      const box = r.row.querySelector('[data-row-error]');
      box.textContent = `${problems.map(([, m]) => m).join(' · ')} (whole numbers for sets and reps)`;
      box.hidden = false;
    }
  }
  const firstInvalid = form.querySelector('[aria-invalid="true"]');
  firstInvalid?.focus();
  return ok;
}

const itemPayload = (r) => (r.set_details
  ? { exercise_id: r.exercise_id, set_details: r.set_details }
  : { exercise_id: r.exercise_id, sets: r.sets, reps: r.reps, weight: r.weight });

const sameSets = (a = [], b = []) => a.length === b.length && a.every((d, i) => d.reps === b[i].reps && Number(d.weight) === b[i].weight);

function toCreatePayload(values) {
  return {
    name: values.name,
    date: values.date,
    duration: values.duration === '' ? null : Number(values.duration),
    exercises: values.rows.map(itemPayload),
  };
}

/** Send only what changed: workout fields, removed / changed / new exercises. */
async function saveChanges(workout, values) {
  const changes = {};
  if (values.name !== workout.name) changes.name = values.name;
  if (values.date !== workout.date) changes.date = values.date;
  const duration = values.duration === '' ? null : Number(values.duration);
  if (duration !== workout.duration) changes.duration = duration;
  if (Object.keys(changes).length) await updateWorkout(workout.id, changes);

  const original = new Map(workout.exercises.map((x) => [x.id, x]));
  const kept = new Set();
  const toAdd = [];
  const toUpdate = [];
  for (const r of values.rows) {
    const before = r.itemId !== null ? original.get(r.itemId) : null;
    if (!before || before.exercise_id !== r.exercise_id) { toAdd.push(r); continue; } // exercise swapped -> replace
    kept.add(before.id);
    if (r.set_details) {
      if (!sameSets(before.set_details, r.set_details)) toUpdate.push([before.id, { set_details: r.set_details }]);
      continue;
    }
    const diff = {};
    for (const k of ['sets', 'reps', 'weight']) if (Number(before[k]) !== r[k]) diff[k] = r[k];
    // Going back from individual sets: send all three so the server drops the old sets.
    if (before.set_details?.length) Object.assign(diff, { sets: r.sets, reps: r.reps, weight: r.weight });
    if (Object.keys(diff).length) toUpdate.push([before.id, diff]);
  }
  for (const item of workout.exercises) if (!kept.has(item.id)) await removeWorkoutExercise(workout.id, item.id);
  for (const [itemId, diff] of toUpdate) await updateWorkoutExercise(workout.id, itemId, diff);
  for (const r of toAdd) await addWorkoutExercise(workout.id, itemPayload(r));
  return { ...workout, name: values.name };
}

function describeSaveError(error) {
  if (error instanceof ApiError && error.status === 404) return 'This workout or one of its exercises no longer exists.';
  return describeError(error);
}

// ---------- small UI helpers ----------

function groupExercises(list) {
  const map = new Map();
  for (const e of [...list].sort((a, b) => a.muscle_group.localeCompare(b.muscle_group) || a.name.localeCompare(b.name))) {
    if (!map.has(e.muscle_group)) map.set(e.muscle_group, []);
    map.get(e.muscle_group).push(e);
  }
  return [...map];
}

const capitalize = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

/** Serialized form contents, to detect unsaved changes. */
const snapshot = (form) => JSON.stringify([...new FormData(form)].concat([...form.querySelectorAll('[data-row]')].map((r) => `${r.dataset.itemId || 'new'}:${r.classList.contains('per-set')}`)));

function setFieldError(form, name, message) {
  const input = form.elements[name];
  const box = form.querySelector(`[data-error-for="${name}"]`);
  if (input) message ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
  if (box) { box.textContent = message; box.hidden = !message; }
}

function clearRowError(row) {
  row.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  const box = row.querySelector('[data-row-error]');
  box.textContent = '';
  box.hidden = true;
}

function setMessage(form, message) {
  const box = form.querySelector('[data-form-message]');
  box.textContent = message;
  box.hidden = !message;
  if (message) box.scrollIntoView({ block: 'nearest' });
}

function setBusy(form, busy, label) {
  const button = form.querySelector('[type="submit"]');
  form.setAttribute('aria-busy', String(busy));
  for (const el of form.elements) el.disabled = busy;
  // Rows with individual sets keep their single sets / reps / weight fields off.
  if (!busy) form.querySelectorAll('.per-set [name=sets], .per-set [name=reps], .per-set [name=weight]').forEach((el) => { el.disabled = true; });
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.textContent = busy ? label : button.dataset.label;
}
