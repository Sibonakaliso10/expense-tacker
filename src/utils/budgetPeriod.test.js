import { describe, expect, it } from 'vitest';
import {
  getBudgetPeriodDaysLeft,
  filterTransactionsByBudgetPeriod,
  getBudgetPeriod,
  getBudgetPeriodFromStartKey,
  getPreviousBudgetPeriod,
  isDateInBudgetPeriod,
  toDateKey,
} from './budgetPeriod';

describe('budgetPeriod', () => {
  it('formats local date keys without UTC drift', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('uses calendar month when reset day is 1', () => {
    const period = getBudgetPeriod(1, new Date(2026, 2, 15));
    expect(period.startKey).toBe('2026-03-01');
    expect(period.endKey).toBe('2026-04-01');
  });

  it('keeps date-only references on their stated local calendar day', () => {
    const period = getBudgetPeriod(1, '2026-08-01');
    expect(period.startKey).toBe('2026-08-01');
    expect(period.endKey).toBe('2026-09-01');
  });

  it('builds a history period from its configured reset-day key', () => {
    const period = getBudgetPeriodFromStartKey('2026-07-25');
    expect(period.startKey).toBe('2026-07-25');
    expect(period.endKey).toBe('2026-08-25');
  });

  it('starts from reset day when current date is on/after it', () => {
    const period = getBudgetPeriod(25, new Date(2026, 2, 26));
    expect(period.startKey).toBe('2026-03-25');
    expect(period.endKey).toBe('2026-04-25');
  });

  it('uses previous month start when before reset day', () => {
    const period = getBudgetPeriod(25, new Date(2026, 2, 10));
    expect(period.startKey).toBe('2026-02-25');
    expect(period.endKey).toBe('2026-03-25');
  });

  it('gets the preceding period using the configured reset day', () => {
    const period = getPreviousBudgetPeriod(25, new Date(2026, 2, 10));
    expect(period.startKey).toBe('2026-01-25');
    expect(period.endKey).toBe('2026-02-25');
  });

  it('counts today through the end of the current period inclusively', () => {
    expect(getBudgetPeriodDaysLeft(25, new Date(2026, 2, 10))).toBe(15);
  });

  it('filters transactions inside the period only', () => {
    const txs = [
      { id: 1, date: '2026-02-20' },
      { id: 2, date: '2026-02-25' },
      { id: 3, date: '2026-03-10' },
      { id: 4, date: '2026-03-25' },
    ];
    const filtered = filterTransactionsByBudgetPeriod(txs, 25, new Date(2026, 2, 10));
    expect(filtered.map((t) => t.id)).toEqual([2, 3]);
  });

  it('checks inclusive start and exclusive end', () => {
    const period = getBudgetPeriod(1, new Date(2026, 0, 15));
    expect(isDateInBudgetPeriod('2026-01-01', period)).toBe(true);
    expect(isDateInBudgetPeriod('2026-01-31', period)).toBe(true);
    expect(isDateInBudgetPeriod('2026-02-01', period)).toBe(false);
  });
});
