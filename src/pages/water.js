// Water tracking (water.html): today's amount against a daily goal, quick-add
// buttons, a custom amount, today's entries and the daily totals history.

import { ApiError } from '../services/api.js';
import { describeError } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import {
  addWater, deleteWater, waterToday, waterHistory, parseMl, getWaterGoal,
  AMOUNT_LIMITS, GOAL_LIMITS, QUICK_ADD_ML,
} from '../services/water.js';
import { esc, formatDate, formatNumber, todayIso } from '../components/format.js';
import { confirmDialog } from '../components/dialog.js';
import { fetchGoals, saveGoals } from '../services/goals.js';

const RANGES = [7, 14, 30];
const ml = (n) => `${formatNumber(n, 0)} ml`;
const percent = (amount, goal) => (goal ? Math.round((amount / goal) * 100) : 0);

/** "2026-12-03" shifted by `days` (negative = earlier), as YYYY-MM-DD. */
function shiftIso(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Entry time in the user's clock. The backend sends UTC, sometimes without a zone suffix. */
function entryTime(createdAt) {
  const text = String(createdAt ?? '');
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function mountWater(root) {
  let goal = getWaterGoal();
  let today = null; //    { date, total_ml, entries }
  let history = null; //  [{ date, total_ml }]
  let days = RANGES[0];
  let busy = false;

  root.innerHTML = `
    <div class="feature-heading">
      <h1>Water tracking</h1>
      <p>Log what you drink and keep an eye on your daily goal.</p>
    </div>
    <div data-water aria-live="polite">${loadingHtml('Loading water intake…')}</div>`;
  const box = root.querySelector('[data-water]');

  function errorText(error) {
    if (error instanceof ApiError && error.status === 404) return 'The backend does not have the water endpoints yet. Connect it to a backend that includes /api/water.';
    return describeError(error);
  }

  async function load() {
    box.setAttribute('aria-busy', 'true');
    try {
      let goals;
      [today, history, goals] = await Promise.all([waterToday(), waterHistory(days), fetchGoals().catch(() => null)]);
      if (goals) goal = goals.daily_water_ml;
      draw();
    } catch (error) {
      box.innerHTML = `<section class="feature-panel">${errorHtml(errorText(error))}</section>`;
    } finally {
      box.setAttribute('aria-busy', 'false');
    }
  }

  function draw() {
    box.innerHTML = `
      <div class="metric-grid" data-summary>${summaryHtml()}</div>
      <div class="water-layout">
        <section class="feature-panel">
          <h2>Add water</h2>
          <p class="water-status" data-status role="status"></p>
          <div class="quick-add" role="group" aria-label="Quick add">
            ${QUICK_ADD_ML.map((n) => `<button type="button" class="quick-add-button" data-add="${n}"><span aria-hidden="true">+</span>${ml(n)}</button>`).join('')}
          </div>
          <form class="inline-form" data-custom-form novalidate>
            <label class="field">Other amount (ml)
              <input name="amount" type="number" inputmode="numeric" min="${AMOUNT_LIMITS.min}" max="${AMOUNT_LIMITS.max}" step="1" placeholder="e.g. 400" required aria-describedby="amount-error">
              <small class="field-error" id="amount-error" data-error-for="amount" hidden></small>
            </label>
            <button type="submit" class="primary-action">Add</button>
          </form>
        </section>
        <section class="feature-panel">
          <h2>Daily goal</h2>
          <form class="inline-form" data-goal-form novalidate>
            <label class="field">Goal (ml per day)
              <input name="goal" type="number" inputmode="numeric" min="${GOAL_LIMITS.min}" max="${GOAL_LIMITS.max}" step="1" value="${goal}" required aria-describedby="goal-error goal-hint">
              <small class="field-error" id="goal-error" data-error-for="goal" hidden></small>
            </label>
            <button type="submit" class="small-button">Save goal</button>
          </form>
          <p class="field-hint" id="goal-hint">Between ${ml(GOAL_LIMITS.min)} and ${ml(GOAL_LIMITS.max)}. Saved to your account.</p>
        </section>
      </div>
      <section class="feature-panel">
        <h2>Today’s entries</h2>
        <div data-entries>${entriesHtml()}</div>
      </section>
      <section class="feature-panel">
        <div class="panel-heading">
          <h2>History</h2>
          <div class="range-toggle" role="group" aria-label="History range">
            ${RANGES.map((n) => `<button type="button" class="small-button" data-range="${n}" aria-pressed="${n === days}">${n} days</button>`).join('')}
          </div>
        </div>
        <div data-history>${historyHtml()}</div>
      </section>`;
  }

  function summaryHtml() {
    const total = today.total_ml;
    const left = goal - total;
    const pct = percent(total, goal);
    return `
      <div class="metric water-today">
        <span>Today</span><strong>${ml(total)}</strong>
        <progress value="${Math.min(total, goal)}" max="${goal}" aria-label="Water progress">${pct}%</progress>
        <small>${pct}% of your daily goal</small>
      </div>
      <div class="metric"><span>Daily goal</span><strong>${ml(goal)}</strong><small>${esc(formatDate(today.date, { weekday: true }))}</small></div>
      <div class="metric"><span>Remaining</span><strong>${left > 0 ? ml(left) : 'Goal reached'}</strong><small>${left > 0 ? `About ${Math.ceil(left / 250)} more glass${Math.ceil(left / 250) === 1 ? '' : 'es'} of 250 ml` : `${ml(-left)} over your goal`}</small></div>`;
  }

  function entriesHtml() {
    if (!today.entries.length) return '<p class="empty-state">Nothing logged today yet. Use a quick-add button above.</p>';
    const rows = [...today.entries].reverse().map((e) => `<tr><td data-label="Time">${esc(entryTime(e.created_at))}</td><td data-label="Amount" class="num">${ml(e.amount_ml)}</td><td class="row-actions-cell"><div class="row-actions"><button type="button" class="small-button danger-link" data-remove-water="${e.id}" aria-label="Remove ${ml(e.amount_ml)} logged at ${esc(entryTime(e.created_at))}">Remove</button></div></td></tr>`).join('');
    return `<div class="table-scroll"><table class="workout-table detail-table">
      <thead><tr><th>Time</th><th class="num">Amount</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th>Total (${today.entries.length} entr${today.entries.length === 1 ? 'y' : 'ies'})</th><td class="num" data-label="Total">${ml(today.total_ml)}</td><td></td></tr></tfoot>
    </table></div>`;
  }

  function historyHtml() {
    const end = today?.date || todayIso();
    const totals = new Map(history.map((d) => [String(d.date).slice(0, 10), d.total_ml]));
    const list = Array.from({ length: days }, (_, i) => {
      const date = shiftIso(end, -i);
      return { date, total: totals.get(date) ?? 0 };
    });
    const logged = list.filter((d) => d.total > 0);
    const met = list.filter((d) => d.total >= goal).length;
    const average = logged.length ? logged.reduce((n, d) => n + d.total, 0) / logged.length : 0;
    const rows = list.map((d) => {
      const pct = percent(d.total, goal);
      return `<tr${d.date === end ? ' class="is-today"' : ''}>
        <td data-label="Day">${esc(formatDate(d.date, { weekday: true, year: false }))}${d.date === end ? ' <small>(today)</small>' : ''}</td>
        <td data-label="Total" class="num">${d.total ? ml(d.total) : '—'}</td>
        <td data-label="Of goal"><div class="water-bar-cell"><span class="water-bar" style="--fill:${Math.min(pct, 100)}%" aria-hidden="true"></span><span class="water-pct">${pct}%</span></div></td>
        <td data-label="Status">${d.total >= goal ? '<span class="status-badge" data-status="completed">Goal met</span>' : ''}</td>
      </tr>`;
    }).join('');
    return `<p class="field-hint">Goal met on ${met} of ${days} days · average ${ml(Math.round(average))} on days you logged water. Percentages use your current goal.</p>
      <div class="table-scroll"><table class="workout-table detail-table water-history">
        <thead><tr><th>Day</th><th class="num">Total</th><th>Of goal</th><th><span class="visually-hidden">Status</span></th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
  }

  function setStatus(text, isError = false) {
    const el = box.querySelector('[data-status]');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-error', isError);
  }

  function fieldError(form, name, message) {
    const input = form.elements[name];
    const error = form.querySelector(`[data-error-for="${name}"]`);
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message || '';
    error.hidden = !message;
    if (message) input.focus();
  }

  async function add(amount) {
    if (busy) return;
    busy = true;
    const controls = box.querySelectorAll('[data-add], [data-custom-form] button');
    controls.forEach((b) => { b.disabled = true; });
    setStatus(`Adding ${ml(amount)}…`);
    try {
      await addWater(amount);
      [today, history] = await Promise.all([waterToday(), waterHistory(days)]);
      box.querySelector('[data-summary]').innerHTML = summaryHtml();
      box.querySelector('[data-entries]').innerHTML = entriesHtml();
      box.querySelector('[data-history]').innerHTML = historyHtml();
      setStatus(`Added ${ml(amount)}.`);
      return true;
    } catch (error) {
      setStatus(errorText(error), true);
      return false;
    } finally {
      busy = false;
      controls.forEach((b) => { b.disabled = false; });
    }
  }

  box.addEventListener('click', async (event) => {
    if (event.target.closest('[data-retry]')) { load(); return; }
    const quick = event.target.closest('[data-add]');
    if (quick) { add(Number(quick.dataset.add)); return; }
    const remove = event.target.closest('[data-remove-water]');
    if (remove && !busy) {
      const entry = today.entries.find((e) => String(e.id) === remove.dataset.removeWater);
      if (!entry || !(await confirmDialog({ title: 'Remove this drink?', message: `${ml(entry.amount_ml)} logged at ${entryTime(entry.created_at)} will be removed from today.`, confirmLabel: 'Remove', danger: true }))) return;
      busy = true;
      try {
        await deleteWater(entry.id);
        setStatus(`Removed ${ml(entry.amount_ml)}.`);
      } catch (error) {
        setStatus(error instanceof ApiError && error.status === 404 ? 'Could not remove it: the entry is already gone, or the backend is older than this app.' : errorText(error), true);
      } finally {
        busy = false;
      }
      try {
        [today, history] = await Promise.all([waterToday(), waterHistory(days)]);
        box.querySelector('[data-summary]').innerHTML = summaryHtml();
        box.querySelector('[data-entries]').innerHTML = entriesHtml();
        box.querySelector('[data-history]').innerHTML = historyHtml();
      } catch { /* keep the old numbers; the status line explains */ }
      return;
    }
    const range = event.target.closest('[data-range]');
    if (range && Number(range.dataset.range) !== days) {
      days = Number(range.dataset.range);
      box.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(b === range)));
      const target = box.querySelector('[data-history]');
      target.setAttribute('aria-busy', 'true');
      try {
        history = await waterHistory(days);
        target.innerHTML = historyHtml();
      } catch (error) {
        target.innerHTML = errorHtml(errorText(error));
      } finally {
        target.setAttribute('aria-busy', 'false');
      }
    }
  });

  box.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.matches('[data-custom-form]')) {
      const amount = parseMl(form.elements.amount.value, AMOUNT_LIMITS);
      fieldError(form, 'amount', amount === null ? `Enter a whole number from ${AMOUNT_LIMITS.min} to ${formatNumber(AMOUNT_LIMITS.max, 0)} ml.` : '');
      if (amount !== null && await add(amount)) form.reset();
    } else if (form.matches('[data-goal-form]')) {
      const value = parseMl(form.elements.goal.value, GOAL_LIMITS);
      fieldError(form, 'goal', value === null ? `Enter a whole number from ${formatNumber(GOAL_LIMITS.min, 0)} to ${formatNumber(GOAL_LIMITS.max, 0)} ml.` : '');
      if (value === null) return;
      const button = form.querySelector('button[type=submit]');
      button.disabled = true;
      try {
        const { savedTo } = await saveGoals({ daily_water_ml: value });
        goal = value;
        box.querySelector('[data-summary]').innerHTML = summaryHtml();
        box.querySelector('[data-history]').innerHTML = historyHtml();
        setStatus(`Daily goal set to ${ml(value)}${savedTo === 'browser' ? ' (saved in this browser: the backend has no goals endpoint yet)' : ''}.`);
      } catch (error) {
        setStatus(describeError(error), true);
      } finally {
        button.disabled = false;
      }
    }
  });

  load();
}
