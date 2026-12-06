// Shared helpers for the login and register forms:
// per-field error messages, a form-level alert, and a busy submit button.

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Show (or clear, with an empty message) the error under one field. */
export function setFieldError(form, name, message) {
  const input = form.elements[name];
  if (!input) return;
  const error = form.querySelector(`[data-error-for="${name}"]`);
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    if (error) { error.textContent = message; error.hidden = false; }
  } else {
    input.removeAttribute('aria-invalid');
    if (error) { error.textContent = ''; error.hidden = true; }
  }
}

/** Show field errors from an object { name: message }. Clears all others. Returns true if any. */
export function showFieldErrors(form, errors) {
  for (const el of form.querySelectorAll('[data-error-for]')) setFieldError(form, el.dataset.errorFor, '');
  const names = Object.keys(errors).filter((name) => errors[name]);
  for (const name of names) setFieldError(form, name, errors[name]);
  if (names.length) form.elements[names[0]]?.focus();
  return names.length > 0;
}

/** Show a message above the form. type: 'error' | 'success' | 'info'. Empty message hides it. */
export function setFormMessage(form, message, type = 'error') {
  const box = form.querySelector('[data-form-message]');
  if (!box) return;
  box.textContent = message || '';
  box.dataset.type = type;
  box.hidden = !message;
}

/** Disable the form while a request runs and show a busy label on the submit button. */
export function setBusy(form, busy, busyLabel) {
  const button = form.querySelector('[type="submit"]');
  form.setAttribute('aria-busy', String(busy));
  for (const el of form.elements) el.disabled = busy;
  if (button) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.textContent = busy ? busyLabel : button.dataset.label;
  }
}

/** Clear a field's error as soon as the user edits it. */
export function clearErrorsOnInput(form) {
  form.addEventListener('input', (event) => {
    if (event.target.name) setFieldError(form, event.target.name, '');
  });
}
