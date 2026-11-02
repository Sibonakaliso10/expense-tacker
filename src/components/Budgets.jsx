// Budgets.jsx 
// Lets the user set a monthly budget per category (with optional 
// rollover), shows this month's spend-vs-budget progress, a 
// multi-month history table, and savings-goal creation + progress. 
// 
// Props: 
//   transactions - the array already fetched by Dashboard for this user 
//   userId       - the logged-in user's id (session.user.id) 
import { useState, useEffect, useMemo, useRef } from 'react';
import { Wallet, Target, RotateCcw, Info, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { CATEGORY_OPTIONS, CATEGORY_COLORS } from '../constants';
import { formatCurrency } from './formatCurrency';
import {
  filterTransactionsByBudgetPeriod,
  formatBudgetPeriodLabel,
} from '../utils/budgetPeriod';
import { getTodayDateInputValue } from '../utils/dateUtils';
import EmptyState from './EmptyState';
import ConfirmDialog from './ConfirmDialog';



const inputClasses = 'input-field input-field-icon';

const SECTION_INFO = {
  setBudget:
    'Set a spending limit for one category this month. Optional rollover carries unused budget into next month.',
  progress:
    'Shows how much you spent in each category vs your limit for the current budget period.',
  history:
    'A record of category budgets you have saved in past months, including whether rollover was on.',
  newGoal:
    'Create a savings target (for example R2,000 by year-end). Money stays in your real bank; this only tracks progress.',
  goalProgress:
    'After you deposit money in your bank, add that amount here to update progress toward your goal.',
};

function InfoTip({ infoKey, label }) {
  const [open, setOpen] = useState(false);
  const tipRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (tipRef.current && !tipRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span ref={tipRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`About ${label}`}
        aria-expanded={open}
        className="rounded-full p-1 text-white/55 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-2 w-64 rounded-xl border border-slate-600/60 bg-slate-900 px-3 py-2.5 text-xs leading-relaxed text-white shadow-xl shadow-black/30"
        >
          {SECTION_INFO[infoKey]}
        </span>
      )}
    </span>
  );
}

function SectionHeading({ title, infoKey, as: Tag = 'h2', className = 'panel-title', wrapperClassName = 'mb-5' }) {
  return (
    <div className={`flex items-center gap-1.5 ${wrapperClassName}`}>
      <Tag className={`${className} mb-0`}>{title}</Tag>
      <InfoTip infoKey={infoKey} label={title} />
    </div>
  );
}


function getMonthKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
} 

function Budgets({ transactions, userId, currency = 'ZAR', budgetResetDay = 1 }) {

    const currentMonth = useMemo(() => getMonthKey(), []);
    const periodLabel = useMemo(
      () => formatBudgetPeriodLabel(budgetResetDay),
      [budgetResetDay]
    );
    const periodTransactions = useMemo(
      () => filterTransactionsByBudgetPeriod(transactions, budgetResetDay),
      [transactions, budgetResetDay]
    );
    
    const [budgets, setBudgets] = useState([]);
    const [goals, setGoals] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    const [budgetForm, setBudgetForm] = useState({ 
        category: CATEGORY_OPTIONS[0], 
        amount: '', 
        rollover_enabled: false, 
    }); 
    const [savingBudget, setSavingBudget] = useState(false); 
    
    const [goalForm, setGoalForm] = useState({ 
        name: '', 
        target_amount: '', 
        target_date: '', 
    }); 
    const [savingGoal, setSavingGoal] = useState(false);
    // Per-goal contribution drafts: { [goalId]: '100' }
    const [contributionDrafts, setContributionDrafts] = useState({});
    const [savingContributionId, setSavingContributionId] = useState(null);
    const [editingGoalId, setEditingGoalId] = useState(null);
    const [goalEditDraft, setGoalEditDraft] = useState({ name: '', target_amount: '' });
    const [savingGoalEditId, setSavingGoalEditId] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null); 
    
  // ---- Load budgets, goals, and recent history ---- 
  useEffect(() => { 
    if (!userId) return; 
    
    const load = async () => { 
      setLoading(true); 
      setError(''); 
      
      const [budgetRes, goalRes, historyRes] = await Promise.all([ 
        supabase.from('budgets').select('*').eq('user_id', userId).eq('month', currentMonth), 
        supabase.from('budget_goals').select('*').eq('user_id', userId).order('created_at', {ascending: false }), 
        supabase.from('budgets').select('*').eq('user_id', userId).order('month', { ascending: false }).limit(60), 
      ]); 
      
      if (budgetRes.error || goalRes.error || historyRes.error) { 
        setError('Could not load budget data. Please try again.'); 
      } else { 
        setBudgets(budgetRes.data || []); 
        setGoals(goalRes.data || []); 
        setHistory(historyRes.data || []); 
      } 
      setLoading(false); 
    }; 
    
    load(); 
  }, [userId, currentMonth]); 
  
  // ---- Spend per category for the current budget period ---- 
  const spentByCategory = useMemo(() => { 
    const totals = {}; 
    periodTransactions.forEach((t) => { 
      totals[t.category] = (totals[t.category] || 0) + Number(t.amount || 0); 
    }); 
    return totals; 
  }, [periodTransactions]); 
  
  // ---- Rollover: one month back only (per Phase 1 read-time design) ---- 
  const rolloverByCategory = useMemo(() => { 
        const rollovers = {}; 
        const prevMonthDate = new Date(currentMonth); 
        prevMonthDate.setMonth(prevMonthDate.getMonth() - 1); 
        const prevMonthKey = getMonthKey(prevMonthDate); 
        const prevMonthPrefix = prevMonthKey.slice(0, 7); 
        
    budgets.forEach((b) => { 
      if (!b.rollover_enabled) return; 
      const prevBudget = history.find((h) => h.category === b.category && h.month === prevMonthKey); 
      if (!prevBudget) return; 
      
      const prevSpent = transactions.filter((t) => t.category === b.category && t.date && t.date.startsWith(prevMonthPrefix)).reduce((sum, t) => sum + Number(t.amount || 0), 0); 
      
      rollovers[b.category] = Number(prevBudget.amount) - prevSpent; 
    }); 
    
    return rollovers; 
  }, [budgets, history, transactions, currentMonth]); 
  
  // ---- Handlers: budget form ---- 
  const handleBudgetFormChange = (event) => { 
    const { name, value, type, checked } = event.target; 
    setBudgetForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value })); 
  }; 
  
  const handleBudgetSubmit = async (event) => { 
    event.preventDefault(); 
    
    if (!budgetForm.amount || Number(budgetForm.amount) <= 0) { 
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
          month: currentMonth, 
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
      setBudgetForm({ category: CATEGORY_OPTIONS[0], amount: '', rollover_enabled: false }); 
    } 
    setSavingBudget(false); 
  }; 
  
  // ---- Handlers: goal form ---- 
  const handleGoalFormChange = (event) => { 
    const { name, value } = event.target; 
    setGoalForm((prev) => ({ ...prev, [name]: value })); 
  }; 
  
  const handleGoalSubmit = async (event) => { 
    event.preventDefault(); 
    
    if (!goalForm.name || !goalForm.target_amount) { 
      setError('Enter a goal name and target amount.'); 
      return; 
    } 
    
    setSavingGoal(true); 
    setError(''); 
    
    const { data, error: insertError } = await supabase 
      .from('budget_goals') 
      .insert([ 
        { 
          user_id: userId, 
          name: goalForm.name, 
          target_amount: parseFloat(goalForm.target_amount), 
          target_date: goalForm.target_date || null, 
          current_amount: 0,
        }, 
      ]) 
      .select(); 
      
    if (insertError) { 
      console.error('Failed creating goal:', insertError); 
      setError('Could not create goal. Please try again.'); 
    } else if (data && data.length > 0) { 
      setGoals((prev) => [data[0], ...prev]); 
      setGoalForm({ name: '', target_amount: '', target_date: '' }); 
    } 
    setSavingGoal(false); 
  };

  const handleContributionChange = (goalId, value) => {
    setContributionDrafts((prev) => ({ ...prev, [goalId]: value }));
  };

  const handleAddContribution = async (goalId) => {
    const raw = contributionDrafts[goalId];
    const amount = parseFloat(raw);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a contribution amount greater than 0.');
      return;
    }

    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return;

    const current = Number(goal.current_amount || 0);
    const nextAmount = Math.round((current + amount) * 100) / 100;

    setSavingContributionId(goalId);
    setError('');

    const { data, error: updateError } = await supabase
      .from('budget_goals')
      .update({ current_amount: nextAmount })
      .eq('id', goalId)
      .eq('user_id', userId)
      .select();

    if (updateError) {
      console.error('Failed updating goal progress:', updateError);
      setError('Could not update goal progress. Please try again.');
    } else if (data && data.length > 0) {
      setGoals((prev) => prev.map((g) => (g.id === goalId ? data[0] : g)));
      setContributionDrafts((prev) => ({ ...prev, [goalId]: '' }));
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditGoal = (goal) => {
    setEditingGoalId(goal.id);
    setGoalEditDraft({
      name: goal.name || '',
      target_amount: String(goal.target_amount ?? ''),
    });
  };

  const handleSaveGoalEdit = async (goalId) => {
    const name = goalEditDraft.name.trim();
    const target = parseFloat(goalEditDraft.target_amount);

    if (!name || !Number.isFinite(target) || target <= 0) {
      setError('Enter a valid goal name and target amount.');
      return;
    }

    setSavingGoalEditId(goalId);
    setError('');

    const { data, error: updateError } = await supabase
      .from('budget_goals')
      .update({ name, target_amount: target })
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

    const { type, id } = confirmAction;
    setConfirmAction(null);
    setError('');

    if (type === 'budget') {
      const { error: deleteError } = await supabase
        .from('budgets')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (deleteError) {
        console.error('Failed deleting budget:', deleteError);
        setError('Could not delete budget. Please try again.');
        return;
      }

      setBudgets((prev) => prev.filter((b) => b.id !== id));
      setHistory((prev) => prev.filter((h) => h.id !== id));
      return;
    }

    if (type === 'goal') {
      const { error: deleteError } = await supabase
        .from('budget_goals')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (deleteError) {
        console.error('Failed deleting goal:', deleteError);
        setError('Could not delete goal. Please try again.');
        return;
      }

      setGoals((prev) => prev.filter((g) => g.id !== id));
      if (editingGoalId === id) setEditingGoalId(null);
    }
  };
  
  if (loading) { 
    return <p className="text-sm text-white">Loading budgets...</p>; 
  } 
  
  return ( 
    <div className="space-y-6"> 
      {error && ( 
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"> 
          {error} 
        </p> 
      )} 
      
      {/* Budget editor form */} 
      <div className="dashboard-panel max-w-md w-full h-auto"> 
        <SectionHeading title="Set Category Budget" infoKey="setBudget" />
        <form onSubmit={handleBudgetSubmit} className="space-y-4"> 
          <div> 
            <label htmlFor="category" className="form-label"> 
              Category 
            </label> 
            <select 
              id="category" 
              name="category" 
              value={budgetForm.category} 
              onChange={handleBudgetFormChange} 
                className="input-field appearance-none" 
            > 
              {CATEGORY_OPTIONS.map((option) => ( 
                <option key={option} value={option}> 
                  {option} 
                </option> 
              ))} 
            </select> 
          </div> 
          
          <div> 
            <label htmlFor="amount" className="form-label"> 
              Monthly Amount 
            </label> 
            <div className="relative"> 
              <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /> 
              <input 
                id="amount" 
                name="amount" 
                type="number" 
                step="0.01" 
                min="0" 
                value={budgetForm.amount} 
                onChange={handleBudgetFormChange} 
                placeholder="Enter amount"
                className={inputClasses} 
              /> 
            </div> 
          </div> 
          
          <label className="flex items-center gap-2 text-sm text-white"> 
            <input 
              type="checkbox" 
              name="rollover_enabled" 
              checked={budgetForm.rollover_enabled} 
              onChange={handleBudgetFormChange} 
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-200" 
            /> 
            <RotateCcw className="h-4 w-4 text-white/80" /> 
            Roll over unused amount to next month 
          </label> 
          
          <button 
            type="submit" 
            disabled={savingBudget} 
            className="btn-primary w-full disabled:opacity-60" 
          > 
            {savingBudget ? 'Saving...' : 'Save Budget'} 
          </button> 
        </form> 
      </div> 
      
      {/* Current-period progress cards */} 
      <section aria-label="Budget progress"> 
        <SectionHeading
          title="This Period's Progress"
          infoKey="progress"
          as="h3"
          className="panel-heading"
        />
        <p className="mb-3 text-sm text-white/70">{periodLabel}</p>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 w-full"> 
          {budgets.length === 0 ? ( 
            <div className="md:col-span-3">
              <EmptyState
                title="No category budgets yet"
                description="Set a category limit above to track spend vs budget for this period."
              />
            </div>
          ) : ( 
            budgets.map((b) => { 
              const spent = spentByCategory[b.category] || 0; 
              const rollover = rolloverByCategory[b.category] || 0; 
              const available = Number(b.amount) + rollover; 
              const pct = available > 0 ? Math.min(100, Math.round((spent / available) * 100)) : 0; 
              const color = CATEGORY_COLORS[b.category] || '#6366f1'; 
              
              return ( 
                <div 
                  key={b.id} 
                  className="dashboard-panel-inner flex flex-col justify-between" 
                > 
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-white">{b.category}</h3>
                    <div className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                      <button
                        type="button"
                        onClick={() => startEditBudget(b)}
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                        aria-label={`Edit ${b.category} budget`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: 'budget',
                            id: b.id,
                            label: b.category,
                          })
                        }
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-rose-500/15 hover:text-rose-300"
                        aria-label={`Delete ${b.category} budget`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-2xl font-semibold text-white"> 
                    {formatCurrency(spent, currency)}{' '} 
                    <span className="text-sm font-normal text-white/70">{formatCurrency(available, currency)}</span> 
                  </p>
                  <p className="mt-1 text-xs text-white/55">Spent / available</p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-700/60"> 
                    <div 
                      className="h-full rounded-full" 
                      style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? '#f43f5e' : color }} 
                    /> 
                  </div> 
                  {b.rollover_enabled && rollover !== 0 && ( 
                    <p className="mt-2 text-xs text-white/70"> 
                      Includes {rollover >= 0 ? '+' : ''} 
                      {formatCurrency(rollover, currency)} rolled over 
                    </p> 
                  )} 
                </div> 
              ); 
            }) 
          )} 
        </div> 
      </section> 
      
      {/* Multi-month history table */} 
      <section aria-label="Budget history" className="dashboard-panel overflow-hidden">
        <div className="border-b border-slate-700/60 px-6 py-4">
          <SectionHeading title="Budget History" infoKey="history" className="panel-title" wrapperClassName="mb-0" />
        </div>
        <div className="overflow-x-auto"> 
          <table className="w-full text-left text-sm"> 
            <thead> 
              <tr className="bg-slate-900/40 text-xs uppercase tracking-wider text-white"> 
                <th scope="col" className="px-6 py-3 font-medium">Month</th> 
                <th scope="col" className="px-6 py-3 font-medium">Category</th> 
                <th scope="col" className="px-6 py-3 font-medium">Budgeted</th> 
                <th scope="col" className="px-6 py-3 font-medium">Rollover</th> 
              </tr> 
            </thead> 
            <tbody> 
              {history.length === 0 ? ( 
                <tr> 
                  <td colSpan={4} className="px-6 py-4 text-white/70"> 
                    No history yet. 
                  </td> 
                </tr> 
              ) : ( 
                history.map((row) => ( 
                  <tr key={row.id} className="border-slate-700/40 last:border-0 hover:bg-slate-700/40"> 
                    <td className="px-6 py-3 text-white/80">{row.month}</td> 
                    <td className="px-6 py-3"> 
                      <span 
                        className="rounded-full px-2.5 py-1 text-xs font-medium" 
                        style={{ 
                          backgroundColor: `${CATEGORY_COLORS[row.category] || '#94a3b8'}1A`, 
                          color: CATEGORY_COLORS[row.category] || '#475569', 
                        }} 
                      > 
                        {row.category} 
                      </span> 
                    </td> 
                    <td className="px-6 py-3 text-white">{formatCurrency(row.amount, currency)}</td> 
                    <td className="px-6 py-3 text-white/80">{row.rollover_enabled ? 'On' : 'Off'}</td> 
                  </tr> 
                )) 
              )} 
            </tbody> 
          </table> 
        </div> 
      </section> 
      
      {/* Goal creation form */} 
      <div className="dashboard-panel max-w-md w-full h-auto"> 
        <SectionHeading title="New Savings Goal" infoKey="newGoal" />
        <form onSubmit={handleGoalSubmit} className="space-y-4"> 
          <div> 
            <label htmlFor="goal-name" className="form-label"> 
              Name 
            </label> 
            <div className="relative"> 
              <Target className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /> 
              <input 
                id="goal-name" 
                name="name" 
                type="text" 
                value={goalForm.name} 
                onChange={handleGoalFormChange} 
                placeholder="e.g. Emergency fund" 
                className={inputClasses} 
              /> 
            </div> 
          </div> 
          
          <div> 
            <label htmlFor="target_amount" className="form-label"> 
              Target Amount 
            </label> 
            <div className="relative"> 
              <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /> 
              <input 
                id="target_amount" 
                name="target_amount" 
                type="number" 
                step="0.01" 
                min="0" 
                value={goalForm.target_amount} 
                onChange={handleGoalFormChange} 
                placeholder="Enter amount"
                className={inputClasses} 
              /> 
            </div> 
          </div> 
          
          <div> 
            <label htmlFor="target_date" className="form-label"> 
              Target Date (optional) 
            </label> 
            <input 
              id="target_date" 
              name="target_date" 
              type="date" 
              value={goalForm.target_date} 
              onChange={handleGoalFormChange}
              min={getTodayDateInputValue()}
              className="input-field"
            /> 
          </div> 
    
          
          <button 
            type="submit" 
            disabled={savingGoal} 
            className="btn-primary w-full disabled:opacity-60" 
          > 
            {savingGoal ? 'Creating...' : 'Create Goal'} 
          </button> 
        </form> 
      </div> 
      
      {/* Goal progress cards */} 
      <section aria-label="Goal progress"> 
        <SectionHeading
          title="Goal Progress"
          infoKey="goalProgress"
          as="h3"
          className="panel-heading"
        /> 
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 w-full"> 
          {goals.length === 0 ? ( 
            <div className="md:col-span-3">
              <EmptyState
                title="No savings goals yet"
                description="Create a goal above, deposit in your bank, then add that amount here to track progress."
              />
            </div>
          ) : ( 
            goals.map((g) => { 
              const current = Number(g.current_amount || 0);
              const target = Number(g.target_amount || 0);
              const remaining = Math.max(0, target - current);
              const pct = 
                target > 0 
                  ? Math.min(100, Math.round((current / target) * 100)) 
                  : 0;
              const isComplete = target > 0 && current >= target;
              const isSavingThis = savingContributionId === g.id;
              const isEditing = editingGoalId === g.id;
              const isSavingEdit = savingGoalEditId === g.id;
              
              return ( 
                <div 
                  key={g.id} 
                  className="dashboard-panel-inner flex flex-col justify-between gap-3" 
                > 
                  <div className="mb-1 flex items-center justify-between gap-2"> 
                    {isEditing ? (
                      <input
                        type="text"
                        value={goalEditDraft.name}
                        onChange={(event) =>
                          setGoalEditDraft((prev) => ({ ...prev, name: event.target.value }))
                        }
                        className="input-field py-1.5"
                        aria-label="Edit goal name"
                      />
                    ) : (
                      <h3 className="text-sm font-medium text-white">{g.name}</h3>
                    )}
                    <div className="flex items-center gap-1">
                      <Target className="h-4 w-4 text-blue-400" />
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingGoalId(null) : startEditGoal(g))}
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                        aria-label={isEditing ? `Cancel editing ${g.name}` : `Edit ${g.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: 'goal',
                            id: g.id,
                            label: g.name,
                          })
                        }
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-rose-500/15 hover:text-rose-300"
                        aria-label={`Delete ${g.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={goalEditDraft.target_amount}
                        onChange={(event) =>
                          setGoalEditDraft((prev) => ({
                            ...prev,
                            target_amount: event.target.value,
                          }))
                        }
                        className="input-field py-1.5"
                        aria-label="Edit target amount"
                        placeholder="Target amount"
                      />
                      <button
                        type="button"
                        disabled={isSavingEdit}
                        onClick={() => handleSaveGoalEdit(g.id)}
                        className="btn-primary w-full py-2 text-xs disabled:opacity-60"
                      >
                        {isSavingEdit ? 'Saving…' : 'Save changes'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-2xl font-semibold text-blue-400"> 
                        {formatCurrency(current, currency)}{' '} 
                        <span className="text-sm font-normal text-blue-300/80"> 
                          / {formatCurrency(target, currency)} 
                        </span> 
                      </p> 
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10"> 
                        <div className="h-full rounded-full bg-white transition-all duration-300" style={{ width: `${pct}%` }} /> 
                      </div>
                      <p className="text-xs text-white/70">
                        {isComplete
                          ? 'Goal reached'
                          : `${pct}% saved · ${formatCurrency(remaining, currency)} remaining`}
                      </p>
                      {g.target_date && ( 
                        <p className="text-xs text-white/70">Target date: {g.target_date}</p> 
                      )}

                      {!isComplete && (
                        <div className="mt-1 flex gap-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={contributionDrafts[g.id] ?? ''}
                            onChange={(event) => handleContributionChange(g.id, event.target.value)}
                            placeholder="Add amount"
                            aria-label={`Contribute to ${g.name}`}
                            className="input-field min-w-0 flex-1 py-2"
                          />
                          <button
                            type="button"
                            disabled={isSavingThis}
                            onClick={() => handleAddContribution(g.id)}
                            className="btn-primary shrink-0 px-3 py-2 text-xs disabled:opacity-60"
                          >
                            {isSavingThis ? 'Saving…' : 'Add'}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div> 
              ); 
            }) 
          )} 
        </div> 
      </section>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'goal' ? 'Delete savings goal?' : 'Delete category budget?'}
        message={
          confirmAction
            ? `This will permanently remove "${confirmAction.label}". This cannot be undone.`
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