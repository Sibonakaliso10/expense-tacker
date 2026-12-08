export function summarizeCategoryChanges(currentTransactions, previousTransactions, limit = 3) {
  const totalsByCategory = new Map();

  const addAmounts = (transactions, field) => {
    for (const transaction of transactions || []) {
      const category = transaction.category || 'Other';
      const amount = Number(transaction.amount);
      const safeAmount = Number.isFinite(amount) ? amount : 0;
      const totals = totalsByCategory.get(category) || { current: 0, previous: 0 };
      totals[field] += safeAmount;
      totalsByCategory.set(category, totals);
    }
  };

  addAmounts(currentTransactions, 'current');
  addAmounts(previousTransactions, 'previous');

  return [...totalsByCategory.entries()]
    .map(([category, totals]) => ({
      category,
      current: totals.current,
      previous: totals.previous,
      change: totals.current - totals.previous,
    }))
    .filter((item) => item.change !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.category.localeCompare(b.category))
    .slice(0, Math.max(0, limit));
}

export function summarizeUnassignedExpenses(transactions) {
  return (transactions || []).reduce(
    (summary, transaction) => {
      if (transaction.account_id) return summary;
      const amount = Number(transaction.amount);
      summary.count += 1;
      summary.amount += Number.isFinite(amount) ? amount : 0;
      return summary;
    },
    { count: 0, amount: 0 }
  );
}
