import { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../lib/money';
import { getBudgetPeriod, toDateKey } from '../utils/budgetPeriod';
import { buildCategorySpendData, buildDailySpendData } from '../utils/chartData';
import { CHART_TICK, CHART_TOOLTIP_PROPS, useChartOutsideTap } from './chartStyles';
import RankedCategoryList from './RankedCategoryList';
import { ChartSkeleton, RetryState } from './AsyncStates';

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

function EmptyChartMessage({ periodLabel }) {
  return (
    <div className="flex h-60 items-center justify-center px-4 text-center">
      <p className="text-sm text-[var(--muted)]">
        No expenses this period{periodLabel ? ` (${periodLabel})` : ''}.
        Add a transaction to see charts.
      </p>
    </div>
  );
}

function ExpenseCharts({
  currency = 'SZL',
  transactions = [],
  periodLabel,
  monthlyBudget = null,
  budgetResetDay = 1,
  loading = false,
  loadError = '',
  onRetry,
}) {
  const [referenceDate] = useState(() => new Date());
  const todayKey = toDateKey(referenceDate);
  const period = getBudgetPeriod(budgetResetDay, referenceDate);
  const categoryData = useMemo(() => buildCategorySpendData(transactions), [transactions]);
  const dailyData = useMemo(
    () => buildDailySpendData(transactions, {
      startDate: period.startKey,
      endDate: todayKey,
      monthlyBudget,
      budgetResetDay,
      referenceDate,
    }),
    [transactions, period.startKey, todayKey, monthlyBudget, budgetResetDay, referenceDate]
  );
  const hasData = categoryData.length > 0;
  const { chartRef, resetKey } = useChartOutsideTap();

  if (loading) return <ChartSkeleton />;
  if (loadError) return <RetryState message={loadError} onRetry={onRetry} />;

  return (
    <section aria-label="Expense charts" className="grid grid-cols-1 gap-4">
      {periodLabel && (
        <p className="text-sm text-[var(--muted)]">
          Showing current budget period: <span className="font-medium text-[var(--ink)]">{periodLabel}</span>
        </p>
      )}

      <div className="dashboard-panel-inner chart-panel">
        <h3 className="panel-heading mb-4">Spending by Category</h3>
        {!hasData ? (
          <EmptyChartMessage periodLabel={periodLabel} />
        ) : (
          <RankedCategoryList
            categories={categoryData}
            emptyMessage={`No expenses this period${periodLabel ? ` (${periodLabel})` : ''}.`}
            currency={currency}
          />
        )}
      </div>

      <div className="dashboard-panel-inner chart-panel">
        <h3 className="panel-heading mb-4">Spending Trend</h3>
        {!hasData ? (
          <EmptyChartMessage periodLabel={periodLabel} />
        ) : (
          <div ref={chartRef} className="h-[260px]">
            <ResponsiveContainer key={resetKey} width="100%" height="100%">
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
      </div>
    </section>
  );
}

export default ExpenseCharts;
