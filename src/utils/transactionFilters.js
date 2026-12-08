function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function filterTransactions(
  transactions,
  {
    period = 'this-month',
    from = '',
    to = '',
    category = '',
    accountId = '',
    unassigned = false,
    search = '',
    accounts = [],
    referenceDate = new Date(),
  } = {}
) {
  const thisMonthStart = toDateKey(
    new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1)
  );
  const nextMonthStart = toDateKey(
    new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 1)
  );
  const previousMonthStart = toDateKey(
    new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1)
  );
  const accountNames = Object.fromEntries(
    accounts.map((account) => [account.id, account.name])
  );
  const normalizedSearch = search.trim().toLowerCase();

  return (transactions || []).filter((transaction) => {
    const transactionDate = transaction.date || '';
    const matchesPeriod = period === 'custom'
      ? (!from || transactionDate >= from) && (!to || transactionDate <= to)
      : period === 'last-month'
        ? transactionDate >= previousMonthStart &&
          transactionDate < thisMonthStart
        : transactionDate >= thisMonthStart &&
          transactionDate < nextMonthStart;
    const searchableText = [
      transaction.description,
      transaction.category,
      accountNames[transaction.account_id],
    ].filter(Boolean).join(' ').toLowerCase();

    return matchesPeriod &&
      (!normalizedSearch || searchableText.includes(normalizedSearch)) &&
      (!category || transaction.category === category) &&
      (!accountId || transaction.account_id === accountId) &&
      (!unassigned || !transaction.account_id);
  });
}
