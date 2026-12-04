// Gym sessions (gym-sessions.html): check in when you arrive, check out when you leave.
// Uses /api/gym (check-in, check-out, current, weekly, history), so the dashboard's
// "Gym sessions this week" card shows the same numbers.

import { describeError } from '../services/errors.js';
import { loadingHtml, errorHtml } from '../components/async-state.js';
import { toast } from '../components/dialog.js';
import { checkIn, checkOut, currentSession, gymHistory, weeklyGymStats } from '../services/gym.js';
import { listWorkouts } from '../services/workouts.js';
import { esc, todayIso, formatDate, formatMinutes } from '../components/format.js';

const HISTORY_LIMIT = 20;
/** Session times are UTC; SQLite drops the offset, so add Z when it is missing. */
const utc = (iso) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
const timeOf = (iso) => utc(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const elapsed = (iso) => {
  const s = Math.max(0, Math.floor((Date.now() - utc(iso).getTime()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function mountGymSessions(root) {
  root.innerHTML = `
    <div class="feature-heading">
      <h1>Gym sessions</h1>
      <p>Check in when you arrive and check out when you leave to track your time at the gym.</p>
    </div>
    <div data-gym aria-live="polite">${loadingHtml('Loading your sessions…')}</div>`;
  const box = root.querySelector('[data-gym]');
  let timer = null;
  let state = null;

  async function load() {
    box.setAttribute('aria-busy', 'true');
    try {
      const [current, weekly, history, planned] = await Promise.all([
        currentSession(), weeklyGymStats(), gymHistory(HISTORY_LIMIT), listWorkouts({ status: 'planned', limit: 50 }),
      ]);
      state = { current, weekly, history: history.filter((s) => s.check_out), today: planned.find((w) => w.date === todayIso()) || null };
      draw();
    } catch (error) {
      box.innerHTML = errorHtml(describeError(error));
    } finally {
      box.setAttribute('aria-busy', 'false');
    }
  }

  function draw() {
    clearInterval(timer);
    const { current, weekly, history, today } = state;
    const avg = history.length ? history.reduce((n, s) => n + (s.duration || 0), 0) / history.length : null;
    box.innerHTML = `
      <section class="feature-panel checkin-panel" data-status="${current ? 'in' : 'out'}">
        ${current ? `
          <p class="checkin-label">Checked in at ${esc(timeOf(current.check_in))}</p>
          <p class="checkin-timer" data-timer aria-label="Time at the gym">${elapsed(current.check_in)}</p>
          <div class="checkin-actions">
            <button type="button" class="primary-action" data-checkout>Check out</button>
            ${today ? `<a class="small-button" href="workout-detail.html?id=${encodeURIComponent(today.id)}">Open today’s workout: ${esc(today.name)}</a>` : '<a class="small-button" href="workout-form.html">Plan a workout</a>'}
          </div>` : `
          <p class="checkin-label">You are not checked in.</p>
          <div class="checkin-actions">
            <button type="button" class="primary-action" data-checkin>Check in now</button>
            ${today ? `<span class="field-hint">Today’s workout: <a href="workout-detail.html?id=${encodeURIComponent(today.id)}">${esc(today.name)}</a></span>` : ''}
          </div>`}
      </section>
      <div class="metric-grid">
        <div class="metric"><span>Sessions this week</span><strong>${weekly.sessions}</strong><small>Since ${esc(formatDate(weekly.week_start, { weekday: true, year: false }))}</small></div>
        <div class="metric"><span>Time this week</span><strong>${esc(formatMinutes(weekly.total_minutes, '0 min'))}</strong><small>Completed sessions</small></div>
        <div class="metric"><span>Average session</span><strong>${avg === null ? '—' : esc(formatMinutes(avg))}</strong><small>Last ${history.length || 0} sessions</small></div>
      </div>
      <section class="feature-panel">
        <h2>Recent sessions</h2>
        ${history.length ? `<div class="table-scroll"><table class="workout-table">
          <thead><tr><th>Date</th><th>Checked in</th><th>Checked out</th><th class="num">Time</th></tr></thead>
          <tbody>${history.map((s) => `<tr>
            <td class="workout-name">${esc(formatDate(toLocalIso(s.check_in), { weekday: true }))}</td>
            <td data-label="Checked in">${esc(timeOf(s.check_in))}</td>
            <td data-label="Checked out">${esc(timeOf(s.check_out))}</td>
            <td data-label="Time" class="num">${esc(formatMinutes(s.duration))}</td>
          </tr>`).join('')}</tbody>
        </table></div>` : '<p class="empty-state">No finished sessions yet. Check in when you get to the gym and check out when you leave.</p>'}
      </section>`;
    if (current) {
      timer = setInterval(() => {
        const el = box.querySelector('[data-timer]');
        if (!el) return clearInterval(timer);
        el.textContent = elapsed(current.check_in);
      }, 1000);
    }
  }

  box.addEventListener('click', async (event) => {
    if (event.target.closest('[data-retry]')) return load();
    const button = event.target.closest('[data-checkin], [data-checkout]');
    if (!button) return;
    const leaving = button.hasAttribute('data-checkout');
    button.disabled = true;
    try {
      const session = await (leaving ? checkOut() : checkIn());
      toast(leaving ? `Checked out after ${formatMinutes(session.duration, '0 min')}.` : 'Checked in. Have a good workout!');
      await load();
    } catch (error) {
      toast(describeError(error));
      button.disabled = false;
    }
  });

  load();
}

/** Local calendar date of a timestamp (sessions are stored in UTC). */
function toLocalIso(iso) {
  const d = utc(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
