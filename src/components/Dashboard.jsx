//THIS IS A PARENT THAT TIES EVERYTHING TOGETHER

// Hook - special function in React starts with the word "use" let JavaScript functions hook into React features
//Hooks {useNavigate} - a tool from react-router-dom that lets code to send the user to a different page/route
// {useState} - lets components remember a value between renders and re-render when that value changes
// {useMemo} - lets a component cache the results of a calculation
// {useEffect} - things that need to happen after the screen has updated

import { Component, Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import { formatCurrency } from './formatCurrency';
import {
  filterTransactionsByBudgetPeriod,
  formatBudgetPeriodLabel,
} from '../utils/budgetPeriod';

// import all five child components to be used
import {supabase} from '../supabaseClient';
import { useAuth } from '../auth/AuthContext';
import Sidebar from './Sidebar';
import MetricCards from './MetricCards';
import AddExpenseForm from './AddExpenseForm';
import TransactionTable from './TransactionTable';
import ConfirmDialog from './ConfirmDialog';
const ExpenseCharts = lazy(() => import('./ExpenseCharts'));
const Budgets = lazy(() => import('./Budgets'));
const Analytics = lazy(() => import('./Analytics'));
const Settings = lazy(() => import('./Settings'));

const MONTHLY_BUDGET = 2000;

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
    this.state = { hasError: false };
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
        <div className="error-boundary">
          {this.props.fallback || 'Something went wrong. Please refresh the page.'}
        </div>
      );
    }

    return this.props.children;
  }
}

function Dashboard(){
    const navigate = useNavigate();
    const { session } = useAuth();

    const [transactions, setTransactions] = useState([]);
    const [dataLoading, setDataLoading] = useState(true);
    const [dataError, setDataError] = useState('');
    const [activeTab, setActiveTab] = useState('overview');
    const [searchQuery, setSearchQuery] = useState('');
    const [monthlyBudget, setMonthlyBudget] = useState(MONTHLY_BUDGET);
    const [budgetResetDay, setBudgetResetDay] = useState(1);
    const [exporting, setExporting] = useState(false);
    const [profile, setProfile] = useState({ full_name: '', avatar_url: '' });
    const [pendingDeleteId, setPendingDeleteId] = useState(null);

    const handlePrefsSaved = (prefs) => {
        if (prefs.currency) setCurrency(prefs.currency);
        if (prefs.monthly_budget != null) setMonthlyBudget(prefs.monthly_budget);
        if (prefs.budget_reset_day != null) setBudgetResetDay(prefs.budget_reset_day);
    };

    // --- Fetch transactions once a session exists--------------

    useEffect(() =>{
        if(!session) return;

            let cancelled = false;

            const fetchTransaction = async () => {
                setDataLoading(true);
                setDataError('');

                const {data, error} = await supabase
                    .from('transactions')
                    .select('*')
                    .eq('user_id', session.user.id)
                    .order('date', { ascending: false });

            if(cancelled) return;

            if(error){
                setDataError('Could not load transaction. Please try again. ');
            }else{
                setTransactions(sortTransactionsNewestFirst(data || []));
            }
            setDataLoading(false);
        };

        fetchTransaction();

        return () => { cancelled = true; };
    },[session])


    const [successMessage, setSuccessMessage] = useState('');
    const [currency, setCurrency] = useState('ZAR');

    // Current budget period based on reset day (filters overview metrics + charts).
    const periodTransactions = useMemo(
      () => filterTransactionsByBudgetPeriod(transactions, budgetResetDay),
      [transactions, budgetResetDay]
    );

    const periodLabel = useMemo(
      () => formatBudgetPeriodLabel(budgetResetDay),
      [budgetResetDay]
    );

    // ------------------Derived Data-----------------
      const metrics = useMemo(() => {
        const totalExpenses = periodTransactions.reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );
        const balance = monthlyBudget - totalExpenses;

        return { totalExpenses, monthlyBudget, balance };
      }, [periodTransactions, monthlyBudget]);

    useEffect(() => {
        if(!session) return;

        const loadPreferences = async () =>{
            const {data, error} = await supabase.from('user_preferences')
            .select('currency, monthly_budget, budget_reset_day')
            .eq('user_id', session.user.id)
            .maybeSingle();

            if (!error && data) {
                if(data.currency) setCurrency(data.currency);
                if(data.monthly_budget != null) setMonthlyBudget(Number(data.monthly_budget));
                if(data.budget_reset_day != null) setBudgetResetDay(Number(data.budget_reset_day));
            }
        };
        loadPreferences();

    },[session])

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
            setTransactions((prev) => sortTransactionsNewestFirst([inserted, ...prev]));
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

    const handleExportCsv = () => {
        if (!transactions || transactions.length === 0) {
            return;
        }

        setExporting(true);
        const rows = [
            ['Date', 'Category', 'Description', 'Amount'],
            ...transactions.map((tx) => [
                tx.date,
                tx.category,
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

const overBudget = metrics.balance < 0;

    const handleAddTransaction = async (newTransaction) => {
        setDataError('');

        const {data, error} = await supabase
        .from('transactions')
        .insert([{...newTransaction, user_id: session.user.id}])
        .select('*');

        
        if(error){
            console.error('Error adding transaction:', error);
            setDataError('Could not add transaction. Please try again. ');
            return;
        }

        if (data && data.length > 0) {
            setTransactions(prev => sortTransactionsNewestFirst([...data, ...prev]));
        }

        const successText = `Added ${formatCurrency(newTransaction.amount, currency)} for ${newTransaction.description}.`;
        setSuccessMessage(successText);
        window.setTimeout(() => setSuccessMessage(''), 4000);

        setActiveTab('overview');
    };


    const handleDeleteTransaction = async (id) => {
        setDataError('');

        const {error} = await supabase.from('transactions')
            .delete()
            .eq('id', id)
            .eq('user_id', session.user.id);

            if(error){
                setDataError('Could not delete transaction. Please try again.');
                return;
            }
        setTransactions((prevTransactions) =>
        prevTransactions.filter((t) => t.id !== id)
        );
      };

    const requestDeleteTransaction = (id) => {
        setPendingDeleteId(id);
    };

    const confirmDeleteTransaction = async () => {
        const id = pendingDeleteId;
        setPendingDeleteId(null);
        if (id != null) {
            await handleDeleteTransaction(id);
        }
    };

      //clears the auth token and sends the user back to login page
      const handleLogout = async () => {
       await supabase.auth.signOut();
        navigate('/login', {replace: true});
      };


    if (!session) {
        return null;
    }

    // used in my search bar
      const filteredTransactions = transactions.filter(transaction => 
        (transaction.description || '').toLowerCase().includes(searchQuery.toLowerCase() || '') || 
        (transaction.category || '').toLowerCase().includes(searchQuery.toLowerCase() || ''));

      const displayName =
        profile.full_name?.trim() ||
        session.user.user_metadata?.full_name ||
        session.user.email?.split('@')[0] ||
        'there';

      return (
        <div className='flex min-h-screen flex-col bg-linear-to-br from-sky-100 via-slate-200 to-slate-700 text-slate-900 lg:flex-row lg:items-stretch'>
          <Sidebar activeTab = {activeTab} onTabChange={setActiveTab} onLogout= {handleLogout}/>
          <main
            id="main-content"
            className='min-h-0 min-w-0 flex-1 overflow-y-auto px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8'
          >
            <header className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-500/40 bg-slate-700/80 shadow-sm ring-1 ring-slate-600/50">
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div>
                  <p className="text-md font-bold tracking-wide text-emerald-600">
                    Welcome back, <span className="font-bold text-emerald-600">{displayName}</span>
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-700">A modern view of your expenses and budget.</p>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('add-expense')}
                  className={`btn-primary px-5 py-3 ${
                    activeTab === 'add-expense' ? 'ring-2 ring-indigo-300' : ''
                  }`}
                >
                  + Add New Expense
                </button>
                {(activeTab === 'overview' || activeTab === 'transactions') && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={exporting || transactions.length === 0}
                    className="btn-secondary px-5 py-3 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {exporting ? 'Exporting...' : 'Export CSV'}
                  </button>
                )}
                {activeTab === 'transactions' && (
                  <div className="relative w-full sm:w-72">
                    <input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      className="search-field"
                      placeholder="Search by description or category"
                    />
                  </div>
                )}
              </div>
            </header>

            <section className="space-y-6">
              {successMessage && (
                <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
                  {successMessage}
                </p>
              )}
              {dataError && (
                <p role="alert" className='rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-200'>
                  {dataError}
                </p>
            )}

            {dataLoading ? (
                <p className="text-sm text-slate-700" aria-live="polite">Loading transactions…</p>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <div className="w-full space-y-6">
                    <div className="w-full xl:w-[90%]">
                      <div className="grid gap-6">
                        <div className="dashboard-panel">
                          <MetricCards
                            metrics={metrics}
                            currency={currency}
                            warning={overBudget}
                            periodLabel={periodLabel}
                          />
                        </div>

                        <div className="dashboard-panel">
                          <Suspense fallback={<p className="panel-muted">Loading charts…</p>}>
                            <ExpenseCharts
                              transactions={periodTransactions}
                              currency={currency}
                              periodLabel={periodLabel}
                            />
                          </Suspense>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

            {activeTab === 'add-expense' && (
                <div className="w-full xl:w-3/4">
                <AddExpenseForm
                  onAddTransaction={handleAddTransaction}
                  onCancel={() => setActiveTab('overview')}
                  currency={currency}
                />
                </div>
            )}

            {activeTab === 'transactions' && (
                <TransactionTable 
                  transactions={filteredTransactions} 
                  onDeleteTransaction={requestDeleteTransaction}
                  currency={currency}
                  emptyMessage={searchQuery ? 'No matching transactions found.' : 'No transactions yet. Add one to get started.'}
                />
            )}

             {activeTab === 'budgets' && (
                <div className="grid gap-6">
                  <div className="dashboard-panel">
                    <h2 className="panel-title">Budgets</h2>
                    <p className="panel-subtitle mt-2">Review and adjust your current budget allocations.</p>
                    <div className="mt-6">
                      <ErrorBoundary fallback="Could not load budgets. Please reload.">
                        <Suspense fallback={<div className="dashboard-panel-inner panel-muted">Loading budgets…</div>}>
                          <Budgets
                            transactions={transactions}
                            userId={session.user.id}
                            currency={currency}
                            budgetResetDay={budgetResetDay}
                          />
                        </Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                </div>
            )}

            {activeTab === 'analytics' && (
                <div className="grid gap-6">
                  <div className="dashboard-panel">
                    <h2 className="panel-title">Analytics</h2>
                    <p className="panel-subtitle mt-2">View spending trends and performance insights.</p>
                    <div className="mt-6">
                      <ErrorBoundary fallback="Could not load analytics. Please reload.">
                        <Suspense fallback={<div className="dashboard-panel-inner panel-muted">Loading analytics…</div>}>
                          <Analytics transactions={transactions} currency={currency} />
                        </Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                </div>
            )}

            {activeTab === 'settings' && (
                <div className="grid gap-6">
                  <div className="dashboard-panel">
                    <h2 className="panel-title">Settings</h2>
                    <p className="panel-subtitle mt-2">Manage preferences, account details, and logout options.</p>
                    <div className="mt-6">
                      <ErrorBoundary fallback="Could not load settings. Please reload.">
                        <Suspense fallback={<div className="dashboard-panel-inner panel-muted">Loading settings…</div>}>
                          <Settings
                            userId={session.user.id}
                            onLogout={handleLogout}
                            currency={currency}
                            onPrefsSaved={handlePrefsSaved}
                          />
                        </Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                </div>
            )}

        </>
        )}   
      </section>
     </main>

     <ConfirmDialog
       open={pendingDeleteId != null}
       title="Delete transaction?"
       message="This permanently removes the expense from your history. This cannot be undone."
       confirmLabel="Delete"
       danger
       onCancel={() => setPendingDeleteId(null)}
       onConfirm={confirmDeleteTransaction}
     />
    </div>
    );
}

    export default Dashboard;