import { login, describeAuthError, isAuthenticated, safeNextPage } from '../services/auth.js';
import { EMAIL_PATTERN, showFieldErrors, setFormMessage, setBusy, clearErrorsOnInput } from '../components/auth-form.js';

const params = new URLSearchParams(location.search);
const next = safeNextPage(params.get('next'));

// Already logged in: skip the form.
if (isAuthenticated()) location.replace(next);

const form = document.querySelector('[data-form="login"]');
clearErrorsOnInput(form);

// Carry ?next= over to the register link so new users come back here afterwards.
const registerLink = document.querySelector('[data-link="register"]');
if (registerLink && params.has('next')) registerLink.search = `?next=${encodeURIComponent(next)}`;

if (params.get('registered') === '1') setFormMessage(form, 'Account created. Log in to continue.', 'success');
else if (params.get('reason') === 'expired') setFormMessage(form, 'Your session has ended. Please log in again.', 'info');
else if (params.get('reason') === 'logout') setFormMessage(form, 'You have been logged out.', 'info');
else if (params.has('next')) setFormMessage(form, 'Please log in to continue.', 'info');

function validate({ email, password }) {
  const errors = {};
  if (!email) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address, like name@example.com.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormMessage(form, '');
  const values = { email: form.elements.email.value.trim(), password: form.elements.password.value };
  if (showFieldErrors(form, validate(values))) {
    setFormMessage(form, 'Please fix the highlighted fields.');
    return;
  }

  setBusy(form, true, 'Logging in…');
  try {
    await login(values);
  } catch (error) {
    const { message, fields } = describeAuthError(error);
    setBusy(form, false);
    showFieldErrors(form, fields);
    setFormMessage(form, message);
    form.elements.password.value = '';
    if (!Object.keys(fields).length) form.elements.password.focus();
    return;
  }
  location.replace(next);
});
