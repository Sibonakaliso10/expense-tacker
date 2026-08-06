import { describe, expect, it } from 'vitest';
import { formatCurrency, getCurrencySymbol } from './formatCurrency';

describe('formatCurrency', () => {
  it('places ZAR symbol before the amount', () => {
    expect(getCurrencySymbol('ZAR')).toBe('R');
    expect(formatCurrency(1234.5, 'ZAR')).toMatch(/^R\u00A0/);
    expect(formatCurrency(1234.5, 'ZAR')).toContain('1');
  });

  it('places SZL symbol before the amount', () => {
    expect(getCurrencySymbol('SZL')).toBe('E');
    expect(formatCurrency(50, 'SZL')).toMatch(/^E\u00A0/);
  });

  it('falls back safely for invalid amounts', () => {
    expect(formatCurrency('abc', 'ZAR')).toMatch(/^R\u00A0/);
  });
});
