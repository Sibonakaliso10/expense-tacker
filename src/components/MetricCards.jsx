import { TrendingUp, Target, Wallet, Banknote } from 'lucide-react';
import { formatMoney } from '../lib/money';

function MetricCards({ metrics, warning = false, periodLabel, currency = 'SZL' }) {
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
            <h3 className="text-sm font-medium text-[var(--ink)]">Total Expenses</h3>
            <TrendingUp className="h-4 w-4 text-[var(--muted)]" />
          </div>
          <p className="text-3xl font-semibold text-[var(--ink)]">
            {formatMoney(totalExpenses, currency)}
          </p>
          <p className="text-sm text-[var(--muted)]">
            {periodLabel ? `This period (${periodLabel})` : 'Total expenses this period'}
          </p>
        </div>

        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--ink)]">Total Income</h3>
            <Banknote className="h-4 w-4 text-[var(--income)]" />
          </div>
          <p className="text-3xl font-semibold text-[var(--income)]">
            {formatMoney(totalIncome, currency)}
          </p>
          <p className="text-sm text-[var(--muted)]">
            Net Cash Flow {formatMoney(netPeriod, currency)} this period
          </p>
        </div>

        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-[var(--ink)]">Monthly Budget</h3>
              {warning && (
                <span className="badge badge-danger">
                  Over budget
                </span>
              )}
            </div>
            <Target className="h-4 w-4 text-[var(--brand)]" />
          </div>
          <p className={`mb-3 text-2xl font-semibold ${warning ? 'text-[var(--danger)]' : 'text-[var(--ink)]'}`}>
            {hasBudget ? formatMoney(monthlyBudget, currency) : 'Not set'}
          </p>
          {!hasBudget ? (
            <p className="text-sm text-[var(--muted)]">Set your monthly budget on Overview.</p>
          ) : warning ? (
            <p className="text-sm text-[var(--danger)]">You have exceeded your monthly budget.</p>
          ) : (
            <p className="text-sm text-[var(--muted)]">{budgetUsedPct}% of budget used</p>
          )}
        </div>

        <div className="dashboard-panel-inner flex flex-col justify-between">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--ink)]">Balance</h3>
            <Wallet className="h-4 w-4 text-[var(--brand)]" />
          </div>
          <p className={`text-2xl font-semibold ${!hasBalance ? 'text-[var(--muted)]' : balance >= 0 ? 'text-[var(--income)]' : 'text-[var(--danger)]'}`}>
            {!hasBalance ? '—' : formatMoney(balance, currency)}
          </p>
          <p className="text-sm text-[var(--muted)]">
            {!hasBalance
              ? 'Add an account to start balance calculations.'
              : `${formatMoney(totalOpeningBalance, currency)} opening + ${formatMoney(allTimeIncome, currency)} income − ${formatMoney(allTimeExpenses, currency)} expenses`}
          </p>
        </div>
      </div>
    </section>
  );
}

export default MetricCards;
