import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../lib/money';
import {
  filterTransactionsByBudgetPeriod,
  formatBudgetPeriodLabel,
  toDateKey,
} from '../utils/budgetPeriod';
import {
  buildCategorySpendData,
  buildDailySpendData,
  getCategoryChanges,
  getMonthComparison,
} from '../utils/chartData';
import {
  CHART_LEGEND_STYLE,
  CHART_TICK,
  CHART_TOOLTIP_PROPS,
  useChartOutsideTap,
} from './chartStyles';
import RankedCategoryList from './RankedCategoryList';
import { ChartSkeleton, RetryState } from './AsyncStates';

const RANGE_OPTIONS = [
  { key: '30d', label: '30 days', days: 30 },
  { key: '3m', label: '3 months', days: 90 },
  { key: '6m', label: '6 months', days: 180 },
  { key: 'all', label: 'All', days: null },
];

function formatDateTick(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' })
    .format(new Date(year, month - 1, day, 12));
}

function formatAxisMoney(value, currency) {
  return formatMoney(Math.round(Number(value) || 0), currency, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function ChartEmptyState() {
  return <p className="panel-muted py-12 text-center">No expenses in this range.</p>;
}

function Analytics({
  currency = 'SZL',
  transactions,
  monthlyBudget,
  budgetResetDay = 1,
  loading = false,
  loadError = '',
  onRetry,
}) {
  const [range, setRange] = useState('3m');
  const [referenceDate] = useState(() => new Date());
  const todayKey = toDateKey(referenceDate);
  const { chartRef: trendRef, resetKey: trendResetKey } = useChartOutsideTap();
  const { chartRef: comparisonRef, resetKey: comparisonResetKey } = useChartOutsideTap();

  const rangeStart = useMemo(() => {
    const option = RANGE_OPTIONS.find((item) => item.key === range);
    if (option?.days == null) {
      const firstDate = (transactions || [])
        .map((transaction) => transaction.date)
        .filter((date) => date && date <= todayKey)
        .sort()[0];
      return firstDate || todayKey;
    }

    const cutoff = new Date(referenceDate);
    cutoff.setDate(cutoff.getDate() - option.days);
    return toDateKey(cutoff);
  }, [range, todayKey, transactions, referenceDate]);

  const dailyData = useMemo(
    () => buildDailySpendData(transactions, {
      startDate: rangeStart,
      endDate: todayKey,
      monthlyBudget,
      budgetResetDay,
      referenceDate,
    }),
    [transactions, rangeStart, todayKey, monthlyBudget, budgetResetDay, referenceDate]
  );
  const hasTrendData = dailyData.some((entry) => entry.total > 0);

  const comparisonData = useMemo(
    () => getMonthComparison(transactions, referenceDate),
    [transactions, referenceDate]
  );
  const categoryChanges = useMemo(
    () => getCategoryChanges(transactions, referenceDate).slice(0, 3),
    [transactions, referenceDate]
  );
  const categorySpend = useMemo(
    () => buildCategorySpendData(
      filterTransactionsByBudgetPeriod(transactions, budgetResetDay, referenceDate)
    ),
    [transactions, budgetResetDay, referenceDate]
  );
  const budgetPeriodLabel = formatBudgetPeriodLabel(budgetResetDay, referenceDate);

  if (loading) {
    return <div className="space-y-6"><ChartSkeleton /><ChartSkeleton /></div>;
  }
  if (loadError) {
    return <RetryState message={loadError} onRetry={onRetry} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-[var(--muted)]">
          The comparison and category changes use calendar months; this range changes the trend only.
        </p>
        <div className="flex flex-wrap gap-2" aria-label="Trend range">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setRange(option.key)}
              aria-pressed={range === option.key}
              className={range === option.key ? 'btn-primary px-4 py-2' : 'btn-secondary px-4 py-2'}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Largest category changes">
        <h3 className="panel-heading mb-3">Biggest category changes</h3>
        {categoryChanges.length === 0 ? (
          <p className="panel-muted">No category spending changes compared with last month.</p>
        ) : (
          <ul className="overview-divided-list">
            {categoryChanges.map((item) => {
              const increased = item.change > 0;
              return (
                <li key={item.category} className="overview-list-row">
                  <Link
                    to={`/dashboard/transactions?category=${encodeURIComponent(item.category)}`}
                    className="overview-row-link"
                  >
                    {item.category}: {formatMoney(item.current, currency)} vs {formatMoney(item.previous, currency)} last month (
                    <span className={increased ? 'text-[var(--danger)]' : 'text-[var(--income)]'}>
                      {increased ? '+' : '−'}{formatMoney(Math.abs(item.change), currency)}
                    </span>
                    )
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="dashboard-panel-inner" aria-label="Spending by category">
        <h3 className="panel-heading mb-2">Spending by Category</h3>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Current budget period · {budgetPeriodLabel}
        </p>
        <RankedCategoryList
          categories={categorySpend}
          emptyMessage="No expenses in this budget period."
          currency={currency}
        />
      </section>

      <section className="dashboard-panel-inner">
        <h3 className="panel-heading mb-4">Spending Trend</h3>
        {!hasTrendData ? (
          <ChartEmptyState />
        ) : (
          <div ref={trendRef} className="h-[280px]">
            <ResponsiveContainer key={trendResetKey} width="100%" height="100%">
              <ComposedChart data={dailyData} margin={{ top: 12, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={CHART_TICK}
                  tickFormatter={formatDateTick}
                  interval="preserveStartEnd"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={CHART_TICK}
                  tickFormatter={(value) => formatAxisMoney(value, currency)}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  {...CHART_TOOLTIP_PROPS}
                  labelFormatter={formatDateTick}
                  formatter={(value, name) => [
                    formatMoney(value, currency),
                    name === 'budgetPace' ? 'Budget pace' : 'Spent',
                  ]}
                />
                <Bar dataKey="total" name="Spent" fill="var(--muted)" radius={[4, 4, 0, 0]}>
                  {dailyData.map((entry) => (
                    <Cell key={entry.date} fill={entry.isToday ? 'var(--brand)' : 'var(--muted)'} />
                  ))}
                </Bar>
                <Line
                  type="linear"
                  dataKey="budgetPace"
                  name="Budget pace"
                  stroke="var(--accent)"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  dot={false}
                  activeDot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="dashboard-panel-inner">
        <h3 className="panel-heading mb-4">This Month vs Last Month</h3>
        {comparisonData.length === 0 ? (
          <ChartEmptyState />
        ) : (
          <div
            ref={comparisonRef}
            style={{ height: `${Math.max(300, comparisonData.length * 48)}px` }}
          >
            <ResponsiveContainer key={comparisonResetKey} width="100%" height="100%">
              <BarChart
                data={comparisonData}
                layout="vertical"
                margin={{ top: 8, right: 136, bottom: 8, left: 8 }}
                barCategoryGap={10}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={CHART_TICK}
                  tickFormatter={(value) => formatAxisMoney(value, currency)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  tick={CHART_TICK}
                  width={96}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  {...CHART_TOOLTIP_PROPS}
                  cursor={{ fill: 'color-mix(in srgb, var(--brand) 8%, transparent)' }}
                  formatter={(value) => formatMoney(value, currency)}
                />
                <Legend wrapperStyle={CHART_LEGEND_STYLE} />
                <Bar dataKey="lastMonth" name="Last month" fill="var(--muted)" radius={[0, 4, 4, 0]}>
                  <LabelList
                    dataKey="lastMonth"
                    position="right"
                    formatter={(value) => formatMoney(value, currency)}
                    fill="var(--muted)"
                    fontSize={12}
                  />
                </Bar>
                <Bar dataKey="thisMonth" name="This month" fill="var(--brand)" radius={[0, 4, 4, 0]}>
                  <LabelList
                    dataKey="thisMonth"
                    position="right"
                    formatter={(value) => formatMoney(value, currency)}
                    fill="var(--ink)"
                    fontSize={12}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}

export default Analytics;
