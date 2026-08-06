// Shared helper so every component displays amounts the same way,
// respecting the user's current preference from user_preferences.
// Always places a clear symbol in front of the amount (e.g. R, E, $).

const CURRENCY_SYMBOLS = {
  ZAR: 'R',
  SZL: 'E',
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
};

const CURRENCY_LOCALES = {
  ZAR: 'en-ZA',
  SZL: 'en-SZ',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  CAD: 'en-CA',
  AUD: 'en-AU',
};

function formatNumber(value, currency) {
  const locale = CURRENCY_LOCALES[currency] || undefined;
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

export function getCurrencySymbol(currency = 'ZAR') {
  const code = String(currency || 'ZAR').toUpperCase();
  if (CURRENCY_SYMBOLS[code]) return CURRENCY_SYMBOLS[code];

  try {
    const parts = new Intl.NumberFormat(CURRENCY_LOCALES[code] || undefined, {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    const symbolPart = parts.find((part) => part.type === 'currency');
    return symbolPart?.value || code;
  } catch {
    return code;
  }
}

export function formatCurrency(amount, currency = 'ZAR') {
  const value = Number(amount) || 0;
  const code = String(currency || 'ZAR').toUpperCase();
  const symbol = getCurrencySymbol(code);
  const formatted = formatNumber(value, code);

  // Always symbol first: R 1,234.56 / E 50.00
  return `${symbol}\u00A0${formatted}`;
}
