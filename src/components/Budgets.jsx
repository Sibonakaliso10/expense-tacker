// Budgets.jsx 
// Lets the user set a monthly budget per category (with optional 
// rollover), shows this month's spend-vs-budget progress, a 
// multi-month history table, and savings-goal creation + progress. 
// 
// Props: 
//   transactions - the array already fetched by Dashboard for this user 
//   userId       - the logged-in user's id (session.user.id) 
import { useState, useEffect, useMemo } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { CATEGORY_OPTIONS } from '../constants';
import { formatMoney } from '../lib/money';
import {
  filterTransactionsByBudgetPeriod,
  getBudgetPeriod,
  getBudgetPeriodFromStartKey,
  getPreviousBudgetPeriod,
  formatBudgetPeriodLabel,
  isDateInBudgetPeriod,
} from '../utils/budgetPeriod';
import { getTodayDateInputValue } from '../utils/dateUtils';
import { calculateAccountTotals } from '../utils/accountBalances';
import EmptyState from './EmptyState';
import ConfirmDialog from './ConfirmDialog';
import {
  Badge,
  Button,
  DateInput,
  Field,
  MoneyInput,
  Section,
  Select,
  TextInput,
} from './ui';
import { ListSkeleton, RetryState, UndoToast } from './AsyncStates';

function SectionHeading({ title, description, as: Tag = 'h2', className = 'panel-title', wrapperClassName = 'mb-5' }) {
  return (
    <div className={wrapperClassName}>
      <Tag className={`${className} mb-1`}>{title}</Tag>
      {description && <p className="panel-subtitle">{description}</p>}
    </div>
  );
}

function formatHistoryPeriod(startKey) {
  const period = getBudgetPeriodFromStartKey(startKey);
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    year: 'numeric',
  }).format(period.startInclusive);
}

function getBudgetPeriodSpent(category, period, transactions) {
  return transactions
    .filter((transaction) =>
      transaction.category === category &&
      isDateInBudgetPeriod(transaction.date, period)
    )
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);
}

function getEffectiveBudgetLimit(category, periodStartKey, history, transactions, resetDay, seen = new Set()) {
  const budget = history.find((row) => row.category === category && row.month === periodStartKey);
  if (!budget || seen.has(periodStartKey)) return Number(budget?.amount || 0);
  seen.add(periodStartKey);

  const period = getBudgetPeriodFromStartKey(periodStartKey);
  const previous = getPreviousBudgetPeriod(resetDay, period.startInclusive);
  const previousBudget = history.find(
    (row) => row.category === category && row.month === previous.startKey
  );
  const rollover = previousBudget?.rollover_enabled
    ? Math.max(
        0,
        getEffectiveBudgetLimit(category, previous.startKey, history, transactions, resetDay, seen) -
          getBudgetPeriodSpent(category, previous, transactions)
      )
    : 0;

  return Number(budget.amount || 0) + rollover;
}

function getDaysUntilDate(dateKey, referenceDate = new Date()) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day);
  const today = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((target - today) / 86_400_000);
}

function formatGoalDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

function Budgets({
  currency = 'SZL',
  transactions,
  userId,
  budgetResetDay = 1,
  monthlyBudget,
  onSaveMonthlyBudget,
  savingMonthlyBudget,
  accounts = [],
  incomeEntries = [],
  goalContributions = [],
  goalContributionError = '',
  transactionsLoadError = '',
  referenceDataLoadError = '',
  loading: dashboardLoading = false,
  onRetry,
  onGoalContributionsChange,
  onGoalContributionRecorded,
}) {
    const currentPeriod = useMemo(() => getBudgetPeriod(budgetResetDay), [budgetResetDay]);
    const previousPeriod = useMemo(
      () => getPreviousBudgetPeriod(budgetResetDay),
      [budgetResetDay]
    );
    const periodLabel = useMemo(() => formatBudgetPeriodLabel(budgetResetDay), [budgetResetDay]);
    const periodTransactions = useMemo(
      () => filterTransactionsByBudgetPeriod(transactions, budgetResetDay),
      [transactions, budgetResetDay]
    );
    const accountTotals = useMemo(
      () => calculateAccountTotals(accounts, incomeEntries, transactions, goalContributions),
      [accounts, incomeEntries, transactions, goalContributions]
    );
    
    const [budgets, setBudgets] = useState([]);
    const [goals, setGoals] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');
    const [retryKey, setRetryKey] = useState(0);
    const [suggestedCarryovers, setSuggestedCarryovers] = useState([]);
    const [acknowledgedCarryovers, setAcknowledgedCarryovers] = useState([]);
    const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
    const [overallSheetOpen, setOverallSheetOpen] = useState(false);
    const [overallDraft, setOverallDraft] = useState('');
    const [savingOverallBudget, setSavingOverallBudget] = useState(false);
    const [overallBudgetError, setOverallBudgetError] = useState('');
    
    const [budgetForm, setBudgetForm] = useState({ 
        category: '',
        amount: '', 
        rollover_enabled: false, 
    }); 
    const [savingBudget, setSavingBudget] = useState(false); 
    
    const [goalForm, setGoalForm] = useState({ 
        name: '', 
        target_amount: '', 
        target_date: getTodayDateInputValue(),
        has_target_date: true,
    }); 
    const [savingGoal, setSavingGoal] = useState(false);
    // Per-goal contribution drafts: { [goalId]: '100' }
    const [contributionDrafts, setContributionDrafts] = useState({});
    const [contributionAccountDrafts, setContributionAccountDrafts] = useState({});
    const [activeContributionGoalId, setActiveContributionGoalId] = useState(null);
    const [contributionError, setContributionError] = useState('');
    const [savingContributionId, setSavingContributionId] = useState(null);
    const [editingGoalId, setEditingGoalId] = useState(null);
    const [goalEditDraft, setGoalEditDraft] = useState({
      name: '',
      target_amount: '',
      target_date: getTodayDateInputValue(),
      has_target_date: false,
    });
    const [savingGoalEditId, setSavingGoalEditId] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null); 
    const [undoAction, setUndoAction] = useState(null);
    const [undoingDelete, setUndoingDelete] = useState(false);
    
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadError('');

      const [budgetRes, goalRes, historyRes] = await Promise.all([
        supabase.from('budgets').select('*').eq('user_id', userId).eq('month', currentPeriod.startKey),
        supabase.from('budget_goals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('budgets').select('*').eq('user_id', userId).order('month', { ascending: false }).limit(60),
      ]);

      if (budgetRes.error || goalRes.error || historyRes.error) {
        if (!cancelled) {
          setLoadError('Budget data could not load.');
          setLoading(false);
        }
        return;
      }

      let currentBudgets = budgetRes.data || [];
      let historicalBudgets = historyRes.data || [];
      const today = new Date();
      const legacyCurrentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      const legacyRows = currentPeriod.startKey === legacyCurrentMonth
        ? []
        : historicalBudgets.filter((row) =>
            row.month === legacyCurrentMonth &&
            !currentBudgets.some((budget) => budget.category === row.category)
          );
      const migratedRows = [];

      for (const row of legacyRows) {
        const { data, error: migrationError } = await supabase
          .from('budgets')
          .update({ month: currentPeriod.startKey })
          .eq('id', row.id)
          .eq('user_id', userId)
          .select()
          .maybeSingle();

        if (migrationError) {
          console.error('Failed updating a legacy budget period:', migrationError);
          if (!cancelled) setLoadError('Existing budgets could not be updated for this period.');
          continue;
        }
        if (data) migratedRows.push(data);
      }

      if (migratedRows.length > 0) {
        const migratedIds = new Set(migratedRows.map((row) => row.id));
        currentBudgets = [...currentBudgets, ...migratedRows];
        historicalBudgets = [
          ...migratedRows,
          ...historicalBudgets.filter((row) => !migratedIds.has(row.id)),
        ];
      }
      const priorBudgets = historicalBudgets.filter((budget) => budget.month === previousPeriod.startKey);
      const missingCategories = priorBudgets.filter(
        (prior) => !currentBudgets.some((budget) => budget.category === prior.category)
      );
      let carriedBudgets = [];

      if (missingCategories.length > 0) {
        const { data, error: carryError } = await supabase
          .from('budgets')
          .upsert(
            missingCategories.map((budget) => ({
              user_id: userId,
              category: budget.category,
              amount: budget.amount,
              month: currentPeriod.startKey,
              rollover_enabled: Boolean(budget.rollover_enabled),
            })),
            { onConflict: 'user_id,category,month' }
          )
          .select();

        if (carryError) {
          console.error('Failed carrying budgets into the current period:', carryError);
          if (!cancelled) setLoadError('Budgets could not be carried into this period.');
        } else {
          carriedBudgets = data || [];
        }
      }

      if (!cancelled) {
        setBudgets([...currentBudgets, ...carriedBudgets]);
        setGoals(goalRes.data || []);
        setHistory([...carriedBudgets, ...historicalBudgets]);
        setSuggestedCarryovers(
          missingCategories.map(({ category, amount }) => ({ category, amount }))
        );
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [userId, currentPeriod.startKey, previousPeriod.startKey, retryKey]);

  useEffect(() => {
    if (!budgetSheetOpen && !overallSheetOpen && activeContributionGoalId == null) return undefined;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setBudgetSheetOpen(false);
        setOverallSheetOpen(false);
        setActiveContributionGoalId(null);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [budgetSheetOpen, overallSheetOpen, activeContributionGoalId]);
  
  // ---- Spend per category for the current budget period ---- 
  const spentByCategory = useMemo(() => { 
    const totals = {}; 
    periodTransactions.forEach((t) => { 
      totals[t.category] = (totals[t.category] || 0) + Number(t.amount || 0); 
    }); 
    return totals; 
  }, [periodTransactions]); 
  const totalPeriodSpend = useMemo(
    () => periodTransactions.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0),
    [periodTransactions]
  );
  const overallLeft = monthlyBudget == null ? null : Number(monthlyBudget) - totalPeriodSpend;
  
  const rolloverByCategory = useMemo(() => {
    const rollovers = {};
    budgets.forEach((budget) => {
      const effectiveLimit = getEffectiveBudgetLimit(
        budget.category,
        budget.month,
        history,
        transactions,
        budgetResetDay
      );
      rollovers[budget.category] = Math.max(0, effectiveLimit - Number(budget.amount));
    });

    return rollovers;
  }, [budgets, history, transactions, budgetResetDay]);
  
  // ---- Handlers: budget form ---- 
  const handleBudgetFormChange = (event) => { 
    const { name, value, type, checked } = event.target; 
    setBudgetForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value })); 
    setError('');
  }; 

  const openNewBudgetSheet = () => {
    setBudgetForm({ category: '', amount: '', rollover_enabled: false });
    setError('');
    setBudgetSheetOpen(true);
  };
  
  const handleBudgetSubmit = async (event) => { 
    event.preventDefault(); 
    
    if (!budgetForm.category) {
      setError('Choose a category.');
      return;
    }

    if (!Number.isFinite(Number(budgetForm.amount)) || Number(budgetForm.amount) <= 0) {
      setError('Enter a budget amount greater than 0.');
      return; 
    } 
    
    setSavingBudget(true); 
    setError(''); 
    
    const { data, error: upsertError } = await supabase 
      .from('budgets') 
      .upsert( 
        { 
          user_id: userId, 
          category: budgetForm.category, 
          amount: parseFloat(budgetForm.amount), 
          month: currentPeriod.startKey,
          rollover_enabled: budgetForm.rollover_enabled,
        }, 
        { onConflict: 'user_id,category,month' } 
      ) 
      .select(); 
      
    if (upsertError) { 
      console.error('Failed saving budget:', upsertError); 
      setError('Could not save budget. Please try again.'); 
    } else if (data && data.length > 0) { 
      setBudgets((prev) => [...prev.filter((b) => b.category !== budgetForm.category), data[0]]);
      setHistory((prev) => [data[0], ...prev.filter((row) => row.id !== data[0].id)]);
      setAcknowledgedCarryovers((prev) => [...prev, budgetForm.category]);
      setBudgetForm({ category: '', amount: '', rollover_enabled: false });
      setBudgetSheetOpen(false);
    } 
    setSavingBudget(false); 
  }; 

  const handleSaveOverallBudget = async (event) => {
    event.preventDefault();
    const amount = Number(overallDraft);
    if (!Number.isFinite(amount) || amount <= 0) {
      setOverallBudgetError('Enter an overall limit greater than zero.');
      return;
    }

    setSavingOverallBudget(true);
    setOverallBudgetError('');
    const saved = await onSaveMonthlyBudget(amount);
    if (saved) {
      setOverallSheetOpen(false);
    } else {
      setOverallBudgetError('Could not save the overall limit. Please try again.');
    }
    setSavingOverallBudget(false);
  };
  
  // ---- Handlers: goal form ---- 
  const handleGoalFormChange = (event) => { 
    const { name, value, type, checked } = event.target;
    setGoalForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }; 
  
  const handleGoalSubmit = async (event) => { 
    event.preventDefault(); 
    
    const name = goalForm.name.trim();
    const targetAmount = Number(goalForm.target_amount);
    if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) {
      setError('Enter a goal name and a target greater than zero.');
      return; 
    } 
    if (goalForm.has_target_date && !goalForm.target_date) {
      setError('Choose a target date or select no target date.');
      return;
    }
    
    setSavingGoal(true); 
    setError(''); 
    
    const { data, error: insertError } = await supabase 
      .from('budget_goals') 
      .insert([ 
        { 
          user_id: userId, 
          name,
          target_amount: targetAmount,
          target_date: goalForm.has_target_date ? goalForm.target_date : null,
          current_amount: 0,
        }, 
      ]) 
      .select(); 
      
    if (insertError) { 
      console.error('Failed creating goal:', insertError); 
      setError('Could not create goal. Please try again.'); 
    } else if (data && data.length > 0) { 
      setGoals((prev) => [data[0], ...prev]); 
      setGoalForm({
        name: '',
        target_amount: '',
        target_date: getTodayDateInputValue(),
        has_target_date: true,
      });
    } 
    setSavingGoal(false); 
  };

  const handleContributionChange = (goalId, value) => {
    setContributionDrafts((prev) => ({ ...prev, [goalId]: value }));
  };

  const openContributionSheet = (goalId) => {
    setContributionDrafts((prev) => ({ ...prev, [goalId]: '' }));
    setContributionAccountDrafts((prev) => ({ ...prev, [goalId]: '' }));
    setContributionError('');
    setActiveContributionGoalId(goalId);
  };

  const handleAddContribution = async (goalId) => {
    const amount = Math.round(Number(contributionDrafts[goalId]) * 100) / 100;
    const accountId = contributionAccountDrafts[goalId];

    if (!Number.isFinite(amount) || amount <= 0) {
      setContributionError('Enter a contribution amount greater than zero.');
      return;
    }

    if (!accountId) {
      setContributionError('Choose an account for this contribution.');
      return;
    }

    const goal = goals.find((g) => g.id === goalId);
    const account = accounts.find((item) => item.id === accountId);
    const balance = accountTotals[accountId]?.balance;
    if (!goal || !account || balance == null) {
      setContributionError('Choose an available account and try again.');
      return;
    }
    if (amount > balance) {
      setContributionError('The contribution is greater than the selected account balance.');
      return;
    }

    setSavingContributionId(goalId);
    setContributionError('');

    const { data, error: contributionSaveError } = await supabase.rpc(
      'record_goal_contribution',
      {
        p_goal_id: goalId,
        p_account_id: accountId,
        p_amount: amount,
      }
    );

    if (contributionSaveError) {
      console.error('Failed recording goal contribution:', contributionSaveError);
      setContributionError(
        contributionSaveError.message?.includes('Insufficient account balance')
          ? 'The account balance changed. Enter a smaller contribution.'
          : 'Could not save this contribution. Check that supabase/goal-contributions.sql is installed.'
      );
    } else if (data?.goal && data?.contribution) {
      setGoals((prev) => prev.map((item) => (item.id === goalId ? data.goal : item)));
      onGoalContributionRecorded?.(data.contribution);
      setContributionDrafts((prev) => ({ ...prev, [goalId]: '' }));
      setActiveContributionGoalId(null);
    } else {
      setContributionError('The contribution could not be confirmed. Please refresh and check the account balance.');
    }

    setSavingContributionId(null);
  };

  const startEditBudget = (budget) => {
    setBudgetForm({
      category: budget.category,
      amount: String(budget.amount ?? ''),
      rollover_enabled: Boolean(budget.rollover_enabled),
    });
    setError('');
    setBudgetSheetOpen(true);
  };

  const startEditGoal = (goal) => {
    setEditingGoalId(goal.id);
    setGoalEditDraft({
      name: goal.name || '',
      target_amount: String(goal.target_amount ?? ''),
      target_date: goal.target_date || getTodayDateInputValue(),
      has_target_date: Boolean(goal.target_date),
    });
  };

  const handleSaveGoalEdit = async (goalId) => {
    const name = goalEditDraft.name.trim();
    const target = Number(goalEditDraft.target_amount);

    if (!name || !Number.isFinite(target) || target <= 0) {
      setError('Enter a valid goal name and target amount.');
      return;
    }
    if (goalEditDraft.has_target_date && !goalEditDraft.target_date) {
      setError('Choose a target date or select no target date.');
      return;
    }

    setSavingGoalEditId(goalId);
    setError('');

    const { data, error: updateError } = await supabase
      .from('budget_goals')
      .update({
        name,
        target_amount: target,
        target_date: goalEditDraft.has_target_date ? goalEditDraft.target_date : null,
      })
      .eq('id', goalId)
      .eq('user_id', userId)
      .select();

    if (updateError) {
      console.error('Failed updating goal:', updateError);
      setError('Could not update goal. Please try again.');
    } else if (data && data.length > 0) {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? data[0] : g)));
      setEditingGoalId(null);
    }

    setSavingGoalEditId(null);
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;

    const { type, row } = confirmAction;
    setConfirmAction(null);
    setError('');

    if (type === 'budget') {
      const { error: deleteError } = await supabase
        .from('budgets')
        .delete()
        .eq('id', row.id)
        .eq('user_id', userId);

      if (deleteError) {
        console.error('Failed deleting budget:', deleteError);
        setError('Could not delete budget. Please try again.');
        return;
      }

      setBudgets((prev) => prev.filter((b) => b.id !== row.id));
      setHistory((prev) => prev.filter((h) => h.id !== row.id));
      setUndoAction({
        message: `${row.category} budget deleted.`,
        restore: async () => {
          const { data, error: restoreError } = await supabase
            .from('budgets')
            .insert([{ ...row, user_id: userId }])
            .select()
            .single();
          if (restoreError) {
            console.error('Failed restoring category budget:', restoreError);
            setError('Could not undo budget deletion. Please retry.');
            return false;
          }
          setBudgets((prev) => [...prev.filter((item) => item.id !== data.id), data]);
          setHistory((prev) => [...prev.filter((item) => item.id !== data.id), data]);
          return true;
        },
      });
      return;
    }

    if (type === 'goal') {
      const relatedContributions = goalContributions.filter((item) => item.goal_id === row.id);
      const { error: deleteError } = await supabase
        .from('budget_goals')
        .delete()
        .eq('id', row.id)
        .eq('user_id', userId);

      if (deleteError) {
        console.error('Failed deleting goal:', deleteError);
        setError('Could not delete goal. Please try again.');
        return;
      }

      setGoals((prev) => prev.filter((g) => g.id !== row.id));
      onGoalContributionsChange?.(goalContributions.map((item) =>
        item.goal_id === row.id ? { ...item, goal_id: null } : item
      ));
      if (editingGoalId === row.id) setEditingGoalId(null);
      let goalRestored = false;
      setUndoAction({
        message: `${row.name} deleted.`,
        restore: async () => {
          if (!goalRestored) {
            const { error: restoreError } = await supabase
              .from('budget_goals')
              .insert([{ ...row, user_id: userId }]);
            if (restoreError) {
              console.error('Failed restoring savings goal:', restoreError);
              setError('Could not undo goal deletion. Please retry.');
              return false;
            }
            goalRestored = true;
            setGoals((prev) => [...prev.filter((item) => item.id !== row.id), row]);
          }
          if (relatedContributions.length) {
            const { data, error: contributionRestoreError } = await supabase
              .from('goal_contributions')
              .update({ goal_id: row.id })
              .eq('user_id', userId)
              .in('id', relatedContributions.map((item) => item.id))
              .select('id');
            if (contributionRestoreError) {
              console.error('Failed reconnecting goal contributions:', contributionRestoreError);
              setError('The goal was restored, but its contribution history could not be reconnected. Retry Undo.');
              return false;
            }
            const restoredIds = new Set((data || []).map((item) => item.id));
            onGoalContributionsChange?.(goalContributions.map((item) =>
              restoredIds.has(item.id) ? { ...item, goal_id: row.id } : item
            ));
          }
          setError('');
          return true;
        },
      });
    }
  };

  const runUndo = async () => {
    if (!undoAction || undoingDelete) return;
    setUndoingDelete(true);
    const restored = await undoAction.restore();
    if (restored) setUndoAction(null);
    setUndoingDelete(false);
  };

  const activeContributionGoal = goals.find((goal) => goal.id === activeContributionGoalId);
  const activeContributionAmount = Number(contributionDrafts[activeContributionGoalId] || 0);
  const activeContributionAccountId = contributionAccountDrafts[activeContributionGoalId] || '';
  const activeContributionAccount = accounts.find(
    (account) => account.id === activeContributionAccountId
  );
  const activeContributionBalance = activeContributionAccount
    ? accountTotals[activeContributionAccount.id]?.balance
    : null;
  const projectedContributionBalance = activeContributionBalance == null
    ? null
    : activeContributionBalance - activeContributionAmount;
  
  if (loading || dashboardLoading) {
    return <ListSkeleton rows={5} label="Loading budgets" />;
  }
  if (
    loadError ||
    transactionsLoadError ||
    referenceDataLoadError ||
    goalContributionError
  ) {
    return (
      <RetryState
        message={loadError || transactionsLoadError || referenceDataLoadError || goalContributionError}
        onRetry={
          transactionsLoadError || referenceDataLoadError || goalContributionError
            ? onRetry
            : () => setRetryKey((key) => key + 1)
        }
      />
    );
  }
  
  return ( 
    <div className="budgets-page space-y-6">
      {undoAction && (
        <UndoToast
          message={undoAction.message}
          onUndo={runUndo}
          onDismiss={() => setUndoAction(null)}
          undoing={undoingDelete}
        />
      )}
      {error && (
        <p role="alert" className="settings-toast settings-toast-error">
          {error}
        </p>
      )}

      <Section aria-label="Budget progress" className="budget-progress-section">
        <div className="budget-section-heading">
          <div>
            <h1 className="panel-title">{periodLabel}</h1>
            <p className="panel-subtitle">Track your overall and category limits for this period.</p>
          </div>
          <Button type="button" onClick={openNewBudgetSheet}>Set budget</Button>
        </div>

        <div className="budget-overall-row">
          <div>
            <p className="budget-category-name">Overall</p>
            {monthlyBudget == null ? (
              <p className="panel-muted">Set an overall limit to track total spending.</p>
            ) : (
              <p className={`budget-amount-line ${overallLeft < 0 ? 'budget-over-limit' : ''}`}>
                {formatMoney(overallLeft, currency)} left of {formatMoney(monthlyBudget, currency)}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setOverallDraft(monthlyBudget == null ? '' : String(monthlyBudget));
              setOverallBudgetError('');
              setOverallSheetOpen(true);
            }}
          >
            {monthlyBudget == null ? 'Set overall limit' : 'Edit overall limit'}
          </Button>
        </div>

        {suggestedCarryovers
          .filter((suggestion) => !acknowledgedCarryovers.includes(suggestion.category))
          .map((suggestion) => (
            <div key={suggestion.category} className="budget-carryover-prompt">
              <p>{suggestion.category} had {formatMoney(suggestion.amount, currency)} last month. Keep it?</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setAcknowledgedCarryovers((prev) => [...prev, suggestion.category])}
                >
                  Keep
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    const carried = budgets.find((budget) => budget.category === suggestion.category) || {
                      category: suggestion.category,
                      amount: suggestion.amount,
                      rollover_enabled: false,
                    };
                    startEditBudget(carried);
                  }}
                >
                  Change
                </Button>
              </div>
            </div>
          ))}

        <div className="budget-category-list">
          {budgets.length === 0 ? (
            <EmptyState
              className="budget-empty-state"
              title="No category budgets yet"
              description="Set a category limit to track spending during this period."
              actionLabel="Set your first budget"
              onAction={openNewBudgetSheet}
            />
          ) : (
            budgets.map((budget) => {
              const spent = spentByCategory[budget.category] || 0;
              const rollover = rolloverByCategory[budget.category] || 0;
              const limit = Number(budget.amount) + rollover;
              const over = Math.max(0, spent - limit);
              const percent = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;

              return (
                <div key={budget.id} className="budget-category-row">
                  <div className="budget-category-copy">
                    <div className="budget-category-heading">
                      <h3 className="budget-category-name">{budget.category}</h3>
                      <div className="budget-row-actions">
                        <button
                          type="button"
                          onClick={() => startEditBudget(budget)}
                          className="budget-row-edit"
                          aria-label={`Edit ${budget.category} budget`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'budget', row: budget, label: budget.category })}
                          className="budget-row-delete"
                          aria-label={`Delete ${budget.category} budget`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className={`budget-amount-line ${over > 0 ? 'budget-over-limit' : ''}`}>
                      {formatMoney(spent, currency)} of {formatMoney(limit, currency)}
                      {over > 0 && <span className="budget-over-copy">{formatMoney(over, currency)} over</span>}
                    </p>
                    <div
                      className="budget-progress-track"
                      role="progressbar"
                      aria-label={`${budget.category} budget used`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <div
                        className={`budget-progress-fill ${over > 0 ? 'is-over' : ''}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Section>

      <Section aria-label="Budget history">
        <SectionHeading
          title="Budget history"
          description="Review category limits and spending from previous periods."
        />
        {history.length === 0 ? (
          <EmptyState
            title="No budget history yet"
            description="Saved category budgets will appear here after you set a limit."
          />
        ) : (
          <div className="budget-history-list">
            {history.map((row) => {
              const historyPeriod = getBudgetPeriodFromStartKey(row.month);
              const spent = transactions
                .filter((transaction) =>
                  transaction.category === row.category &&
                  isDateInBudgetPeriod(transaction.date, historyPeriod)
                )
                .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

              return (
                <p key={row.id} className="budget-history-row">
                  {formatHistoryPeriod(row.month)} · {row.category} · {formatMoney(row.amount, currency)} budget · {formatMoney(spent, currency)} spent
                </p>
              );
            })}
          </div>
        )}
      </Section>

      {budgetSheetOpen && (
        <div className="budget-sheet-backdrop" role="presentation" onClick={() => setBudgetSheetOpen(false)}>
          <section
            className="budget-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-budget-sheet-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="category-budget-sheet-title" className="panel-title">
              {budgetForm.category && budgets.some((budget) => budget.category === budgetForm.category) ? 'Change budget' : 'Set budget'}
            </h2>
            <p className="panel-subtitle">Choose a category limit for {periodLabel}.</p>
            <form onSubmit={handleBudgetSubmit} className="mt-5 space-y-4">
              <Field label="Category" id="budget-category" error={error === 'Choose a category.' ? error : ''}>
                <Select
                  id="budget-category"
                  name="category"
                  value={budgetForm.category}
                  onChange={handleBudgetFormChange}
                  required
                >
                  <option value="">Choose a category</option>
                  {CATEGORY_OPTIONS.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Limit" id="budget-amount" error={error.includes('budget amount') ? error : ''}>
                <MoneyInput
                  currency={currency}
                  id="budget-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={budgetForm.amount}
                  onChange={handleBudgetFormChange}
                  placeholder="0.00"
                  required
                />
              </Field>
              <label className="budget-rollover-option">
                <input
                  type="checkbox"
                  name="rollover_enabled"
                  checked={budgetForm.rollover_enabled}
                  onChange={handleBudgetFormChange}
                />
                <span>Add unspent amount to next month's limit</span>
              </label>
              {error && !error.includes('budget amount') && error !== 'Choose a category.' && (
                <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setBudgetSheetOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={savingBudget}>{savingBudget ? 'Saving…' : 'Save budget'}</Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {overallSheetOpen && (
        <div className="budget-sheet-backdrop" role="presentation" onClick={() => setOverallSheetOpen(false)}>
          <section
            className="budget-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="overall-budget-sheet-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="overall-budget-sheet-title" className="panel-title">Overall limit</h2>
            <p className="panel-subtitle">This is the single overall limit shown on Overview and Budgets.</p>
            <form onSubmit={handleSaveOverallBudget} className="mt-5 space-y-4">
              <Field label="Overall limit" id="overall-budget-amount" error={overallBudgetError}>
                <MoneyInput
                  currency={currency}
                  id="overall-budget-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={overallDraft}
                  onChange={(event) => {
                    setOverallDraft(event.target.value);
                    setOverallBudgetError('');
                  }}
                  placeholder="0.00"
                  required
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setOverallSheetOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={savingOverallBudget || savingMonthlyBudget}>
                  {savingOverallBudget || savingMonthlyBudget ? 'Saving…' : 'Save limit'}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      
      <div className="dashboard-panel max-w-md w-full h-auto">
        <SectionHeading
          title="New savings goal"
          description="Contributions move from an account to your goal, not into expense totals."
        />
        <form onSubmit={handleGoalSubmit} className="space-y-4">
          <Field label="Name" id="goal-name">
            <TextInput
              id="goal-name"
              name="name"
              value={goalForm.name}
              onChange={handleGoalFormChange}
              placeholder="e.g. Three-month emergency fund"
              required
            />
          </Field>
          <Field label="Target" id="target_amount">
            <MoneyInput
              currency={currency}
              id="target_amount"
              name="target_amount"
              type="number"
              min="0.01"
              step="0.01"
              value={goalForm.target_amount}
              onChange={handleGoalFormChange}
              placeholder="0.00"
              required
            />
          </Field>
          <Field label="Target date" id="target_date" hint="Optional">
            <DateInput
              id="target_date"
              name="target_date"
              value={goalForm.target_date}
              onChange={handleGoalFormChange}
              min={getTodayDateInputValue()}
              disabled={!goalForm.has_target_date}
            />
          </Field>
          <label className="goal-no-date-option">
            <input
              type="checkbox"
              name="has_target_date"
              checked={!goalForm.has_target_date}
              onChange={(event) =>
                setGoalForm((previous) => ({
                  ...previous,
                  has_target_date: !event.target.checked,
                }))
              }
            />
            <span>No target date</span>
          </label>
          <Button type="submit" disabled={savingGoal} className="w-full">
            {savingGoal ? 'Creating…' : 'Create goal'}
          </Button>
        </form>
      </div>

      <section aria-label="Goal progress">
        <SectionHeading
          title="Goal progress"
          description="Track savings progress and add money from an account."
          as="h3"
          className="panel-heading"
        />
        {goalContributionError && (
          <p role="alert" className="mb-4 accounts-banner error-boundary">
            {goalContributionError}
          </p>
        )}
        {goals.length === 0 ? (
          <EmptyState
            className="goal-empty-state"
            title="No goals yet."
            description="Start with one you can finish in 3 months."
          />
        ) : (
          <div className="goal-grid">
            {goals.map((goal) => {
              const saved = Number(goal.current_amount || 0);
              const target = Number(goal.target_amount || 0);
              const remaining = Math.max(0, target - saved);
              const percent = target > 0
                ? Math.min(100, Math.round((saved / target) * 100))
                : 0;
              const isComplete = target > 0 && saved >= target;
              const daysUntilTarget = goal.target_date
                ? getDaysUntilDate(goal.target_date)
                : null;
              const isOverdue = !isComplete && daysUntilTarget != null && daysUntilTarget < 0;
              const perWeek = remaining / (Math.max(1, daysUntilTarget || 0) / 7);
              const isSavingThis = savingContributionId === goal.id;
              const isEditing = editingGoalId === goal.id;
              const isSavingEdit = savingGoalEditId === goal.id;

              return (
                <article key={goal.id} className="goal-card">
                  <div className="goal-card-heading">
                    <h3 className="goal-name">{goal.name}</h3>
                    <div className="budget-row-actions">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingGoalId(null) : startEditGoal(goal))}
                        className="budget-row-edit"
                        aria-label={isEditing ? `Cancel editing ${goal.name}` : `Edit ${goal.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'goal', row: goal, label: goal.name })}
                        className="budget-row-delete"
                        aria-label={`Delete ${goal.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      className="goal-edit-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        handleSaveGoalEdit(goal.id);
                      }}
                    >
                      <Field label="Name" id={`edit-goal-name-${goal.id}`}>
                        <TextInput
                          id={`edit-goal-name-${goal.id}`}
                          value={goalEditDraft.name}
                          onChange={(event) =>
                            setGoalEditDraft((previous) => ({ ...previous, name: event.target.value }))
                          }
                        />
                      </Field>
                      <Field label="Target" id={`edit-goal-target-${goal.id}`}>
                        <MoneyInput
                          currency={currency}
                          id={`edit-goal-target-${goal.id}`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={goalEditDraft.target_amount}
                          onChange={(event) =>
                            setGoalEditDraft((previous) => ({
                              ...previous,
                              target_amount: event.target.value,
                            }))
                          }
                        />
                      </Field>
                      <Field label="Target date" id={`edit-goal-date-${goal.id}`}>
                        <DateInput
                          id={`edit-goal-date-${goal.id}`}
                          value={goalEditDraft.target_date}
                          onChange={(event) =>
                            setGoalEditDraft((previous) => ({
                              ...previous,
                              target_date: event.target.value,
                            }))
                          }
                          disabled={!goalEditDraft.has_target_date}
                        />
                      </Field>
                      <label className="goal-no-date-option">
                        <input
                          type="checkbox"
                          checked={!goalEditDraft.has_target_date}
                          onChange={(event) =>
                            setGoalEditDraft((previous) => ({
                              ...previous,
                              has_target_date: !event.target.checked,
                            }))
                          }
                        />
                        <span>No target date</span>
                      </label>
                      <Button type="submit" disabled={isSavingEdit} className="w-full">
                        {isSavingEdit ? 'Saving…' : 'Save changes'}
                      </Button>
                    </form>
                  ) : (
                    <>
                      <p className="goal-amount">
                        {formatMoney(saved, currency)} <span>of {formatMoney(target, currency)}</span>
                      </p>
                      <div
                        className="goal-progress-track"
                        role="progressbar"
                        aria-label={`${goal.name} progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                      >
                        <div className="goal-progress-fill" style={{ width: `${percent}%` }} />
                      </div>
                      {isComplete ? (
                        <p className="goal-status">Goal reached</p>
                      ) : isOverdue ? (
                        <div className="goal-overdue-status">
                          <div className="goal-status-copy">
                            <Badge tone="danger">Overdue</Badge>
                            <p>Target date passed {Math.abs(daysUntilTarget)} days ago</p>
                          </div>
                          <div className="goal-overdue-actions">
                            <Button type="button" variant="secondary" onClick={() => startEditGoal(goal)}>
                              Extend date
                            </Button>
                            <Button type="button" variant="ghost" onClick={() => startEditGoal(goal)}>
                              Change target
                            </Button>
                          </div>
                        </div>
                      ) : goal.target_date ? (
                        <p className="goal-status">
                          {formatMoney(perWeek, currency)} a week to reach it by {formatGoalDate(goal.target_date)}
                        </p>
                      ) : (
                        <p className="goal-status">No target date</p>
                      )}
                      {!isComplete && (
                        <Button
                          type="button"
                          variant="secondary"
                          className="goal-add-button"
                          disabled={isSavingThis || Boolean(goalContributionError)}
                          onClick={() => openContributionSheet(goal.id)}
                        >
                          {isSavingThis ? 'Saving…' : 'Add'}
                        </Button>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {activeContributionGoal && (
        <div
          className="budget-sheet-backdrop"
          role="presentation"
          onClick={() => setActiveContributionGoalId(null)}
        >
          <section
            className="budget-sheet goal-contribution-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-contribution-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="goal-contribution-title" className="panel-title">
              Add to {activeContributionGoal.name}
            </h2>
            <p className="panel-subtitle">This moves money from an account and does not count as an expense.</p>
            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                handleAddContribution(activeContributionGoal.id);
              }}
            >
              <Field label="Amount" id="goal-contribution-amount" error={contributionError.includes('amount') ? contributionError : ''}>
                <MoneyInput
                  currency={currency}
                  id="goal-contribution-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={contributionDrafts[activeContributionGoal.id] ?? ''}
                  onChange={(event) => {
                    handleContributionChange(activeContributionGoal.id, event.target.value);
                    setContributionError('');
                  }}
                  placeholder="0.00"
                  required
                />
              </Field>
              <Field
                label="From which account?"
                id="goal-contribution-account"
                error={contributionError.includes('account') ? contributionError : ''}
              >
                <Select
                  id="goal-contribution-account"
                  value={activeContributionAccountId}
                  onChange={(event) => {
                    setContributionAccountDrafts((previous) => ({
                      ...previous,
                      [activeContributionGoal.id]: event.target.value,
                    }));
                    setContributionError('');
                  }}
                  required
                >
                  <option value="">Choose an account</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {activeContributionAccount && (
                <div className="goal-account-preview">
                  <p><span>Current balance</span><strong>{formatMoney(activeContributionBalance, currency)}</strong></p>
                  <p>
                    <span>New account balance</span>
                    <strong className={projectedContributionBalance < 0 ? 'is-negative' : ''}>
                      {formatMoney(projectedContributionBalance, currency)}
                    </strong>
                  </p>
                </div>
              )}
              {accounts.length === 0 && (
                <p className="goal-status">Add an account before recording a contribution.</p>
              )}
              {contributionError && !contributionError.includes('amount') && !contributionError.includes('account') && (
                <p role="alert" className="text-sm text-[var(--danger)]">{contributionError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setActiveContributionGoalId(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    savingContributionId === activeContributionGoal.id ||
                    accounts.length === 0
                  }
                >
                  {savingContributionId === activeContributionGoal.id ? 'Saving…' : 'Add contribution'}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'goal' ? 'Delete savings goal?' : 'Delete category budget?'}
        message={
          confirmAction
            ? `This removes "${confirmAction.label}". You can briefly restore it with Undo.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
      />
    </div> 
  ); 
} 
  
export default Budgets;