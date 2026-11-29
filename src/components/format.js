// Small display helpers shared by the API-driven pages.

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Local date as YYYY-MM-DD (matches the backend's `date` fields). */
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "2026-11-30" -> "30 Nov 2026" (or "Mon, 30 Nov" with { weekday: true, year: false }). */
export function formatDate(iso, { weekday = false, year = true } = {}) {
  if (!iso) return '—';
  const date = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleDateString(undefined, {
    weekday: weekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
  });
}

/** Minutes -> "45 min" / "1 h 5 min". null/undefined -> fallback. */
export function formatMinutes(minutes, fallback = '—') {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) return fallback;
  const m = Math.round(Number(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

export const formatNumber = (n, digits = 1) => Number(n).toLocaleString(undefined, { maximumFractionDigits: digits });

/** Kilograms with unit; 0 kg is shown as bodyweight. */
export const formatWeight = (kg) => (Number(kg) === 0 ? 'Bodyweight' : `${formatNumber(kg)} kg`);

export const STATUS_LABELS = { planned: 'Planned', completed: 'Completed' };

/** Coloured pill for a workout status. */
export const statusBadge = (status) => `<span class="status-badge" data-status="${esc(status)}">${esc(STATUS_LABELS[status] || status)}</span>`;

/** "Sample data" pill for cards that still use placeholders. */
export const sampleBadge = () => '<span class="sample-badge" title="Placeholder until the backend endpoint is ready">Sample data</span>';
