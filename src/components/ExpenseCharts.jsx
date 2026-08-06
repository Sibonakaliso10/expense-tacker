
import { useMemo, useState } from 'react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart
} from 'recharts';

import { CATEGORY_COLORS } from '../constants';
import { CHART_TICK, CHART_TOOLTIP_PROPS, CHART_LEGEND_STYLE } from './chartStyles';
const FALLBACK_COLORS  = ['#6366f1','#14b8a6','#a855f7','#f97316','#3b82f6','#f43f5e'];

function useChartData(transactions) {
  return useMemo(() => {
    const categoryTotals = {};
    const dateTotals = {};

    transactions.forEach((t) => {
      const amount = Number(t.amount);
      categoryTotals[t.category] = (categoryTotals[t.category] || 0) + amount;
      dateTotals[t.date] = (dateTotals[t.date] || 0) + amount;
    });

    const spendByCategory = Object.entries(categoryTotals).map(
      ([category, total]) => ({ category, total })
    );

    const spendByDate = Object.entries(dateTotals)
      .map(([date, total]) => ({ date, total }))
      .sort((a, b) => (a.date > b.date ? 1 : -1));

    return { spendByCategory, spendByDate };
  }, [transactions]);
}

function EmptyChartMessage({ periodLabel }) {
  return (
    <div className="flex h-[260px] items-center justify-center px-4 text-center">
      <p className="text-sm text-white/70">
        No expenses this period{periodLabel ? ` (${periodLabel})` : ''}.
        Add a transaction to see charts.
      </p>
    </div>
  );
}

function ExpenseCharts({ transactions, periodLabel }) {
  const { spendByCategory, spendByDate } = useChartData(transactions);
  const [activePieIndex, setActivePieIndex] = useState(null);
  const [activeBarIndex, setActiveBarIndex] = useState(null);
  const hasData = spendByCategory.length > 0;

  return (
    <section aria-label="Expense charts" className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
      {periodLabel && (
        <p className="lg:col-span-2 text-sm text-white/70">
          Showing current budget period: <span className="font-medium text-white">{periodLabel}</span>
        </p>
      )}

      <div className='dashboard-panel-inner chart-panel lg:col-span-1'>
        <h3 className='panel-heading mb-4'>Spending by Category</h3>
        {!hasData ? (
          <EmptyChartMessage periodLabel={periodLabel} />
        ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={spendByCategory} onMouseLeave={() => setActiveBarIndex(null)}>
            <CartesianGrid strokeDasharray="3 3" stroke='#334155'/>
            <XAxis dataKey="category" tick={CHART_TICK} axisLine={false} tickLine={false}/>
            <YAxis tick={CHART_TICK} axisLine={false} tickLine={false}/>
            <Tooltip
              cursor={{ fill: 'rgba(99, 102, 241, 0.12)' }}
              {...CHART_TOOLTIP_PROPS}
            />
            <Bar
              dataKey="total"
              radius={[6, 6, 0, 0]}
              barSize={50}
              activeBar={{ fill: '#818cf8', stroke: '#c7d2fe', strokeWidth: 1 }}
            >
            {spendByCategory.map((entry, index) =>(
              <Cell
                key={entry.category}
                fill={CATEGORY_COLORS[entry.category] || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
                opacity={activeBarIndex === null || activeBarIndex === index ? 1 : 0.45}
                style={{ transition: 'opacity 200ms ease, filter 200ms ease' }}
                onMouseEnter={() => setActiveBarIndex(index)}
              />
            ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        )}
      </div>

      <div className='dashboard-panel-inner chart-panel lg:col-span-1'>
        <h3 className='panel-heading mb-4'>Expense Breakdown</h3>
        {!hasData ? (
          <EmptyChartMessage periodLabel={periodLabel} />
        ) : (
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
            data={spendByCategory}
            dataKey="total"
            nameKey="category"
            innerRadius={55}
            outerRadius={activePieIndex !== null ? 88 : 85}
            paddingAngle={3}
            onMouseLeave={() => setActivePieIndex(null)}
            >
              {spendByCategory.map((entry, index) =>(
              <Cell
              key={entry.category}
              fill={CATEGORY_COLORS[entry.category] || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
              opacity={activePieIndex === null || activePieIndex === index ? 1 : 0.5}
              stroke={activePieIndex === index ? '#e2e8f0' : 'transparent'}
              strokeWidth={activePieIndex === index ? 2 : 0}
              style={{ transition: 'opacity 200ms ease, transform 200ms ease', cursor: 'pointer' }}
              onMouseEnter={() => setActivePieIndex(index)}
              />
            ))}
            </Pie>
            <Tooltip {...CHART_TOOLTIP_PROPS} />
            <Legend verticalAlign='bottom' height={36} wrapperStyle={CHART_LEGEND_STYLE}/>
          </PieChart>
        </ResponsiveContainer>
        )}
      </div>

      <div className='dashboard-panel-inner chart-panel lg:col-span-2'>
        <h3 className='panel-heading mb-4'>Spending Trend</h3>
        {!hasData ? (
          <EmptyChartMessage periodLabel={periodLabel} />
        ) : (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={spendByDate}>
            <CartesianGrid strokeDasharray="3 3" stroke='#334155' vertical={false} />
            <XAxis dataKey="date" tick={CHART_TICK} axisLine={false} tickLine={false} />
            <YAxis tick={CHART_TICK} axisLine={false} tickLine={false}/>
            <Tooltip {...CHART_TOOLTIP_PROPS} />
            <Line
              type="monotone"
              dataKey="total"
              stroke='#6366f1'
              strokeWidth={3}
              dot={{ r: 4, fill: '#6366f1', strokeWidth: 1 }}
              activeDot={{ r: 7, strokeWidth: 2, stroke: '#c7d2fe', fill: '#4f46e5' }}
            />
          </LineChart>
        </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

export default ExpenseCharts;
