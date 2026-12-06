// Weight tracking (weight.html): log body weight for a day, see the trend as a
// line chart and every entry in a history list with the change between entries.

import { ApiError } from '../services/api.js';
import { describeError } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import { logWeight, deleteWeight, weightHistory, parseKg, WEIGHT_LIMITS } from '../services/weight.js';
import { renderLineChart } from '../components/line-chart.js';
import { esc, formatDate, formatNumber, todayIso } from '../components/format.js';
import { confirmDialog, toast } from '../components/dialog.js';

const RANGES = [{ days: 30, label: '30 days' }, { days: 90, label: '90 days' }, { days: 365, label: '1 year' }];
const LIST_PREVIEW = 15;
const kg = (n) => `${formatNumber(n)} kg`;
const signedKg = (n) => (Math.abs(n) < 0.05 ? '±0 kg' : `${n > 0 ? '+' : '−'}${formatNumber(Math.abs(n))} kg`);

export function mountWeight(root) {
  let days = RANGES[0].days;
  let entries = null; // newest first: [{ id, weight_kg, date }]
  let showAll = false;

  root.innerHTML = `
    <div class="feature-heading">
      <h1>Weight tracking</h1>
      <p>Log your body weight and follow the trend over time.</p>
    </div>
    <div data-weight aria-live="polite">${loadingHtml('Loading weight history…')}</div>`;
  const box = root.querySelector('[data-weight]');

  function errorText(error) {
    if (error instanceof ApiError && error.status === 404) return 'The backend does not have the weight endpoints yet. Connect it to a backend that includes /api/weight.';
    return describeError(error);
  }

  async function load() {
    box.setAttribute('aria-busy', 'true');
    try {
      entries = await weightHistory(days);
      draw();
    } catch (error) {
      box.innerHTML = `<section class="feature-panel">${errorHtml(errorText(error))}</section>`;
    } finally {
      box.setAttribute('aria-busy', 'false');
    }
  }

  function draw() {
    const today = todayIso();
    box.innerHTML = `
      <div class="metric-grid" data-summary></div>
      <div class="weight-layout">
        <section class="feature-panel">
          <h2>Log weight</h2>
          <form class="weight-form" data-weight-form novalidate>
            <p class="water-status" data-status role="status"></p>
            <div class="weight-fields">
              <label class="field">Weight (kg)
                <input name="weight" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 72.4" required aria-describedby="weight-error">
                <small class="field-error" id="weight-error" data-error-for="weight" hidden></small>
              </label>
              <label class="field">Date
                <input name="date" type="date" value="${today}" max="${today}" required aria-describedby="date-error date-hint">
                <small class="field-error" id="date-error" data-error-for="date" hidden></small>
              </label>
            </div>
            <p class="field-hint" id="date-hint" data-date-hint>One entry per day. Logging a day again replaces its weight.</p>
            <button type="submit" class="primary-action">Save weight</button>
          </form>
        </section>
        <section class="feature-panel">
          <div class="panel-heading">
            <h2>Weight trend</h2>
            <div class="range-toggle" role="group" aria-label="Time range">
              ${RANGES.map((r) => `<button type="button" class="small-button" data-range="${r.days}" aria-pressed="${r.days === days}">${r.label}</button>`).join('')}
            </div>
          </div>
          <div data-chart></div>
        </section>
      </div>
      <section class="feature-panel">
        <h2>History</h2>
        <div data-list></div>
      </section>`;
    refresh();
    updateDateHint();
  }

  /** Redraw everything that depends on `entries`. */
  function refresh() {
    box.querySelector('[data-summary]').innerHTML = summaryHtml();
    drawChart();
    box.querySelector('[data-list]').innerHTML = listHtml();
  }

  function rangeLabel() {
    return RANGES.find((r) => r.days === days).label.replace(/^1 year$/, 'the last year').replace(/^(\d+ days)$/, 'the last $1');
  }

  function summaryHtml() {
    const latest = entries[0];
    if (!latest) {
      return `<div class="metric"><span>Latest weight</span><strong>Not recorded</strong><small>No entries in ${esc(rangeLabel())}</small></div>
        <div class="metric"><span>Change</span><strong>—</strong><small>Log two days to see a change</small></div>
        <div class="metric"><span>Range</span><strong>—</strong><small>Lowest – highest</small></div>`;
    }
    const oldest = entries[entries.length - 1];
    const values = entries.map((e) => e.weight_kg);
    const change = entries.length > 1
      ? `<strong>${esc(signedKg(latest.weight_kg - oldest.weight_kg))}</strong><small>Since ${esc(formatDate(oldest.date, { year: false }))} (${entries.length} entries)</small>`
      : '<strong>—</strong><small>Log another day to see a change</small>';
    return `<div class="metric"><span>Latest weight</span><strong>${kg(latest.weight_kg)}</strong><small>${esc(formatDate(latest.date, { weekday: true }))}</small></div>
      <div class="metric"><span>Change in ${esc(rangeLabel().replace(/^the /, ''))}</span>${change}</div>
      <div class="metric"><span>Range</span><strong>${Math.min(...values) === Math.max(...values) ? kg(values[0]) : `${kg(Math.min(...values))} – ${kg(Math.max(...values))}`}</strong><small>Lowest – highest in ${esc(rangeLabel())}</small></div>`;
  }

  function drawChart() {
    const target = box.querySelector('[data-chart]');
    if (!entries.length) {
      target.innerHTML = `<p class="empty-state">No weight logged in ${esc(rangeLabel())}. Add an entry to start your trend.</p>`;
      return;
    }
    const points = [...entries].reverse().map((e) => ({ x: e.date, y: e.weight_kg }));
    renderLineChart(target, points, {
      label: `Body weight in kilograms over ${rangeLabel()}`,
      formatValue: kg,
      formatX: (iso) => formatDate(iso, { year: days > 90 }),
    });
    if (entries.length === 1) target.insertAdjacentHTML('beforeend', '<p class="field-hint">Log another day to draw a trend line.</p>');
  }

  function listHtml() {
    if (!entries.length) return '<p class="empty-state">Your weight entries will be listed here.</p>';
    const shown = showAll ? entries : entries.slice(0, LIST_PREVIEW);
    const rows = shown.map((e, i) => {
      const prev = entries[i + 1];
      const diff = prev ? e.weight_kg - prev.weight_kg : null;
      return `<tr>
        <td data-label="Date">${esc(formatDate(e.date, { weekday: true }))}</td>
        <td data-label="Weight" class="num">${kg(e.weight_kg)}</td>
        <td data-label="Change" class="num">${diff === null ? '—' : `<span class="weight-change" data-trend="${diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : 'same'}">${esc(signedKg(diff))}</span>`}</td>
        <td class="row-actions-cell"><div class="row-actions"><button type="button" class="small-button danger-link" data-remove-weight="${e.id}" aria-label="Remove ${kg(e.weight_kg)} on ${esc(formatDate(e.date))}">Remove</button></div></td>
      </tr>`;
    }).join('');
    return `<div class="table-scroll"><table class="workout-table detail-table">
      <thead><tr><th>Date</th><th class="num">Weight</th><th class="num">Change since previous entry</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    ${entries.length > LIST_PREVIEW ? `<button type="button" class="small-button load-more" data-toggle-list>${showAll ? 'Show fewer' : `Show all ${entries.length} entries`}</button>` : ''}`;
  }

  /** Warn when the chosen date already has an entry (the backend will replace it). */
  function updateDateHint() {
    const form = box.querySelector('[data-weight-form]');
    const hint = box.querySelector('[data-date-hint]');
    if (!form) return;
    const existing = entries.find((e) => e.date === form.elements.date.value);
    hint.textContent = existing
      ? `You already logged ${kg(existing.weight_kg)} on this day. Saving updates it.`
      : 'One entry per day. Logging a day again replaces its weight.';
    hint.classList.toggle('is-warning', Boolean(existing));
    form.querySelector('button[type=submit]').textContent = existing ? 'Update weight' : 'Save weight';
  }

  function fieldError(form, name, message) {
    const input = form.elements[name];
    const error = form.querySelector(`[data-error-for="${name}"]`);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message || '';
    error.hidden = !message;
    return !message;
  }

  function setStatus(text, isError = false) {
    const el = box.querySelector('[data-status]');
    el.textContent = text;
    el.classList.toggle('is-error', isError);
  }

  box.addEventListener('input', (event) => {
    if (event.target.name === 'date') updateDateHint();
  });

  box.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const weight = parseKg(form.elements.weight.value);
    const date = form.elements.date.value;
    const okWeight = fieldError(form, 'weight', weight === null ? `Enter your weight in kg, from ${WEIGHT_LIMITS.min} to ${WEIGHT_LIMITS.max}, with at most one decimal.` : '');
    const okDate = fieldError(form, 'date', !/^\d{4}-\d{2}-\d{2}$/.test(date) ? 'Choose a date.' : date > todayIso() ? 'The date cannot be in the future.' : '');
    if (!okWeight) { form.elements.weight.focus(); return; }
    if (!okDate) { form.elements.date.focus(); return; }

    const replacing = entries.some((e) => e.date === date);
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    setStatus('Saving…');
    try {
      await logWeight(weight, date);
      entries = await weightHistory(days);
      refresh();
      form.elements.weight.value = '';
      updateDateHint();
      setStatus(`${replacing ? 'Updated' : 'Saved'} ${kg(weight)} for ${formatDate(date, { year: false })}.`);
    } catch (error) {
      setStatus(errorText(error), true);
    } finally {
      button.disabled = false;
    }
  });

  box.addEventListener('click', async (event) => {
    if (event.target.closest('[data-retry]')) { load(); return; }
    const remove = event.target.closest('[data-remove-weight]');
    if (remove) {
      const entry = entries.find((e) => String(e.id) === remove.dataset.removeWeight);
      if (!entry || !(await confirmDialog({ title: 'Remove this weight?', message: `${kg(entry.weight_kg)} on ${formatDate(entry.date, { weekday: true })} will be removed.`, confirmLabel: 'Remove', danger: true }))) return;
      try {
        await deleteWeight(entry.id);
        toast(`Removed ${kg(entry.weight_kg)} on ${formatDate(entry.date, { year: false })}.`);
      } catch (error) {
        toast(error instanceof ApiError && error.status === 404 ? 'Could not remove it: the entry is already gone, or the backend is older than this app.' : errorText(error));
      }
      try {
        entries = await weightHistory(days);
        refresh();
        updateDateHint();
      } catch { /* keep the list as it was */ }
      return;
    }
    if (event.target.closest('[data-toggle-list]')) {
      showAll = !showAll;
      box.querySelector('[data-list]').innerHTML = listHtml();
      box.querySelector('[data-toggle-list]').focus();
      return;
    }
    const range = event.target.closest('[data-range]');
    if (!range || Number(range.dataset.range) === days) return;
    days = Number(range.dataset.range);
    showAll = false;
    box.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(b === range)));
    const chart = box.querySelector('[data-chart]');
    chart.setAttribute('aria-busy', 'true');
    try {
      entries = await weightHistory(days);
      refresh();
      updateDateHint();
    } catch (error) {
      chart.innerHTML = errorHtml(errorText(error));
    } finally {
      chart.setAttribute('aria-busy', 'false');
    }
  });

  load();
}
