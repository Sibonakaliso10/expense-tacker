export function calculateAccountTotals(
  accounts = [],
  incomeEntries = [],
  transactions = [],
  goalContributions = []
) {
  const totals = Object.fromEntries(
    accounts.map((account) => [
      account.id,
      {
        income: 0,
        expenses: 0,
        savings: 0,
        balance: Number(account.opening_balance || 0),
      },
    ])
  );

  for (const entry of incomeEntries) {
    if (!entry.account_id || !totals[entry.account_id]) continue;
    const amount = Number(entry.amount || 0);
    totals[entry.account_id].income += amount;
    totals[entry.account_id].balance += amount;
  }

  for (const transaction of transactions) {
    if (!transaction.account_id || !totals[transaction.account_id]) continue;
    const amount = Number(transaction.amount || 0);
    totals[transaction.account_id].expenses += amount;
    totals[transaction.account_id].balance -= amount;
  }

  for (const contribution of goalContributions) {
    if (!contribution.account_id || !totals[contribution.account_id]) continue;
    const amount = Number(contribution.amount || 0);
    totals[contribution.account_id].savings += amount;
    totals[contribution.account_id].balance -= amount;
  }

  return totals;
}

export function calculateCombinedBalance(accounts, incomeEntries, transactions, goalContributions) {
  return (
    accounts.reduce((sum, account) => sum + Number(account.opening_balance || 0), 0) +
    incomeEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0) -
    transactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0) -
    goalContributions.reduce((sum, contribution) => sum + Number(contribution.amount || 0), 0)
  );
}
