// "Mark complete" and "Delete" for a workout, shared by the list and detail pages.
// Each asks the user first and resolves with the result, or null if cancelled/failed
// (errors are shown as a toast).

import { describeAuthError } from '../services/auth.js';
import { completeWorkout, deleteWorkout } from '../services/workouts.js';
import { openDialog, confirmDialog, toast } from './dialog.js';

/** Ask for an optional duration, then complete. Resolves with the updated workout or null. */
export async function completeWithDialog(workout) {
  const values = await openDialog({
    title: 'Mark workout as completed?',
    message: `“${workout.name}” will move to your workout history.`,
    bodyHtml: `<label class="field">Duration (minutes, optional)<input name="duration" type="number" inputmode="numeric" min="0" max="1440" step="1" value="${workout.duration ?? ''}"></label>`,
    confirmLabel: 'Mark completed',
    validate: ({ duration }) => (duration === '' || (/^\d+$/.test(duration) && Number(duration) <= 1440) ? '' : 'Enter whole minutes between 0 and 1440, or leave it empty.'),
  });
  if (!values) return null;
  try {
    const updated = await completeWorkout(workout.id, values.duration === '' ? undefined : Number(values.duration));
    toast(`“${workout.name}” marked as completed.`);
    return updated;
  } catch (error) {
    toast(describeAuthError(error).message);
    return null;
  }
}

/** Confirm, then delete. Resolves true when deleted. */
export async function deleteWithConfirm(workout) {
  const ok = await confirmDialog({
    title: 'Delete workout?',
    message: `“${workout.name}” and its recorded exercises will be deleted. This cannot be undone.`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return false;
  try {
    await deleteWorkout(workout.id);
    return true;
  } catch (error) {
    toast(describeAuthError(error).message);
    return false;
  }
}
