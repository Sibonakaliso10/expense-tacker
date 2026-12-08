import { describe, expect, it } from 'vitest';
import {
  summarizeCategoryChanges,
  summarizeUnassignedExpenses,
} from './overview';

describe('overview summaries', () => {
  it('returns the largest category changes by absolute difference', () => {
    const changes = summarizeCategoryChanges(
      [
        { category: 'Groceries', amount: 706 },
        { category: 'Transport', amount: 40 },
      ],
      [
        { category: 'Groceries', amount: 286 },
        { category: 'Transport', amount: 200 },
        { category: 'Rent', amount: 120 },
      ],
      2
    );

    expect(changes).toEqual([
      { category: 'Groceries', current: 706, previous: 286, change: 420 },
      { category: 'Transport', current: 40, previous: 200, change: -160 },
    ]);
  });

  it('summarizes only expenses without an account', () => {
    expect(summarizeUnassignedExpenses([
      { account_id: null, amount: '12.50' },
      { account_id: '', amount: 8 },
      { account_id: 'account-1', amount: 100 },
    ])).toEqual({ count: 2, amount: 20.5 });
  });
});
