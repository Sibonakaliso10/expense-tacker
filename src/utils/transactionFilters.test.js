import { describe, expect, it } from 'vitest';
import { filterTransactions } from './transactionFilters';

describe('filterTransactions', () => {
  const referenceDate = new Date(2026, 10, 17);
  const transactions = [
    { id: 'oct', date: '2026-10-31', category: 'Groceries', account_id: 'cash', description: 'Market' },
    { id: 'nov', date: '2026-11-01', category: 'Groceries', account_id: null, description: '' },
    { id: 'mid', date: '2026-11-13', category: 'Transport', account_id: 'bank', description: 'Bus fare' },
    { id: 'dec', date: '2026-12-01', category: 'Groceries', account_id: 'cash', description: 'Store' },
  ];

  it('uses the calendar month by default and supports the previous month', () => {
    expect(
      filterTransactions(transactions, { referenceDate }).map(({ id }) => id)
    ).toEqual(['nov', 'mid']);

    expect(
      filterTransactions(transactions, {
        period: 'last-month',
        referenceDate,
      }).map(({ id }) => id)
    ).toEqual(['oct']);
  });

  it('applies inclusive custom dates with category, account, unassigned, and search filters', () => {
    expect(
      filterTransactions(transactions, {
        period: 'custom',
        from: '2026-11-01',
        to: '2026-11-13',
        category: 'Groceries',
        unassigned: true,
        search: 'groceries',
        accounts: [{ id: 'bank', name: 'Main bank' }],
        referenceDate,
      }).map(({ id }) => id)
    ).toEqual(['nov']);

    expect(
      filterTransactions(transactions, {
        period: 'custom',
        from: '2026-11-13',
        to: '2026-11-13',
        accountId: 'bank',
        search: 'main bank',
        accounts: [{ id: 'bank', name: 'Main bank' }],
        referenceDate,
      }).map(({ id }) => id)
    ).toEqual(['mid']);
  });
});
