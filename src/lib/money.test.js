import { describe, expect, it } from 'vitest';
import { formatMoney, getCurrencySymbol } from './money';

describe('formatMoney', () => {
  it('formats positive amounts with the SpendWise currency prefix', () => {
    expect(formatMoney(1234.5)).toBe('E 1,234.50');
  });

  it('places the minus sign before the currency prefix', () => {
    expect(formatMoney(-1234.5)).toBe('-E 1,234.50');
  });

  it('formats the selected currency while preserving the SZL display', () => {
    expect(formatMoney(1234.5, 'USD')).toBe('$1,234.50');
    expect(formatMoney(1234.5, 'SZL')).toBe('E 1,234.50');
    expect(getCurrencySymbol('SZL')).toBe('E');
    expect(getCurrencySymbol('USD')).toBe('$');
  });

  it('supports whole-number formatting for chart axes', () => {
    expect(formatMoney(1234.5, 'USD', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })).toBe('$1,235');
  });

  it('formats invalid values as zero', () => {
    expect(formatMoney('not a number')).toBe('E 0.00');
  });
});
