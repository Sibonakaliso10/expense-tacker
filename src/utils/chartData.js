import { getBudgetPeriod, toDateKey } from './budgetPeriod';

const DAY_MS = 86_400_000;

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function getCategoryChanges(transactions, referenceDate = new Date()) {
  const thisMonthKey = toDateKey(referenceDate).slice(0, 7);
  const lastMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
  const lastMonthKey = toDateKey(lastMonth).slice(0, 7);
  const totals = new Map();

  (transactions || []).forEach((transaction) => {
    const category = transaction.category || 'Other';
    const amount = Number(transaction.amount || 0);
    if (!Number.isFinite(amount)) return;

    const categoryTotals = totals.get(category) || { current: 0, previous: 0 };
    const monthKey = transaction.date?.slice(0, 7);
    if (monthKey === thisMonthKey) categoryTotals.current += amount;
    if (monthKey === lastMonthKey) categoryTotals.previous += amount;
    totals.set(category, categoryTotals);
  });

  return Array.from(totals, ([category, values]) => ({
    category,
    current: values.current,
    previous: values.previous,
    change: values.current - values.previous,
  }))
    .filter((entry) => entry.change !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.category.localeCompare(b.category));
}

export function getMonthComparison(transactions, referenceDate = new Date()) {
  const thisMonthKey = toDateKey(referenceDate).slice(0, 7);
  const lastMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
  const lastMonthKey = toDateKey(lastMonth).slice(0, 7);
  const totals = new Map();

  (transactions || []).forEach((transaction) => {
    const category = transaction.category || 'Other';
    const amount = Number(transaction.amount || 0);
    if (!Number.isFinite(amount)) return;

    const monthKey = transaction.date?.slice(0, 7);
    if (monthKey !== thisMonthKey && monthKey !== lastMonthKey) return;

    const categoryTotals = totals.get(category) || { thisMonth: 0, lastMonth: 0 };
    if (monthKey === thisMonthKey) categoryTotals.thisMonth += amount;
    if (monthKey === lastMonthKey) categoryTotals.lastMonth += amount;
    totals.set(category, categoryTotals);
  });

  return Array.from(totals, ([category, values]) => ({ category, ...values }))
    .sort((a, b) => Math.max(b.thisMonth, b.lastMonth) - Math.max(a.thisMonth, a.lastMonth));
}

export function buildDailySpendData(
  transactions,
  {
    startDate,
    endDate,
    monthlyBudget = null,
    budgetResetDay = 1,
    referenceDate = new Date(),
  }
) {
  if (!startDate || !endDate || startDate > endDate) return [];

  const totals = new Map();
  (transactions || []).forEach((transaction) => {
    if (!transaction?.date || transaction.date < startDate || transaction.date > endDate) return;
    const amount = Number(transaction.amount || 0);
    if (!Number.isFinite(amount)) return;
    totals.set(transaction.date, (totals.get(transaction.date) || 0) + amount);
  });

  const period = getBudgetPeriod(budgetResetDay, referenceDate);
  const periodDays = Math.round(
    (Date.UTC(
      period.endExclusive.getFullYear(),
      period.endExclusive.getMonth(),
      period.endExclusive.getDate()
    ) -
      Date.UTC(
        period.startInclusive.getFullYear(),
        period.startInclusive.getMonth(),
        period.startInclusive.getDate()
      )) / DAY_MS
  );
  const dailyPace = Number(monthlyBudget) > 0 && periodDays > 0
    ? Number(monthlyBudget) / periodDays
    : null;
  const todayKey = toDateKey(referenceDate);
  const rows = [];

  for (let date = parseDateKey(startDate); toDateKey(date) <= endDate; date.setDate(date.getDate() + 1)) {
    const dateKey = toDateKey(date);
    rows.push({
      date: dateKey,
      total: totals.get(dateKey) || 0,
      budgetPace: dailyPace != null && dateKey >= period.startKey && dateKey < period.endKey
        ? dailyPace
        : null,
      isToday: dateKey === todayKey,
    });
  }

  return rows;
}

export function buildCategorySpendData(transactions) {
  const totals = new Map();
  (transactions || []).forEach((transaction) => {
    const category = transaction.category || 'Other';
    const amount = Number(transaction.amount || 0);
    if (!Number.isFinite(amount)) return;
    totals.set(category, (totals.get(category) || 0) + amount);
  });

  const totalSpent = Array.from(totals.values()).reduce((sum, amount) => sum + amount, 0);
  return Array.from(totals, ([category, total]) => ({
    category,
    total,
    share: totalSpent > 0 ? (total / totalSpent) * 100 : 0,
  })).sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}
