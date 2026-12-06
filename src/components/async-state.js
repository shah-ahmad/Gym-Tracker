// Loading / success / error / empty states for anything loaded from the API.
//
//   loadInto(box, {
//     load:   () => workoutHistory(20),          // returns a promise
//     render: (data) => '<table>…</table>',      // success HTML
//     isEmpty: (data) => !data.length,           // optional
//     empty:  'No workouts yet.',                // optional, shown when isEmpty
//     loading: 'Loading history…',
//   });
//
// While loading the box gets aria-busy="true" and a loading line; on failure it
// shows the error message and a "Try again" button that runs the same load again.

import { esc } from './format.js';
import { describeError } from '../services/errors.js';

export const loadingHtml = (text = 'Loading…') => `<p class="dash-loading" role="status">${esc(text)}</p>`;

/** Error message, plus a "Try again" button when retry is true. */
export const errorHtml = (message, { retry = true } = {}) =>
  `<p class="dash-error" role="alert">${esc(message)}</p>${retry ? '<button type="button" class="small-button" data-retry>Try again</button>' : ''}`;

/** Empty state; html is trusted markup (may contain links). */
export const emptyHtml = (html) => `<p class="empty-state">${html}</p>`;

/**
 * Load data into a container and keep it in the right state.
 * Resolves with the data on success, or null on failure (the error is shown in the box).
 */
export async function loadInto(box, { load, render, isEmpty, empty, loading = 'Loading…', keepContent = false, onError }) {
  box.setAttribute('aria-busy', 'true');
  if (!keepContent) box.innerHTML = loadingHtml(loading);
  try {
    const data = await load();
    box.innerHTML = isEmpty?.(data) && empty ? emptyHtml(empty) : render(data);
    return data;
  } catch (error) {
    box.innerHTML = onError?.(error) ?? errorHtml(describeError(error));
    const retry = box.querySelector('[data-retry]');
    retry?.addEventListener('click', () => loadInto(box, { load, render, isEmpty, empty, loading, keepContent: false, onError }), { once: true });
    return null;
  } finally {
    box.setAttribute('aria-busy', 'false');
  }
}
