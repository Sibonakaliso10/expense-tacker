const formatterCache = new Map();

function getMoneyFormatter(currency, options) {
  const minimumFractionDigits = options.minimumFractionDigits ?? 2;
  const maximumFractionDigits = options.maximumFractionDigits ?? 2;
  const cacheKey = `${currency}:${minimumFractionDigits}:${maximumFractionDigits}`;

  if (!formatterCache.has(cacheKey)) {
    const formatterOptions = {
      minimumFractionDigits,
      maximumFractionDigits,
    };

    formatterCache.set(
      cacheKey,
      currency === 'SZL'
        ? new Intl.NumberFormat('en-US', formatterOptions)
        : new Intl.NumberFormat('en-US', {
          ...formatterOptions,
          style: 'currency',
          currency,
          currencyDisplay: 'symbol',
        })
    );
  }

  return formatterCache.get(cacheKey);
}

export function getCurrencySymbol(currency = 'SZL') {
  if (currency === 'SZL') return 'E';

  return getMoneyFormatter(currency, {})
    .formatToParts(0)
    .find((part) => part.type === 'currency').value;
}

export function formatMoney(amount, currency = 'SZL', options = {}) {
  const value = Number(amount);
  const safeValue = Number.isFinite(value) ? value : 0;
  const sign = safeValue < 0 ? '-' : '';
  const formatter = getMoneyFormatter(currency, options);
  const formattedValue = formatter.format(Math.abs(safeValue));

  return currency === 'SZL'
    ? `${sign}E ${formattedValue}`
    : `${sign}${formattedValue}`;
}
