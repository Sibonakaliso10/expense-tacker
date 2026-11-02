import { TrendingUp, Target, Wallet, Banknote } from 'lucide-react';
import { formatCurrency } from './formatCurrency';

function MetricCards({ metrics, currency = 'ZAR', warning = false, periodLabel }) {
  const {
    totalExpenses,
    totalIncome,
    monthlyBudget,
    balance,
    netPeriod,
    totalOpeningBalance,
    allTimeIncome,
    allTimeExpenses,
  } = metrics;
  const hasBudget = monthlyBudget != null && monthlyBudget > 0;
  const hasBalance = balance != null;
  const budgetUsedPct = hasBudget
    ? Math.min(100, Math.round((totalExpenses / monthlyBudget) * 100))
    : 0;

  return (
    <section aria-label="Financial Summary">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 w-full self-stretch flex-1">
        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-white">Total Expenses</h3>
            <TrendingUp className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-3xl font-semibold text-blue-500">
            {formatCurrency(totalExpenses, currency)}
          </p>
          <p className="text-sm text-white/70">
            {periodLabel ? `This period (${periodLabel})` : 'Total expenses this period'}
          </p>
        </div>

        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-white">Total Income</h3>
            <Banknote className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-semibold text-emerald-400">
            {formatCurrency(totalIncome, currency)}
          </p>
          <p className="text-sm text-white/70">
            Net Cash Flow {formatCurrency(netPeriod, currency)} this period
          </p>
        </div>

        <div className={`dashboard-panel-inner flex flex-col justify-between ${warning ? 'border-rose-500/40 bg-rose-950/30' : ''}`}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-white">Monthly Budget</h3>
              {warning && (
                <span className="inline-flex rounded-full bg-rose-500/20 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-300">
                  Over Budget
                </span>
              )}
            </div>
            <Target className="h-4 w-4 text-fuchsia-400" />
          </div>
          <p className="mb-3 text-2xl font-semibold text-fuchsia-300">
            {hasBudget ? formatCurrency(monthlyBudget, currency) : 'Not set'}
          </p>
          {!hasBudget ? (
            <p className="text-sm text-white/70">Set your monthly budget on Overview.</p>
          ) : warning ? (
            <p className="text-sm text-rose-300">You have exceeded your monthly budget.</p>
          ) : (
            <p className="text-sm text-white/70">{budgetUsedPct}% of budget used</p>
          )}
        </div>

        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-white">Balance</h3>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <p className={`text-2xl font-semibold ${!hasBalance ? 'text-slate-300' : balance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {!hasBalance ? '—' : formatCurrency(balance, currency)}
          </p>
          <p className="text-sm text-white/70">
            {!hasBalance
              ? 'Add an account to start balance calculations.'
              : `${formatCurrency(totalOpeningBalance, currency)} opening + ${formatCurrency(allTimeIncome, currency)} income − ${formatCurrency(allTimeExpenses, currency)} expenses`}
          </p>
        </div>
      </div>
    </section>
  );
}

export default MetricCards;
