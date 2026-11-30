// Dashboard (index.html): today's workout, weekly gym sessions, water progress,
// current weight, and recent workouts. Each card loads on its own, so one
// failing request does not blank the whole page.

import { currentUser } from '../services/guard.js';
import { describeAuthError } from '../services/auth.js';
import { loadTodaysWorkout, loadWeeklyGym, loadWater, loadWeight, loadRecentWorkouts } from '../services/dashboard.js';
import { esc, todayIso, formatDate, formatMinutes, formatNumber, statusBadge, sampleBadge } from '../components/format.js';

const CARDS = [
  { id: 'today', title: 'Today’s workout', load: () => loadTodaysWorkout(todayIso()), render: todayCard },
  { id: 'gym', title: 'Gym sessions this week', load: loadWeeklyGym, render: gymCard },
  { id: 'water', title: 'Water today', load: loadWater, render: waterCard },
  { id: 'weight', title: 'Current weight', load: loadWeight, render: weightCard },
];

export function mountDashboard(root) {
  root.innerHTML = `
    <div class="feature-heading">
      <h1 data-greeting>Your activity</h1>
      <p>${esc(formatDate(todayIso(), { weekday: true }))}</p>
    </div>
    <div class="metric-grid dashboard-cards">
      ${CARDS.map((c) => `<article class="metric dash-card" data-card="${c.id}" aria-busy="true"><span class="dash-card-title">${esc(c.title)}</span><div class="dash-card-body">${loadingBody()}</div></article>`).join('')}
    </div>
    <section class="feature-panel" data-card="recent" aria-busy="true">
      <div class="panel-heading"><h2>Recent workouts</h2><a href="history.html">View all history</a></div>
      <div class="dash-card-body">${loadingBody()}</div>
    </section>`;

  currentUser.then((user) => {
    if (user?.first_name) root.querySelector('[data-greeting]').textContent = `Your activity, ${user.first_name}`;
  });

  for (const card of CARDS) fill(root, card.id, card.load, card.render);
  fill(root, 'recent', () => loadRecentWorkouts(5), recentTable);

  root.addEventListener('click', (event) => {
    const retry = event.target.closest('[data-retry]');
    if (!retry) return;
    const id = retry.dataset.retry;
    const card = CARDS.find((c) => c.id === id);
    if (card) fill(root, id, card.load, card.render);
    else if (id === 'recent') fill(root, 'recent', () => loadRecentWorkouts(5), recentTable);
  });
}

async function fill(root, id, load, render) {
  const box = root.querySelector(`[data-card="${id}"]`);
  const body = box.querySelector('.dash-card-body');
  box.setAttribute('aria-busy', 'true');
  body.innerHTML = loadingBody();
  try {
    const { data, placeholder } = await load();
    body.innerHTML = render(data) + (placeholder ? `<p class="dash-sample">${sampleBadge()} Placeholder until the backend endpoint is ready.</p>` : '');
    box.classList.toggle('is-sample', placeholder);
  } catch (error) {
    body.innerHTML = `<p class="dash-error" role="alert">${esc(describeAuthError(error).message)}</p><button type="button" class="small-button" data-retry="${id}">Try again</button>`;
  } finally {
    box.setAttribute('aria-busy', 'false');
  }
}

const loadingBody = () => '<p class="dash-loading">Loading…</p>';

function todayCard(workout) {
  if (!workout) {
    return `<strong>Nothing planned</strong><small>No workout is scheduled for today.</small><a class="primary-action" href="workout-form.html">Plan a workout</a>`;
  }
  const parts = [`${workout.exercises.length} exercise${workout.exercises.length === 1 ? '' : 's'}`];
  if (workout.duration) parts.push(formatMinutes(workout.duration));
  return `<strong>${esc(workout.name)}</strong><small>${statusBadge(workout.status)} ${esc(parts.join(' · '))}</small><a class="primary-action" href="workout-detail.html?id=${encodeURIComponent(workout.id)}">View workout</a>`;
}

function gymCard(stats) {
  return `<strong>${stats.sessions} session${stats.sessions === 1 ? '' : 's'}</strong><small>${esc(formatMinutes(stats.total_minutes, '0 min'))} in the gym since ${esc(formatDate(stats.week_start, { weekday: true, year: false }))}</small><a class="primary-action" href="gym-sessions.html">Gym sessions</a>`;
}

function waterCard({ amountMl, goalMl }) {
  const pct = goalMl ? Math.round((amountMl / goalMl) * 100) : 0;
  return `<strong>${formatNumber(amountMl, 0)} ml</strong><progress value="${Math.min(amountMl, goalMl)}" max="${goalMl}" aria-label="Water progress">${pct}%</progress><small>${pct}% of ${formatNumber(goalMl, 0)} ml goal</small><a class="primary-action" href="water.html">Add water</a>`;
}

function weightCard(entry) {
  if (!entry) return '<strong>Not recorded</strong><small>Log your weight to see it here.</small><a class="primary-action" href="weight.html">Record weight</a>';
  const change = typeof entry.changeKg === 'number' && entry.changeKg !== 0
    ? ` · ${entry.changeKg > 0 ? '+' : '−'}${formatNumber(Math.abs(entry.changeKg))} kg since last entry`
    : '';
  return `<strong>${formatNumber(entry.valueKg)} kg</strong><small>Recorded ${esc(formatDate(entry.date, { year: false }))}${esc(change)}</small><a class="primary-action" href="weight.html">Record weight</a>`;
}

function recentTable(workouts) {
  if (!workouts.length) return '<p class="empty-state">No completed workouts yet. Finished workouts will show up here.</p>';
  const rows = workouts.map((w) => `<tr>
      <td>${esc(formatDate(w.date))}</td>
      <td><a href="workout-detail.html?id=${encodeURIComponent(w.id)}&from=history">${esc(w.name)}</a></td>
      <td>${esc(formatMinutes(w.duration))}</td>
      <td>${w.exercise_count}</td>
      <td>${w.total_volume ? `${formatNumber(w.total_volume, 0)} kg` : '—'}</td>
    </tr>`).join('');
  return `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Workout</th><th>Duration</th><th>Exercises</th><th>Volume</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
