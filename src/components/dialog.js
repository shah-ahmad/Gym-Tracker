// Accessible <dialog> helpers and a toast message, styled by app.css (.app-dialog, .app-toast).

import { esc } from './format.js';

/**
 * Show a modal and resolve with the submitted form values (object), or null if cancelled.
 *   bodyHtml: extra HTML inside the form (inputs need a name attribute)
 *   validate(values) -> error message string, or '' when valid
 */
export function openDialog({ title, message = '', bodyHtml = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, validate }) {
  document.querySelector('dialog.app-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog';
  dialog.setAttribute('aria-labelledby', 'app-dialog-title');
  dialog.innerHTML = `
    <form method="dialog" novalidate>
      <div class="dialog-heading"><h2 id="app-dialog-title">${esc(title)}</h2></div>
      ${message ? `<p>${esc(message)}</p>` : ''}
      ${bodyHtml}
      <p class="dash-error" data-dialog-error role="alert" hidden></p>
      <div class="action-row dialog-actions">
        <button type="submit" class="primary-action${danger ? ' danger-action' : ''}" value="confirm">${esc(confirmLabel)}</button>
        <button type="button" class="small-button" data-dialog-cancel>${esc(cancelLabel)}</button>
      </div>
    </form>`;
  document.body.append(dialog);

  return new Promise((resolve) => {
    const form = dialog.querySelector('form');
    const errorBox = dialog.querySelector('[data-dialog-error]');
    let result = null;
    form.addEventListener('submit', (event) => {
      const values = Object.fromEntries(new FormData(form));
      const problem = validate?.(values) || '';
      if (problem) {
        event.preventDefault();
        errorBox.textContent = problem;
        errorBox.hidden = false;
        return;
      }
      result = values;
    });
    dialog.querySelector('[data-dialog-cancel]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    dialog.showModal();
    (dialog.querySelector('input, select, textarea') || dialog.querySelector('[type=submit]')).focus();
  });
}

/** Yes/no confirmation. Resolves true when confirmed. */
export async function confirmDialog(options) {
  return (await openDialog(options)) !== null;
}

const FLASH_KEY = 'gym-tracker-flash';

/** Remember a message to show as a toast on the next page (e.g. after saving and redirecting). */
export function setFlash(message) {
  try { sessionStorage.setItem(FLASH_KEY, message); } catch { /* storage blocked: skip the message */ }
}

/** Show (and clear) a message left by setFlash() on the previous page. */
export function showFlash() {
  try {
    const message = sessionStorage.getItem(FLASH_KEY);
    if (message) { sessionStorage.removeItem(FLASH_KEY); toast(message); }
  } catch { /* ignore */ }
}

let toastTimer;
/** Short status message at the bottom of the screen. */
export function toast(message) {
  let box = document.querySelector('.app-toast');
  if (!box) {
    box = document.createElement('div');
    box.className = 'app-toast';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  box.textContent = message;
  box.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('visible'), 4000);
}
