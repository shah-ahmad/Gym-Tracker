// Sample values for dashboard cards whose backend endpoints do not exist yet.
// Delete an entry once its card reads real data (see ENDPOINTS_READY in dashboard.js).

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const PLACEHOLDERS = {
  // Today's water intake vs. daily goal, in millilitres.
  water: { amountMl: 1250, goalMl: 3000 },
  // Most recent body-weight entry and the change since the one before it, in kg.
  weight: { valueKg: 72.4, date: daysAgo(2), changeKg: -0.6 },
};
