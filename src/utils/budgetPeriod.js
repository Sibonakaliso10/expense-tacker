// Budget period helpers.
// resetDay 1 = calendar month (1st → next 1st).
// resetDay 25 = period from the 25th through the day before the next 25th.

function clampResetDay(resetDay) {
  const day = Number(resetDay);
  if (!Number.isFinite(day)) return 1;
  return Math.min(28, Math.max(1, Math.floor(day)));
}

/** Local YYYY-MM-DD (avoids UTC shift from toISOString). */
export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the current budget period for a reset day.
 * startInclusive / endExclusive are Date objects at local midnight.
 * endExclusive is the start of the next period (not included).
 */
export function getBudgetPeriod(resetDay = 1, referenceDate = new Date()) {
  const day = clampResetDay(resetDay);
  const ref = new Date(referenceDate);
  ref.setHours(12, 0, 0, 0);

  const year = ref.getFullYear();
  const month = ref.getMonth();
  const date = ref.getDate();

  const startInclusive =
    date >= day
      ? new Date(year, month, day)
      : new Date(year, month - 1, day);

  startInclusive.setHours(0, 0, 0, 0);

  const endExclusive = new Date(
    startInclusive.getFullYear(),
    startInclusive.getMonth() + 1,
    day
  );
  endExclusive.setHours(0, 0, 0, 0);

  return {
    startInclusive,
    endExclusive,
    startKey: toDateKey(startInclusive),
    endKey: toDateKey(endExclusive),
  };
}

export function isDateInBudgetPeriod(dateStr, period) {
  if (!dateStr || !period) return false;
  return dateStr >= period.startKey && dateStr < period.endKey;
}

export function filterTransactionsByBudgetPeriod(transactions, resetDay, referenceDate) {
  const period = getBudgetPeriod(resetDay, referenceDate);
  return (transactions || []).filter((t) => isDateInBudgetPeriod(t.date, period));
}

export function formatBudgetPeriodLabel(resetDay = 1, referenceDate = new Date()) {
  const { startInclusive, endExclusive } = getBudgetPeriod(resetDay, referenceDate);
  const lastDay = new Date(endExclusive);
  lastDay.setDate(lastDay.getDate() - 1);

  const fmt = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  });

  return `${fmt.format(startInclusive)} – ${fmt.format(lastDay)}`;
}
