import { describe, expect, it } from 'vitest';
import {
  buildCategorySpendData,
  buildDailySpendData,
  getCategoryChanges,
  getMonthComparison,
} from './chartData';

describe('chartData', () => {
  const referenceDate = new Date(2026, 10, 20, 12);

  it('ranks category headlines by the absolute month-over-month change', () => {
    const transactions = [
      { category: 'Groceries', date: '2026-10-10', amount: 286 },
      { category: 'Groceries', date: '2026-11-10', amount: 706 },
      { category: 'Transport', date: '2026-10-10', amount: 250 },
      { category: 'Transport', date: '2026-11-10', amount: 100 },
      { category: 'Dining', date: '2026-10-10', amount: 90 },
      { category: 'Dining', date: '2026-11-10', amount: 90 },
    ];

    expect(getCategoryChanges(transactions, referenceDate)).toEqual([
      { category: 'Groceries', current: 706, previous: 286, change: 420 },
      { category: 'Transport', current: 100, previous: 250, change: -150 },
    ]);
  });

  it('builds a grouped calendar-month comparison', () => {
    const transactions = [
      { category: 'Groceries', date: '2026-10-10', amount: 286 },
      { category: 'Groceries', date: '2026-11-10', amount: 706 },
    ];

    expect(getMonthComparison(transactions, referenceDate)).toEqual([
      { category: 'Groceries', thisMonth: 706, lastMonth: 286 },
    ]);
  });

  it('fills daily values and applies budget pace only inside the reset-day period', () => {
    const rows = buildDailySpendData(
      [{ category: 'Groceries', date: '2026-11-19', amount: 7 }],
      {
        startDate: '2026-11-19',
        endDate: '2026-11-20',
        monthlyBudget: 300,
        budgetResetDay: 1,
        referenceDate,
      }
    );

    expect(rows).toEqual([
      { date: '2026-11-19', total: 7, budgetPace: 10, isToday: false },
      { date: '2026-11-20', total: 0, budgetPace: 10, isToday: true },
    ]);
  });

  it('uses the configured reset day to find the active period for budget pace', () => {
    const rows = buildDailySpendData([], {
      startDate: '2026-11-24',
      endDate: '2026-11-25',
      monthlyBudget: 310,
      budgetResetDay: 25,
      referenceDate,
    });

    expect(rows.map((row) => row.budgetPace)).toEqual([10, null]);
  });

  it('ranks category spending and calculates each share of the total', () => {
    expect(buildCategorySpendData([
      { category: 'Transport', amount: 200 },
      { category: 'Groceries', amount: 300 },
    ])).toEqual([
      { category: 'Groceries', total: 300, share: 60 },
      { category: 'Transport', total: 200, share: 40 },
    ]);
  });
});
