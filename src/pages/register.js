import { register, describeAuthError, isAuthenticated, safeNextPage } from '../services/auth.js';
import { EMAIL_PATTERN, showFieldErrors, setFormMessage, setBusy, clearErrorsOnInput } from '../components/auth-form.js';

const MIN_PASSWORD = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt only uses the first 72 bytes
const MAX_NAME = 100;

const params = new URLSearchParams(location.search);
const next = params.has('next') ? safeNextPage(params.get('next')) : null;

// Already logged in: nothing to do here.
if (isAuthenticated()) location.replace(next || 'index.html');

const form = document.querySelector('[data-form="register"]');
clearErrorsOnInput(form);

const loginLink = document.querySelector('[data-link="login"]');
if (loginLink && next) loginLink.search = `?next=${encodeURIComponent(next)}`;

function readForm() {
  return {
    firstName: form.elements.first_name.value.trim(),
    lastName: form.elements.last_name.value.trim(),
    email: form.elements.email.value.trim(),
    password: form.elements.password.value,
  };
}

function validate({ firstName, lastName, email, password }) {
  const errors = {};
  if (!firstName) errors.first_name = 'Enter your first name.';
  else if (firstName.length > MAX_NAME) errors.first_name = `Use ${MAX_NAME} characters or fewer.`;
  if (!lastName) errors.last_name = 'Enter your last name.';
  else if (lastName.length > MAX_NAME) errors.last_name = `Use ${MAX_NAME} characters or fewer.`;
  if (!email) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address, like name@example.com.';
  if (!password) errors.password = 'Enter a password.';
  else if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  else if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) errors.password = `Use ${MAX_PASSWORD_BYTES} characters or fewer.`;
  return errors;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormMessage(form, '');
  const values = readForm();
  if (showFieldErrors(form, validate(values))) {
    setFormMessage(form, 'Please fix the highlighted fields.');
    return;
  }

  setBusy(form, true, 'Creating account…');
  try {
    await register(values);
  } catch (error) {
    const { message, fields } = describeAuthError(error);
    setBusy(form, false);
    showFieldErrors(form, fields);
    setFormMessage(form, message);
    return;
  }
  // Account created: go to Login with a confirmation message.
  const query = new URLSearchParams({ registered: '1' });
  if (next) query.set('next', next);
  location.replace(`login.html?${query}`);
});
