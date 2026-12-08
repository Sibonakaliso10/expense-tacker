//THIS IS A PARENT THAT TIES EVERYTHING TOGETHER

// Hook - special function in React starts with the word "use" let JavaScript functions hook into React features
//Hooks {useNavigate} - a tool from react-router-dom that lets code to send the user to a different page/route
// {useState} - lets components remember a value between renders and re-render when that value changes
// {useMemo} - lets a component cache the results of a calculation
// {useEffect} - things that need to happen after the screen has updated

import { Component, Fragment, Suspense, lazy, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { User, PlusCircle } from 'lucide-react';
import { formatMoney } from '../lib/money';
import { EmptyState } from './ui';
import { ChartSkeleton, ListSkeleton, RetryState } from './AsyncStates';
import {
  filterTransactionsByBudgetPeriod,
  getBudgetPeriodDaysLeft,
  getPreviousBudgetPeriod,
  isDateInBudgetPeriod,
} from '../utils/budgetPeriod';
import { filterTransactions } from '../utils/transactionFilters';
import {
  summarizeCategoryChanges,
  summarizeUnassignedExpenses,
} from '../utils/overview';

// import all five child components to be used
import {supabase} from '../supabaseClient';
import { useAuth } from '../auth/AuthContext';
import Sidebar from './Sidebar';
import AddExpenseForm from './AddExpenseForm';
import TransactionTable from './TransactionTable';
const Budgets = lazy(() => import('./Budgets'));
const Analytics = lazy(() => import('./Analytics'));
const Settings = lazy(() => import('./Settings'));
const HelpPanel = lazy(() => import('./HelpPanel'));
const Income = lazy(() => import('./Income'));
const Accounts = lazy(() => import('./Accounts'));

const DASHBOARD_SECTIONS = new Set([
  'overview',
  'transactions',
  'income',
  'accounts',
  'budgets',
  'analytics',
  'settings',
  'help',
  'add-expense',
]);

function sortTransactionsNewestFirst(list) {
    return [...list].sort((a, b) => {
        const dateCompare = (b.date || '').localeCompare(a.date || '');
        if (dateCompare !== 0) return dateCompare;
        const createdCompare = (b.created_at || '').localeCompare(a.created_at || '');
        if (createdCompare !== 0) return createdCompare;
        return String(b.id).localeCompare(String(a.id));
    });
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Dashboard error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <RetryState
          message={this.props.fallback || 'Something went wrong while loading this section.'}
          onRetry={() => this.setState((state) => ({
            hasError: false,
            retryKey: state.retryKey + 1,
          }))}
        />
      );
    }

    return <Fragment key={this.state.retryKey}>{this.props.children}</Fragment>;
  }
}

function Dashboard(){
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const routeSection = pathname.split('/').filter(Boolean)[1];
    const activeTab = routeSection && DASHBOARD_SECTIONS.has(routeSection)
      ? routeSection
      : 'overview';
    const transactionParams = new URLSearchParams(search);
    const unassignedFilter = transactionParams.get('filter') === 'unassigned';
    const categoryFilter = transactionParams.get('category') || '';
    const accountFilter = transactionParams.get('account') || '';
    const requestedPeriod = transactionParams.get('period') || 'this-month';
    const periodFilter = ['this-month', 'last-month', 'custom'].includes(requestedPeriod)
      ? requestedPeriod
      : 'this-month';
    const customFrom = transactionParams.get('from') || '';
    const customTo = transactionParams.get('to') || '';
    const setActiveTab = useCallback((section) => {
      navigate(section === 'overview' ? '/dashboard' : `/dashboard/${section}`);
    }, [navigate]);
    const closeExpenseForm = useCallback(
      () => setActiveTab('overview'),
      [setActiveTab]
    );
    const { session } = useAuth();

    const [transactions, setTransactions] = useState([]);
    const [incomeEntries, setIncomeEntries] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [goalContributions, setGoalContributions] = useState([]);
    const [goalContributionError, setGoalContributionError] = useState('');
    const [transactionsLoadError, setTransactionsLoadError] = useState('');
    const [accountsLoadError, setAccountsLoadError] = useState('');
    const [incomeEntriesLoadError, setIncomeEntriesLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [dataLoading, setDataLoading] = useState(true);
    const [dataError, setDataError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [monthlyBudget, setMonthlyBudget] = useState(null);
    const [budgetResetDay, setBudgetResetDay] = useState(1);
    const [exporting, setExporting] = useState(false);
    const [profile, setProfile] = useState({ full_name: '', avatar_url: '' });
    const [lastUsedAccountId, setLastUsedAccountId] = useState('');
    const [undoAction, setUndoAction] = useState(null);
    const [undoingExpense, setUndoingExpense] = useState(false);
    const undoTimeoutRef = useRef(null);
    const [returnToIncomeAfterAccount, setReturnToIncomeAfterAccount] = useState(false);
    const [savingBudget, setSavingBudget] = useState(false);

    useEffect(() => {
      if (routeSection && !DASHBOARD_SECTIONS.has(routeSection)) {
        navigate('/dashboard', { replace: true });
      }
    }, [navigate, routeSection]);

    const handlePrefsSaved = (prefs) => {
        if (prefs.currency) setCurrency(prefs.currency);
        if (prefs.monthly_budget != null) setMonthlyBudget(Number(prefs.monthly_budget));
        if (prefs.budget_reset_day != null) setBudgetResetDay(prefs.budget_reset_day);
    };

    const retryDashboardData = useCallback(() => {
      setReloadKey((key) => key + 1);
    }, []);

    useEffect(() =>{
        if(!session) return;

        let cancelled = false;
        const loadDashboardData = async () => {
          setDataLoading(true);
          setDataError('');
          setTransactionsLoadError('');
          setAccountsLoadError('');
          setIncomeEntriesLoadError('');
          setGoalContributionError('');

          const [transactionResult, incomeResult, accountResult, contributionResult] = await Promise.all([
            supabase
                .from('transactions')
                .select('*')
                .eq('user_id', session.user.id)
                .order('date', { ascending: false }),
            supabase
                .from('income_entries')
                .select('id, stream_id, account_id, amount, date')
                .eq('user_id', session.user.id)
                .order('date', { ascending: false }),
            supabase
                .from('accounts')
                .select('id, name, type, opening_balance, created_at')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: true }),
            supabase
                .from('goal_contributions')
                .select('id, user_id, goal_id, goal_name, account_id, amount, created_at')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: false }),
          ]);

          if (cancelled) return;

          if (transactionResult.error) {
            console.error('Failed loading transactions:', transactionResult.error);
            setTransactionsLoadError('Transactions could not load.');
          } else {
            setTransactions(sortTransactionsNewestFirst(transactionResult.data || []));
          }
          if (incomeResult.error) {
            console.error('Failed loading income entries:', incomeResult.error);
            setIncomeEntriesLoadError('Income movements could not load.');
          } else {
            setIncomeEntries(incomeResult.data || []);
          }
          if (accountResult.error) {
            console.error('Failed loading accounts:', accountResult.error);
            setAccountsLoadError('Accounts could not load.');
          } else {
            setAccounts(accountResult.data || []);
          }
          if (contributionResult.error) {
            console.error('Failed loading goal contributions:', contributionResult.error);
            setGoalContributions([]);
            setGoalContributionError(
                'Goal savings movements could not load. Run supabase/goal-contributions.sql in Supabase.'
            );
          } else {
            setGoalContributions(contributionResult.data || []);
          }
          setDataLoading(false);
        };

        loadDashboardData();

        return () => { cancelled = true; };
    }, [session, reloadKey]);


    const [successMessage, setSuccessMessage] = useState('');
    const [currency, setCurrency] = useState('ZAR');

    useEffect(() => () => {
      if (undoTimeoutRef.current) window.clearTimeout(undoTimeoutRef.current);
    }, []);

    // Current budget period based on the user's reset day.
    const periodTransactions = useMemo(
      () => filterTransactionsByBudgetPeriod(transactions, budgetResetDay),
      [transactions, budgetResetDay]
    );

    const periodIncomeEntries = useMemo(
      () => filterTransactionsByBudgetPeriod(incomeEntries, budgetResetDay),
      [incomeEntries, budgetResetDay]
    );

    const previousPeriodTransactions = useMemo(() => {
      const previousPeriod = getPreviousBudgetPeriod(budgetResetDay);
      return transactions.filter((transaction) =>
        isDateInBudgetPeriod(transaction.date, previousPeriod)
      );
    }, [transactions, budgetResetDay]);

    // ------------------Derived Data-----------------
      const metrics = useMemo(() => {
        const totalExpenses = periodTransactions.reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );
        const totalIncome = periodIncomeEntries.reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );
        const remainingBudget =
          monthlyBudget != null ? monthlyBudget - totalExpenses : null;
        const netPeriod = totalIncome - totalExpenses;

        return {
          totalExpenses,
          totalIncome,
          monthlyBudget,
          remainingBudget,
          netPeriod,
        };
      }, [
        periodTransactions,
        periodIncomeEntries,
        monthlyBudget,
      ]);

    const daysLeft = getBudgetPeriodDaysLeft(budgetResetDay);
    const perDayBudget = metrics.remainingBudget != null && daysLeft > 0
      ? metrics.remainingBudget / daysLeft
      : null;
    const budgetProgressPercent = metrics.monthlyBudget > 0
      ? Math.max(0, (metrics.totalExpenses / metrics.monthlyBudget) * 100)
      : 0;
    const budgetProgressTone = budgetProgressPercent > 100
      ? 'danger'
      : budgetProgressPercent >= 80
        ? 'warning'
        : 'ink';
    const categoryChanges = useMemo(
      () => summarizeCategoryChanges(periodTransactions, previousPeriodTransactions),
      [periodTransactions, previousPeriodTransactions]
    );
    const unassignedSummary = useMemo(
      () => summarizeUnassignedExpenses(transactions),
      [transactions]
    );

    useEffect(() => {
        if(!session) return;

        const loadPreferences = async () =>{
            const {data, error} = await supabase.from('user_preferences')
            .select('currency, monthly_budget, budget_reset_day')
            .eq('user_id', session.user.id)
            .maybeSingle();

            if (!error && data) {
                if(data.currency) setCurrency(data.currency);
                if(data.monthly_budget != null) {
                    setMonthlyBudget(Number(data.monthly_budget));
                }
                if(data.budget_reset_day != null) setBudgetResetDay(Number(data.budget_reset_day));
            }
        };
        loadPreferences();

    },[session])

    const handleSaveMonthlyBudget = async (amount) => {
        if (!session) return false;

        const parsed = Number(amount);
        if (!Number.isFinite(parsed) || parsed <= 0) return false;

        setSavingBudget(true);

        const { error } = await supabase.from('user_preferences').upsert(
            {
                user_id: session.user.id,
                currency,
                budget_reset_day: budgetResetDay,
                monthly_budget: parsed,
            },
            { onConflict: 'user_id' }
        );

        if (error) {
            console.error('Failed saving monthly budget:', error);
        } else {
            setMonthlyBudget(parsed);
            setSuccessMessage(`Monthly budget set to ${formatMoney(parsed, currency)}.`);
            window.setTimeout(() => setSuccessMessage(''), 4000);
        }

        setSavingBudget(false);
        return !error;
    };

    useEffect(() => {
        if (!session) return;

        const loadProfile = async () => {
            const { data, error } = await supabase
                .from('profiles')
                .select('full_name, avatar_url')
                .eq('id', session.user.id)
                .single();

            if (!error && data) {
                setProfile({
                    full_name: data.full_name || '',
                    avatar_url: data.avatar_url || '',
                });
            }
        };

        loadProfile();
    }, [session]);

    useEffect(() => {
        if (!session) return;

        const channel = supabase.channel(`transactions:user:${session.user.id}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'transactions', filter: `user_id=eq.${session.user.id}` }, (payload) => {
            const inserted = payload.new;
            setTransactions((previous) =>
              sortTransactionsNewestFirst([
                inserted,
                ...previous.filter((transaction) => transaction.id !== inserted.id),
              ])
            );
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'income_entries', filter: `user_id=eq.${session.user.id}` }, () => {
            supabase
              .from('income_entries')
              .select('id, stream_id, account_id, amount, date')
              .eq('user_id', session.user.id)
              .order('date', { ascending: false })
              .then(({ data }) => {
                if (data) setIncomeEntries(data);
              });
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'user_preferences', filter: `user_id=eq.${session.user.id}` }, (payload) => {
            const updatedPrefs = payload.new;
            if (updatedPrefs.currency) setCurrency(updatedPrefs.currency);
            if (updatedPrefs.monthly_budget != null) setMonthlyBudget(Number(updatedPrefs.monthly_budget));
            if (updatedPrefs.budget_reset_day != null) setBudgetResetDay(Number(updatedPrefs.budget_reset_day));
          })
          .subscribe(() => {
            // no-op if subscription status changes
          });

        return () => {
          supabase.removeChannel(channel);
        };
    }, [session]);


    // inserts into supabase and appends the row returned by the server(
    // which has the real, sever-generated id) rather than fabricating one client side.

    const handleExportCsv = (filteredList) => {
        const exportTransactions = filteredList || [];
        if (exportTransactions.length === 0) {
            return;
        }

        setExporting(true);
        const accountMap = Object.fromEntries(
          accounts.map((account) => [account.id, account.name])
        );
        const rows = [
            ['Date', 'Category', 'Account', 'Description', 'Amount'],
            ...exportTransactions.map((tx) => [
                tx.date,
                tx.category,
                accountMap[tx.account_id] || 'Unassigned',
                tx.description,
                tx.amount,
            ]),
        ];
        const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `expenses-${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setExporting(false);
    };

    const handleAddTransaction = async (newTransaction) => {
        setDataError('');

        const {data, error} = await supabase
        .from('transactions')
        .insert([{...newTransaction, user_id: session.user.id}])
        .select('*');

        if(error){
            console.error('Error adding transaction:', error);
            throw new Error('Could not save expense.');
        }

        const insertedTransaction = data?.[0];
        if (!insertedTransaction) {
            console.error('Expense insert returned no transaction record.');
            throw new Error('Could not save expense.');
        }

        setTransactions((previous) =>
          sortTransactionsNewestFirst([
            insertedTransaction,
            ...previous.filter((transaction) => transaction.id !== insertedTransaction.id),
          ])
        );
        setLastUsedAccountId(newTransaction.account_id);
        if (undoTimeoutRef.current) window.clearTimeout(undoTimeoutRef.current);
        setUndoAction({ type: 'added', transaction: insertedTransaction });
        const successText = `Expense saved: ${formatMoney(newTransaction.amount, currency)}.`;
        setSuccessMessage(successText);
        undoTimeoutRef.current = window.setTimeout(() => {
          setSuccessMessage('');
          setUndoAction(null);
          undoTimeoutRef.current = null;
        }, 6000);

        setActiveTab('overview');
        return insertedTransaction;
    };

    const handleUndoTransaction = async () => {
        if (!undoAction || undoingExpense) return;

        setUndoingExpense(true);
        let result;
        if (undoAction.type === 'added') {
          result = await supabase
            .from('transactions')
            .delete()
            .eq('id', undoAction.transaction.id)
            .eq('user_id', session.user.id)
            .select('id')
            .maybeSingle();
        } else {
          result = await supabase
            .from('transactions')
            .insert([undoAction.transaction])
            .select('*')
            .single();
        }

        if (result.error || !result.data) {
          if (result.error) {
            console.error('Failed undoing transaction action:', result.error);
          } else {
            console.error('Transaction undo action returned no record.');
          }
          setDataError('Could not undo that transaction action. Please try again.');
          setUndoingExpense(false);
          return;
        }

        setTransactions((previous) => {
          if (undoAction.type === 'added') {
            return previous.filter(
              (transaction) => transaction.id !== undoAction.transaction.id
            );
          }
          return sortTransactionsNewestFirst([
            result.data,
            ...previous.filter((transaction) => transaction.id !== result.data.id),
          ]);
        });
        const actionType = undoAction.type;
        setUndoAction(null);
        if (undoTimeoutRef.current) {
          window.clearTimeout(undoTimeoutRef.current);
          undoTimeoutRef.current = null;
        }
        setDataError('');
        setSuccessMessage(
          actionType === 'added' ? 'Expense undone.' : 'Transaction restored.'
        );
        undoTimeoutRef.current = window.setTimeout(() => {
          setSuccessMessage('');
          undoTimeoutRef.current = null;
        }, 4000);
        setUndoingExpense(false);
    };

    const handleDeleteTransaction = async (id) => {
        setDataError('');
        const deletedTransaction = transactions.find((transaction) => transaction.id === id);
        if (!deletedTransaction) {
            setDataError('Could not find that transaction. Refresh and try again.');
            return;
        }

        const {data, error} = await supabase.from('transactions')
            .delete()
            .eq('id', id)
            .eq('user_id', session.user.id)
            .select('id')
            .maybeSingle();

        if(error || !data){
            if (error) console.error('Error deleting transaction:', error);
            setDataError('Could not delete transaction. Please try again.');
            return;
        }
        if (undoTimeoutRef.current) window.clearTimeout(undoTimeoutRef.current);
        setTransactions((prevTransactions) =>
          prevTransactions.filter((transaction) => transaction.id !== id)
        );
        setUndoAction({ type: 'deleted', transaction: deletedTransaction });
        setSuccessMessage('Transaction deleted.');
        undoTimeoutRef.current = window.setTimeout(() => {
          setSuccessMessage('');
          setUndoAction(null);
          undoTimeoutRef.current = null;
        }, 6000);
      };

    const handleUpdateTransaction = async (transactionId, changes) => {
        const { data, error } = await supabase
          .from('transactions')
          .update(changes)
          .eq('id', transactionId)
          .eq('user_id', session.user.id)
          .select('*')
          .maybeSingle();

        if (error || !data) {
          if (error) console.error('Error updating transaction:', error);
          return false;
        }

        setTransactions((previous) =>
          sortTransactionsNewestFirst(
            previous.map((transaction) =>
              transaction.id === transactionId ? data : transaction
            )
          )
        );
        setUndoAction(null);
        if (undoTimeoutRef.current) {
          window.clearTimeout(undoTimeoutRef.current);
          undoTimeoutRef.current = null;
        }
        setSuccessMessage('Transaction updated.');
        window.setTimeout(() => setSuccessMessage(''), 4000);
        return true;
    };

      //clears the auth token and sends the user back to login page
      const handleLogout = async () => {
       await supabase.auth.signOut();
        navigate('/login', {replace: true});
      };

    const handleIncomeEntriesChange = useCallback((entries) => {
        setIncomeEntries(
          entries.map(({ id, stream_id, account_id, amount, date }) => ({
            id,
            stream_id,
            account_id,
            amount,
            date,
          }))
        );
    }, [setIncomeEntries]);

    const handleAccountsChange = useCallback((nextAccounts) => {
        setAccounts(nextAccounts);
    }, []);

    const handleGoalContributionRecorded = useCallback((contribution) => {
        setGoalContributions((previous) => [
          contribution,
          ...previous.filter((row) => row.id !== contribution.id),
        ]);
        setGoalContributionError('');
    }, [setGoalContributions, setGoalContributionError]);

    const openAccountsForIncome = useCallback(() => {
        setReturnToIncomeAfterAccount(true);
        setActiveTab('accounts');
    }, [setReturnToIncomeAfterAccount, setActiveTab]);

    const returnToIncome = useCallback(() => {
        setReturnToIncomeAfterAccount(false);
        setActiveTab('income');
    }, [setReturnToIncomeAfterAccount, setActiveTab]);

    const updateTransactionsFilter = (key, value) => {
        const nextParams = new URLSearchParams(search);
        if (value) {
            nextParams.set(key, value);
        } else {
            nextParams.delete(key);
        }
        const query = nextParams.toString();
        navigate(`/dashboard/transactions${query ? `?${query}` : ''}`);
    };

    if (!session) {
        return null;
    }

      const normalizedSearch = searchQuery.trim().toLowerCase();
      const filteredTransactions = filterTransactions(transactions, {
        period: periodFilter,
        from: customFrom,
        to: customTo,
        category: categoryFilter,
        accountId: accountFilter,
        unassigned: unassignedFilter,
        search: searchQuery,
        accounts,
      });

      const transactionCategories = [...new Set(
        transactions.map((transaction) => transaction.category).filter(Boolean)
      )].sort((a, b) => a.localeCompare(b));
      const transactionFilterKey = [
        periodFilter,
        customFrom,
        customTo,
        categoryFilter,
        accountFilter,
        unassignedFilter,
        normalizedSearch,
      ].join('|');

      const clearTransactionsFilters = () => {
        setSearchQuery('');
        navigate('/dashboard/transactions');
      };

      const displayName =
        profile.full_name?.trim() ||
        session.user.user_metadata?.full_name ||
        session.user.email?.split('@')[0] ||
        'there';

      const overviewGreeting = metrics.remainingBudget == null
        ? `Welcome back, ${displayName}`
        : metrics.remainingBudget > 0
          ? `Welcome back, ${displayName} — ${formatMoney(metrics.remainingBudget, currency)} left this month`
          : metrics.remainingBudget < 0
            ? `Welcome back, ${displayName} — ${formatMoney(Math.abs(metrics.remainingBudget), currency)} over budget this month`
            : `Welcome back, ${displayName} — monthly budget used`;

      const transactionTableProps = {
        currency,
        transactions: filteredTransactions,
        accounts,
        categories: transactionCategories,
        searchQuery,
        onSearchChange: setSearchQuery,
        periodFilter,
        categoryFilter,
        accountFilter,
        unassignedFilter,
        customFrom,
        customTo,
        onFilterChange: updateTransactionsFilter,
        onClearFilters: clearTransactionsFilters,
        filterKey: transactionFilterKey,
        onDeleteTransaction: handleDeleteTransaction,
        onUpdateTransaction: handleUpdateTransaction,
        onExportCsv: () => handleExportCsv(filteredTransactions),
        exporting,
      };

      return (
        <div className='flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)] lg:flex-row lg:items-stretch'>
          <Sidebar
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onLogout={handleLogout}
            profile={profile}
            displayName={displayName}
          />
          <main
            id="main-content"
            className='min-h-0 min-w-0 flex-1 overflow-y-auto px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8'
          >
            <header className="dashboard-header mb-6 sm:mb-8">
              <div className="dashboard-header-greeting">
                {activeTab === 'overview' && (
                  <>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--hairline)] bg-[var(--surface)]">
                      {profile.avatar_url ? (
                        <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <User className="h-5 w-5 text-[var(--muted)]" />
                      )}
                    </div>
                    <p className="dashboard-greeting" title={overviewGreeting}>
                      {overviewGreeting}
                    </p>
                  </>
                )}
              </div>
              <div className="dashboard-header-actions">
                <button
                  type="button"
                  onClick={() => setActiveTab('add-expense')}
                  className="btn-primary dashboard-add-expense"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Add expense
                </button>
              </div>
            </header>

            <section className="space-y-6">
              {successMessage && (
                <div role="status" className="expense-save-toast">
                  <span>{successMessage}</span>
                  {undoAction && (
                    <button
                      type="button"
                      className="expense-undo-button"
                      onClick={handleUndoTransaction}
                      disabled={undoingExpense}
                    >
                      {undoingExpense ? 'Undoing…' : 'Undo'}
                    </button>
                  )}
                </div>
              )}
              {dataError && (
                <p role="alert" className="settings-toast settings-toast-error">
                  {dataError}
                </p>
            )}

            {dataLoading && activeTab !== 'transactions' ? (
                activeTab === 'analytics'
                  ? <div className="space-y-6"><ChartSkeleton /><ChartSkeleton /></div>
                  : <ListSkeleton rows={5} label="Loading dashboard data" />
            ) : (
              <>
                {activeTab === 'overview' && (
                  transactionsLoadError || incomeEntriesLoadError || accountsLoadError ? (
                    <RetryState
                      message="Some dashboard data could not load, so totals and recent activity are hidden."
                      onRetry={retryDashboardData}
                    />
                  ) : <div className="overview-content">
                    <section className="overview-budget-card" aria-label="Budget summary">
                      <div className="overview-budget-heading">
                        <div>
                          <h2 className="panel-title">Budget</h2>
                          <p className="panel-subtitle">Current budget period</p>
                        </div>
                        <button
                          type="button"
                          className="overview-text-link"
                          onClick={() => setActiveTab('budgets')}
                        >
                          {monthlyBudget == null ? 'Set budget' : 'Edit budget'}
                        </button>
                      </div>
                      {metrics.remainingBudget == null ? (
                        <p className="overview-budget-unset">
                          Set a budget to see what’s left for this period.
                        </p>
                      ) : (
                        <>
                          <p className={`overview-budget-summary ${metrics.remainingBudget < 0 ? 'text-[var(--danger)]' : ''}`}>
                            {formatMoney(metrics.remainingBudget, currency)} left · {daysLeft} days · about{' '}
                            {formatMoney(perDayBudget, currency)} a day
                          </p>
                          <div
                            className="overview-progress-track"
                            role="progressbar"
                            aria-label="Budget spent"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.min(100, Math.round(budgetProgressPercent))}
                            aria-valuetext={`${Math.round(budgetProgressPercent)}% of budget spent`}
                          >
                            <div
                              className="overview-progress-fill"
                              style={{
                                width: `${Math.min(100, budgetProgressPercent)}%`,
                                backgroundColor: `var(--${budgetProgressTone})`,
                              }}
                            />
                          </div>
                          <p className="overview-budget-footnote">
                            {formatMoney(metrics.totalExpenses, currency)} spent of {formatMoney(metrics.monthlyBudget, currency)}
                          </p>
                        </>
                      )}
                    </section>

                    <section className="overview-ledger" aria-label="This period">
                      <div className="overview-ledger-row">
                        <span>Spent this period</span>
                        <span>{formatMoney(metrics.totalExpenses, currency)}</span>
                      </div>
                      <div className="overview-ledger-row">
                        <span>Income this period</span>
                        <span className={metrics.totalIncome < 0 ? 'text-[var(--danger)]' : 'text-[var(--income)]'}>
                          {formatMoney(metrics.totalIncome, currency)}
                        </span>
                      </div>
                      <div className="overview-ledger-row">
                        <span>Net this period</span>
                        <span className={metrics.netPeriod < 0 ? 'text-[var(--danger)]' : 'text-[var(--income)]'}>
                          {formatMoney(metrics.netPeriod, currency)}
                        </span>
                      </div>
                    </section>

                    {unassignedSummary.count > 0 && (
                      <div className="overview-unassigned-notice" role="status">
                        <p>
                          {unassignedSummary.count} older {unassignedSummary.count === 1 ? 'record has' : 'records have'} no account ({formatMoney(unassignedSummary.amount, currency)}).
                        </p>
                        <Link
                          to="/dashboard/transactions?filter=unassigned"
                          className="overview-text-link"
                        >
                          Assign them
                        </Link>
                      </div>
                    )}

                    <section className="overview-list-section" aria-labelledby="biggest-changes-title">
                      <h2 id="biggest-changes-title" className="panel-title">Biggest changes</h2>
                      {categoryChanges.length === 0 ? (
                        <p className="panel-muted">No category spending changes from last month yet.</p>
                      ) : (
                        <ul className="overview-divided-list">
                          {categoryChanges.map((item) => (
                            <li key={item.category} className="overview-list-row">
                              <Link
                                to={`/dashboard/transactions?category=${encodeURIComponent(item.category)}`}
                                className="overview-row-link"
                              >
                                <span>
                                  {item.category}: {formatMoney(item.current, currency)} vs {formatMoney(item.previous, currency)} last month (
                                  <span className={item.change < 0 ? 'text-[var(--income)]' : ''}>
                                    {item.change > 0 ? '+' : ''}{formatMoney(item.change, currency)}
                                  </span>
                                  )
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="overview-list-section" aria-labelledby="recent-transactions-title">
                      <h2 id="recent-transactions-title" className="panel-title">Last 5 transactions</h2>
                      {transactions.length === 0 ? (
                        <EmptyState
                          title="No transactions yet"
                          description="Your latest expenses will appear here."
                        />
                      ) : (
                        <ul className="overview-divided-list">
                          {transactions.slice(0, 5).map((transaction) => {
                            const amount = Number(transaction.amount || 0);
                            return (
                              <li key={transaction.id} className="overview-list-row">
                                <div className="overview-transaction-info">
                                  <span className="overview-transaction-category">{transaction.category || 'Other'}</span>
                                  <span className="overview-transaction-description">
                                    {transaction.description || 'Expense'} · {transaction.date}
                                  </span>
                                  <span className="overview-transaction-account">
                                    {accounts.find((account) => account.id === transaction.account_id)?.name || 'Unassigned'}
                                  </span>
                                </div>
                                <span className={amount < 0 ? 'text-[var(--danger)]' : 'overview-transaction-amount'}>
                                  {formatMoney(amount, currency)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  </div>
                )}

            {activeTab === 'add-expense' && (
                <AddExpenseForm
                  currency={currency}
                  onAddTransaction={handleAddTransaction}
                  onCancel={closeExpenseForm}
                  accounts={accounts}
                  lastUsedAccountId={lastUsedAccountId}
                  onManageAccounts={() => {
                    setReturnToIncomeAfterAccount(false);
                    setActiveTab('accounts');
                  }}
                />
            )}

            {activeTab === 'transactions' && (
                <TransactionTable
                  {...transactionTableProps}
                  loading={dataLoading}
                  loadError={transactionsLoadError}
                  onRetry={retryDashboardData}
                />
            )}

            {activeTab === 'income' && (
                <ErrorBoundary fallback="Could not load income. Please reload.">
                  <Suspense fallback={<ListSkeleton rows={4} label="Loading income" />}>
                    <Income
                      currency={currency}
                      userId={session.user.id}
                      accounts={accounts}
                      accountsLoadError={accountsLoadError}
                      onRetryDashboardData={retryDashboardData}
                      onEntriesChange={handleIncomeEntriesChange}
                      onManageAccounts={openAccountsForIncome}
                    />
                  </Suspense>
                </ErrorBoundary>
            )}

            {activeTab === 'accounts' && (
                <div className="accounts-page">
                  <header className="accounts-page-heading">
                    <h2 className="panel-title">Accounts</h2>
                    <p className="panel-subtitle">
                      Add accounts manually and track where income arrives and expenses are paid from.
                    </p>
                  </header>
                  <ErrorBoundary fallback="Could not load accounts. Please reload.">
                    <Suspense fallback={<ListSkeleton rows={3} label="Loading accounts" />}>
                      <Accounts
                        currency={currency}
                        userId={session.user.id}
                        accounts={accounts}
                        transactions={transactions}
                        incomeEntries={incomeEntries}
                        goalContributions={goalContributions}
                        goalContributionError={goalContributionError}
                        loading={dataLoading}
                        loadError={accountsLoadError || transactionsLoadError || incomeEntriesLoadError}
                        onRetry={retryDashboardData}
                        onAccountsChange={handleAccountsChange}
                        onTransactionsChange={setTransactions}
                        onIncomeEntriesChange={setIncomeEntries}
                        onGoalContributionsChange={setGoalContributions}
                        showReturnToIncome={returnToIncomeAfterAccount}
                        onReturnToIncome={returnToIncome}
                      />
                    </Suspense>
                  </ErrorBoundary>
                </div>
            )}

             {activeTab === 'budgets' && (
                <ErrorBoundary fallback="Could not load budgets. Please reload.">
                  <Suspense fallback={<ListSkeleton rows={4} label="Loading budgets" />}>
                    <Budgets
                      currency={currency}
                      transactions={transactions}
                      userId={session.user.id}
                      budgetResetDay={budgetResetDay}
                      monthlyBudget={monthlyBudget}
                      accounts={accounts}
                      incomeEntries={incomeEntries}
                      goalContributions={goalContributions}
                      goalContributionError={goalContributionError}
                      transactionsLoadError={transactionsLoadError}
                      referenceDataLoadError={accountsLoadError || incomeEntriesLoadError}
                      loading={dataLoading}
                      onRetry={retryDashboardData}
                      onGoalContributionsChange={setGoalContributions}
                      onGoalContributionRecorded={handleGoalContributionRecorded}
                      onSaveMonthlyBudget={handleSaveMonthlyBudget}
                      savingMonthlyBudget={savingBudget}
                    />
                  </Suspense>
                </ErrorBoundary>
            )}

            {activeTab === 'analytics' && (
              <ErrorBoundary fallback="Could not load analytics. Please reload.">
                <Suspense fallback={<ListSkeleton rows={4} label="Loading analytics" />}>
                  <Analytics
                    currency={currency}
                    transactions={transactions}
                    monthlyBudget={monthlyBudget}
                    budgetResetDay={budgetResetDay}
                    loading={dataLoading}
                    loadError={transactionsLoadError}
                    onRetry={retryDashboardData}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeTab === 'settings' && (
              <ErrorBoundary fallback="Could not load settings. Please reload.">
                <Suspense fallback={<ListSkeleton rows={4} label="Loading settings" />}>
                  <Settings
                    userId={session.user.id}
                    monthlyBudget={monthlyBudget}
                    onPrefsSaved={handlePrefsSaved}
                    onProfileSaved={(nextProfile) => setProfile(nextProfile)}
                  />
                </Suspense>
              </ErrorBoundary>
            )}

            {activeTab === 'help' && (
              <ErrorBoundary fallback="Could not load help. Please reload.">
                <Suspense fallback={<ListSkeleton rows={4} label="Loading help" />}>
                  <HelpPanel />
                </Suspense>
              </ErrorBoundary>
            )}

        </>
        )}   
      </section>
     </main>

    </div>
    );
}

    export default Dashboard;