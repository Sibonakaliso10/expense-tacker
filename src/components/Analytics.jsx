// Analytics.jsx
// Combines a selectable-range spending trend line, a this-month-vs-
// last-month category comparison bar chart, and a handful of simple
// rule-based insight cards - all reusing CATEGORY_COLORS and the
// MetricCards card shell from the rest of the app.
//
// Props:
//   transactions - the array already fetched by Dashboard for this user

import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Award, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
} from 'recharts';
import { CATEGORY_COLORS } from '../constants';
import { formatCurrency } from './formatCurrency';
import { CHART_TICK, CHART_TOOLTIP_PROPS, CHART_LEGEND_STYLE } from './chartStyles';

const FALLBACK_COLORS = ['#6366f1', '#14b8a6', '#a855f7', '#f97316', '#3b82f6', '#f43f5e'];

const RANGE_OPTIONS = [
  { key: '30d', label: '30 Days', days: 30 },
  { key: '3m', label: '3 Months', days: 90 },
  { key: '6m', label: '6 Months', days: 180 },
  { key: 'all', label: 'All Time', days: null },
];

function getMonthKey(dateStr) {
  return dateStr ? dateStr.slice(0, 7) : ''; // 'YYYY-MM'
}

function Analytics({ transactions, currency = 'USD' }) {
  const [range, setRange] = useState('3m');

  // ---- Filter transactions to the selected time range (trend chart only) ----
  const filteredTransactions = useMemo(() => {
    const option = RANGE_OPTIONS.find((r) => r.key === range);
    if (!option || option.days === null) return transactions;

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - option.days);

    return transactions.filter((t) => {
      if (!t?.date) return false;
      const td = new Date(t.date);
      return td >= cutoff;
    });
  }, [transactions, range]);

  // ---- Trend: total spend per date, within the selected range ----
  const spendByDate = useMemo(() => {
    const totals = {};
    filteredTransactions.forEach((t) => {
      const td = new Date(t.date);
      // normalize to YYYY-MM-DD for chart x-axis
      const dateKey = td.toISOString().slice(0, 10);
      totals[dateKey] = (totals[dateKey] || 0) + Number(t.amount || 0);
    });
    return Object.entries(totals)
      .map(([date, total]) => ({ date, total }))
      .sort((a, b) => (a.date > b.date ? 1 : -1));
  }, [filteredTransactions]);

  // ---- This month vs last month, per category (always full history, not range-limited) ----
  const monthComparison = useMemo(() => {
    const now = new Date();
    const thisMonthKey = getMonthKey(now.toISOString().slice(0, 10));
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = getMonthKey(lastMonthDate.toISOString().slice(0, 10));

    const thisMonthTotals = {};
    const lastMonthTotals = {};

    transactions.forEach((t) => {
      const key = getMonthKey(t.date);
      const amount = Number(t.amount || 0);
      if (key === thisMonthKey) thisMonthTotals[t.category] = (thisMonthTotals[t.category] || 0) + amount;
      if (key === lastMonthKey) lastMonthTotals[t.category] = (lastMonthTotals[t.category] || 0) + amount;
    });

    const categories = Array.from(new Set([...Object.keys(thisMonthTotals), ...Object.keys(lastMonthTotals)]));

    const data = categories.map((category) => ({
      category,
      thisMonth: thisMonthTotals[category] || 0,
      lastMonth: lastMonthTotals[category] || 0,
    }));

    return { data, thisMonthTotals, lastMonthTotals };
  }, [transactions]);

  // ---- Rule-based insights (no ML - just a handful of comparisons) ----
  const insights = useMemo(() => {
    const results = [];
    const { data, thisMonthTotals, lastMonthTotals } = monthComparison;

    // 1. Largest category this month
    const thisMonthEntries = Object.entries(thisMonthTotals);
    if (thisMonthEntries.length > 0) {
      const [topCategory, topAmount] = thisMonthEntries.reduce((max, entry) => (entry[1] > max[1] ? entry : max));
      results.push({
        icon: Award,
        color: '#a855f7',
        text: `${topCategory} is your largest category this month at ${formatCurrency(topAmount, currency)}.`,
      });
    }

    // 2. Total spend vs last month
    const thisTotal = Object.values(thisMonthTotals).reduce((sum, v) => sum + v, 0);
    const lastTotal = Object.values(lastMonthTotals).reduce((sum, v) => sum + v, 0);
    if (lastTotal > 0) {
      const pctChange = Math.round(((thisTotal - lastTotal) / lastTotal) * 100);
      results.push({
        icon: pctChange >= 0 ? TrendingUp : TrendingDown,
        color: pctChange >= 0 ? '#f43f5e' : '#10b981',
        text: `Your total spending is ${Math.abs(pctChange)}% ${pctChange >= 0 ? 'higher' : 'lower'} than last month.`,
      });
    }

    // 3. Category-level swings of 15%+ month-over-month
    data
      .filter((row) => row.lastMonth > 0 && row.thisMonth > 0)
      .forEach((row) => {
        const pctChange = Math.round(((row.thisMonth - row.lastMonth) / row.lastMonth) * 100);
        if (Math.abs(pctChange) >= 15) {
          results.push({
            icon: pctChange >= 0 ? TrendingUp : TrendingDown,
            color: pctChange >= 0 ? '#f97316' : '#14b8a6',
            text: `You spent ${Math.abs(pctChange)}% ${pctChange >= 0 ? 'more' : 'less'} on ${row.category} this month than last.`,
          });
        }
      });

    if (results.length === 0) {
      results.push({
        icon: Info,
        color: '#94a3b8',
        text: 'Not enough data yet to generate insights - add a few more transactions.',
      });
    }

    return results.slice(0, 4);
  }, [monthComparison, currency]);

  return (
    <div className="space-y-6">
      {/* Trend range selector — applies to Spending Trend only */}
      <div>
        <p className="mb-2 text-sm font-medium text-white">Trend range</p>
        <p className="mb-3 text-xs text-white">
          Affects the Spending Trend chart only. Insights and month comparison always use calendar months.
        </p>
        <div className="flex flex-wrap gap-2">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setRange(option.key)}
              className={range === option.key ? 'btn-primary px-4 py-2' : 'btn-secondary px-4 py-2'}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Insight cards, using the MetricCards card shell */}
      <section aria-label="Insights">
        <h3 className="panel-heading mb-3 text-white">Insights</h3>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 w-full">
          {insights.map((insight, index) => {
            const Icon = insight.icon;
            return (
              <div
                key={index}
                className="dashboard-panel-inner flex flex-col justify-between"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-white">Insight</h3>
                  <Icon className="h-4 w-4" style={{ color: insight.color }} />
                </div>
                <p className="text-sm font-medium text-white leading-relaxed">{insight.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Spending trend, respecting the selected range */}
      <div className="dashboard-panel-inner">
        <h3 className="panel-heading mb-4">Spending Trend</h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={spendByDate}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
            <XAxis dataKey="date" tick={CHART_TICK} axisLine={false} tickLine={false} />
            <YAxis tick={CHART_TICK} axisLine={false} tickLine={false} />
            <Tooltip {...CHART_TOOLTIP_PROPS} />
            <Line
              type="monotone"
              dataKey="total"
              stroke="#6366f1"
              strokeWidth={3}
              dot={{ r: 4, fill: '#6366f1', strokeWidth: 1 }}
              activeDot={{ r: 6, strokeWidth: 0, fill: '#4f46e5' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* This month vs last month, per category - grouped, not stacked */}
      <div className="dashboard-panel-inner">
        <h3 className="panel-heading mb-4">This Month vs Last Month</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={monthComparison.data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="category" tick={CHART_TICK} axisLine={false} tickLine={false} />
            <YAxis tick={CHART_TICK} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: 'rgba(99, 102, 241, 0.12)' }} {...CHART_TOOLTIP_PROPS} />
            <Legend wrapperStyle={CHART_LEGEND_STYLE} />
            <Bar dataKey="lastMonth" name="Last Month" radius={[6, 6, 0, 0]} fill="#cbd5e1" />
            <Bar dataKey="thisMonth" name="This Month" radius={[6, 6, 0, 0]}>
              {monthComparison.data.map((entry, index) => (
                <Cell
                  key={entry.category}
                  fill={CATEGORY_COLORS[entry.category] || FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default Analytics;
