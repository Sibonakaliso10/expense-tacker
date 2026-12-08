import { formatMoney } from '../lib/money';

function RankedCategoryList({ categories, emptyMessage, currency = 'SZL' }) {
  if (categories.length === 0) {
    return <p className="panel-muted py-8 text-center">{emptyMessage}</p>;
  }

  return (
    <ol className="space-y-4">
      {categories.map((entry, index) => {
        const isTop = index === 0;
        return (
          <li
            key={entry.category}
            className="grid grid-cols-[minmax(0,1fr)_auto_minmax(64px,2fr)_42px] items-center gap-3"
          >
            <span className="truncate text-sm text-[var(--ink)]">{entry.category}</span>
            <span className="text-sm font-medium text-[var(--ink)]">{formatMoney(entry.total, currency)}</span>
            <span
              className="h-2 overflow-hidden rounded-full bg-[var(--hairline)]"
              role="progressbar"
              aria-label={`${entry.category} share of spending`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(entry.share)}
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${entry.share}%`,
                  backgroundColor: isTop ? 'var(--brand)' : 'var(--muted)',
                }}
              />
            </span>
            <span className="text-right text-sm text-[var(--muted)]">{Math.round(entry.share)}%</span>
          </li>
        );
      })}
    </ol>
  );
}

export default RankedCategoryList;
