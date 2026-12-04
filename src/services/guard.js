// Protects the app pages: import this FIRST from any page that needs a login.
//
// - No valid (or an expired) token -> redirect to Login, with ?next= set so the
//   user comes back to this page after logging in. The page itself never renders.
// - The token is also checked with the backend (GET /api/users/me). If the
//   backend rejects it (401/403), the user is logged out and sent to Login.
// - Any later API call that gets 401 does the same (see onUnauthorized in api.js).
// - Any [data-logout] button logs the user out.
// - Logging out in another tab logs this tab out too.

import { isAuthenticated, logout, fetchCurrentUser } from './auth.js';
import { ApiError, TOKEN_KEY, onUnauthorized } from './api.js';

const currentPage = location.pathname.split('/').pop() || 'index.html';

function goToLogin(reason) {
  const query = new URLSearchParams({ next: currentPage });
  if (reason) query.set('reason', reason);
  location.replace(`login.html?${query}`);
}

if (!isAuthenticated()) {
  document.documentElement.style.visibility = 'hidden';
  goToLogin();
  // Stop the page script that imported this module from running.
  await new Promise(() => {});
}

// Any API call that comes back 401 (token expired while the page was open) ends the session.
let leaving = false;
onUnauthorized(() => {
  if (leaving) return;
  leaving = true;
  logout();
  goToLogin('expired');
});

/** The logged-in user's profile ({ id, email, first_name, ... }), or null if it could not be loaded. */
export const currentUser = fetchCurrentUser().catch((error) => {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    logout();
    goToLogin('expired');
  }
  // Network errors: keep the page usable; the next API call will report them.
  return null;
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('[data-logout]')) return;
  event.preventDefault();
  logout();
  location.replace('login.html?reason=logout');
});

window.addEventListener('storage', (event) => {
  if ((event.key === TOKEN_KEY || event.key === null) && !isAuthenticated()) goToLogin('logout');
});
