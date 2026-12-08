import { describe, expect, it } from 'vitest';
import {
  calculateAccountTotals,
  calculateCombinedBalance,
} from './accountBalances';

describe('accountBalances', () => {
  it('deducts goal contributions from account balances without treating them as expenses', () => {
    const accounts = [
      { id: 'cash', opening_balance: 500 },
      { id: 'bank', opening_balance: 1000 },
    ];
    const incomeEntries = [{ account_id: 'bank', amount: 300 }];
    const transactions = [{ account_id: 'cash', amount: 50 }];
    const contributions = [{ account_id: 'bank', amount: 200 }];

    const totals = calculateAccountTotals(
      accounts,
      incomeEntries,
      transactions,
      contributions
    );

    expect(totals.cash).toMatchObject({ expenses: 50, savings: 0, balance: 450 });
    expect(totals.bank).toMatchObject({ expenses: 0, savings: 200, balance: 1100 });
    expect(calculateCombinedBalance(accounts, incomeEntries, transactions, contributions)).toBe(1550);
  });
});
