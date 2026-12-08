import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Landmark,
  Pencil,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { formatMoney } from '../lib/money';
import {
  calculateAccountTotals,
  calculateCombinedBalance,
} from '../utils/accountBalances';
import ConfirmDialog from './ConfirmDialog';
import EmptyState from './EmptyState';
import { Field, MoneyInput, Select, TextInput } from './ui';
import { ListSkeleton, RetryState, UndoToast } from './AsyncStates';

const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Cash', icon: Wallet },
  { value: 'bank', label: 'Bank / debit', icon: Landmark },
  { value: 'mobile_wallet', label: 'Mobile wallet', icon: Smartphone },
];

const INITIAL_FORM = { name: '', type: 'bank', opening_balance: '' };

function Accounts({
  currency = 'SZL',
  userId,
  accounts,
  transactions,
  incomeEntries,
  goalContributions = [],
  goalContributionError = '',
  loading = false,
  loadError = '',
  onRetry,
  onAccountsChange,
  onTransactionsChange,
  onIncomeEntriesChange,
  onGoalContributionsChange,
  showReturnToIncome = false,
  onReturnToIncome,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [assignSheetOpen, setAssignSheetOpen] = useState(false);
  const [assignReview, setAssignReview] = useState(false);
  const [selectedRecordKeys, setSelectedRecordKeys] = useState([]);
  const [assignmentAccountId, setAssignmentAccountId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [undoAction, setUndoAction] = useState(null);
  const [undoingDelete, setUndoingDelete] = useState(false);

  useEffect(() => {
    if (!addSheetOpen && !assignSheetOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving && !assigning) {
        setAddSheetOpen(false);
        setAssignSheetOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [addSheetOpen, assignSheetOpen, assigning, saving]);

  const accountTotals = useMemo(
    () => calculateAccountTotals(accounts, incomeEntries, transactions, goalContributions),
    [accounts, incomeEntries, transactions, goalContributions]
  );

  const totalBalance = useMemo(
    () => calculateCombinedBalance(accounts, incomeEntries, transactions, goalContributions),
    [accounts, incomeEntries, transactions, goalContributions]
  );

  const unassignedRecords = useMemo(
    () => [
      ...transactions
        .filter((transaction) => !transaction.account_id)
        .map((transaction) => ({ ...transaction, recordType: 'expense' })),
      ...incomeEntries
        .filter((entry) => !entry.account_id)
        .map((entry) => ({ ...entry, recordType: 'income' })),
    ].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [transactions, incomeEntries]
  );
  const unassignedTotal = useMemo(
    () => unassignedRecords
      .filter((record) => record.recordType === 'expense')
      .reduce(
      (sum, transaction) => sum + Number(transaction.amount || 0),
      0
    ),
    [unassignedRecords]
  );
  const selectedRecords = useMemo(
    () => unassignedRecords.filter((record) =>
      selectedRecordKeys.includes(`${record.recordType}:${record.id}`)
    ),
    [selectedRecordKeys, unassignedRecords]
  );
  const selectedExpenseTotal = useMemo(
    () => selectedRecords
      .filter((record) => record.recordType === 'expense')
      .reduce(
      (sum, record) => sum + Number(record.amount || 0),
      0
    ),
    [selectedRecords]
  );
  const selectedIncomeTotal = useMemo(
    () => selectedRecords
      .filter((record) => record.recordType === 'income')
      .reduce(
      (sum, record) => sum + Number(record.amount || 0),
      0
    ),
    [selectedRecords]
  );
  const selectedAccount = accounts.find(
    (account) => account.id === assignmentAccountId
  );
  const selectedAccountBalance = selectedAccount
    ? accountTotals[selectedAccount.id].balance
    : null;
  const projectedAccountBalance = selectedAccountBalance == null
    ? null
    : selectedAccountBalance + selectedIncomeTotal - selectedExpenseTotal;

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const validate = (values) => {
    const name = values.name.trim();
    const openingBalance = Number(values.opening_balance);

    if (!name) return 'Account name is required.';
    if (
      values.opening_balance === '' ||
      !Number.isFinite(openingBalance)
    ) {
      return 'Enter a valid opening balance.';
    }
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');

    const { data, error: insertError } = await supabase
      .from('accounts')
      .insert([
        {
          user_id: userId,
          name: form.name.trim(),
          type: form.type,
          opening_balance: Number(form.opening_balance),
        },
      ])
      .select('id, name, type, opening_balance, created_at')
      .single();

    if (insertError) {
      console.error('Failed creating account:', insertError);
      setError(
        insertError.message?.includes('accounts')
          ? 'Could not add account. Run supabase/accounts.sql first.'
          : 'Could not add account. Please try again.'
      );
    } else {
      onAccountsChange([...accounts, data]);
      setForm(INITIAL_FORM);
      setAddSheetOpen(false);
    }

    setSaving(false);
  };

  const startEdit = (account) => {
    setEditingId(account.id);
    setEditForm({
      name: account.name,
      type: account.type,
      opening_balance: String(account.opening_balance ?? 0),
    });
    setError('');
  };

  const saveEdit = async (accountId) => {
    const validationError = validate(editForm);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');

    const { data, error: updateError } = await supabase
      .from('accounts')
      .update({
        name: editForm.name.trim(),
        type: editForm.type,
        opening_balance: Number(editForm.opening_balance),
      })
      .eq('id', accountId)
      .eq('user_id', userId)
      .select('id, name, type, opening_balance, created_at')
      .single();

    if (updateError) {
      console.error('Failed updating account:', updateError);
      setError('Could not update account.');
    } else {
      onAccountsChange(
        accounts.map((account) => (account.id === accountId ? data : account))
      );
      setEditingId(null);
    }

    setSaving(false);
  };

  const confirmDelete = async () => {
    const accountId = pendingDeleteId;
    setPendingDeleteId(null);
    if (!accountId) return;
    const account = accounts.find((item) => item.id === accountId);
    if (!account) return;
    const relatedTransactions = transactions.filter((item) => item.account_id === accountId);
    const relatedIncome = incomeEntries.filter((item) => item.account_id === accountId);
    const relatedContributions = goalContributions.filter((item) => item.account_id === accountId);
    let accountRestored = false;

    const { error: deleteError } = await supabase
      .from('accounts')
      .delete()
      .eq('id', accountId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Failed deleting account:', deleteError);
      setError('Could not delete account.');
      return;
    }

    onAccountsChange(accounts.filter((account) => account.id !== accountId));
    onTransactionsChange?.(transactions.map((item) =>
      item.account_id === accountId ? { ...item, account_id: null } : item
    ));
    onIncomeEntriesChange?.(incomeEntries.map((item) =>
      item.account_id === accountId ? { ...item, account_id: null } : item
    ));
    onGoalContributionsChange?.(goalContributions.map((item) =>
      item.account_id === accountId ? { ...item, account_id: null } : item
    ));
    setUndoAction({
      message: `${account.name} deleted.`,
      restore: async () => {
        if (!accountRestored) {
          const { data, error: restoreError } = await supabase
            .from('accounts')
            .insert([{ ...account, user_id: userId }])
            .select('id, name, type, opening_balance, created_at')
            .single();
          if (restoreError) {
            console.error('Failed restoring account:', restoreError);
            setError('Could not undo account deletion. Please retry.');
            return false;
          }
          accountRestored = true;
          onAccountsChange([...accounts, data]);
        }

        const [transactionResult, incomeResult, contributionResult] = await Promise.all([
          relatedTransactions.length
            ? supabase.from('transactions').update({ account_id: accountId }).eq('user_id', userId).in('id', relatedTransactions.map((item) => item.id)).select('id')
            : Promise.resolve({ data: [], error: null }),
          relatedIncome.length
            ? supabase.from('income_entries').update({ account_id: accountId }).eq('user_id', userId).in('id', relatedIncome.map((item) => item.id)).select('id')
            : Promise.resolve({ data: [], error: null }),
          relatedContributions.length
            ? supabase.from('goal_contributions').update({ account_id: accountId }).eq('user_id', userId).in('id', relatedContributions.map((item) => item.id)).select('id')
            : Promise.resolve({ data: [], error: null }),
        ]);
        const failures = [transactionResult, incomeResult, contributionResult].filter((result) => result.error);
        failures.forEach((result) => console.error('Failed restoring account-linked records:', result.error));
        if (transactionResult.data) {
          const ids = new Set(transactionResult.data.map((item) => item.id));
          onTransactionsChange?.(transactions.map((item) =>
            ids.has(item.id) ? { ...item, account_id: accountId } : item
          ));
        }
        if (incomeResult.data) {
          const ids = new Set(incomeResult.data.map((item) => item.id));
          onIncomeEntriesChange?.(incomeEntries.map((item) =>
            ids.has(item.id) ? { ...item, account_id: accountId } : item
          ));
        }
        if (contributionResult.data) {
          const ids = new Set(contributionResult.data.map((item) => item.id));
          onGoalContributionsChange?.(goalContributions.map((item) =>
            ids.has(item.id) ? { ...item, account_id: accountId } : item
          ));
        }
        if (failures.length) {
          setError('The account was restored, but some linked records could not be reconnected. Retry Undo.');
          return false;
        }
        setError('');
        return true;
      },
    });
  };

  const runUndo = async () => {
    if (!undoAction || undoingDelete) return;
    setUndoingDelete(true);
    const restored = await undoAction.restore();
    if (restored) setUndoAction(null);
    setUndoingDelete(false);
  };

  const typeLabel = (type) =>
    ACCOUNT_TYPES.find((option) => option.value === type)?.label || type;

  const openAssignSheet = () => {
    setSelectedRecordKeys([]);
    setAssignmentAccountId(accounts[0]?.id || '');
    setAssignmentError('');
    setAssignReview(false);
    setAssignSheetOpen(true);
  };

  const toggleRecord = (recordKey) => {
    setSelectedRecordKeys((current) =>
      current.includes(recordKey)
        ? current.filter((key) => key !== recordKey)
        : [...current, recordKey]
    );
    setAssignReview(false);
  };

  const toggleAllRecords = () => {
    setSelectedRecordKeys((current) =>
      current.length === unassignedRecords.length
        ? []
        : unassignedRecords.map((record) => `${record.recordType}:${record.id}`)
    );
    setAssignReview(false);
  };

  const applyAssignment = async () => {
    if (!assignmentAccountId || selectedRecords.length === 0) return;

    setAssigning(true);
    setAssignmentError('');
    const expenseIds = selectedRecords
      .filter((record) => record.recordType === 'expense')
      .map((record) => record.id);
    const incomeIds = selectedRecords
      .filter((record) => record.recordType === 'income')
      .map((record) => record.id);
    const [expensesResult, incomeResult] = await Promise.all([
      expenseIds.length
        ? supabase
          .from('transactions')
          .update({ account_id: assignmentAccountId })
          .eq('user_id', userId)
          .in('id', expenseIds)
          .select('id, account_id')
        : Promise.resolve({ data: [], error: null }),
      incomeIds.length
        ? supabase
          .from('income_entries')
          .update({ account_id: assignmentAccountId })
          .eq('user_id', userId)
          .in('id', incomeIds)
          .select('id, account_id')
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (expensesResult.error) {
      console.error('Failed assigning expenses to account:', expensesResult.error);
    }
    if (incomeResult.error) {
      console.error('Failed assigning income to account:', incomeResult.error);
    }

    const updatedExpenseIds = new Set(
      (expensesResult.data || []).map((record) => record.id)
    );
    const updatedIncomeIds = new Set(
      (incomeResult.data || []).map((record) => record.id)
    );
    onTransactionsChange?.(
      transactions.map((transaction) =>
        updatedExpenseIds.has(transaction.id)
          ? { ...transaction, account_id: assignmentAccountId }
          : transaction
      )
    );
    onIncomeEntriesChange?.(
      incomeEntries.map((entry) =>
        updatedIncomeIds.has(entry.id)
          ? { ...entry, account_id: assignmentAccountId }
          : entry
      )
    );

    const allSelectedRecordsUpdated =
      !expensesResult.error &&
      !incomeResult.error &&
      updatedExpenseIds.size === expenseIds.length &&
      updatedIncomeIds.size === incomeIds.length;

    if (!allSelectedRecordsUpdated) {
      const updatedKeys = new Set([
        ...[...updatedExpenseIds].map((id) => `expense:${id}`),
        ...[...updatedIncomeIds].map((id) => `income:${id}`),
      ]);
      const remainingRecords = selectedRecords.filter(
        (record) => !updatedKeys.has(`${record.recordType}:${record.id}`)
      );
      setSelectedRecordKeys(
        remainingRecords.map((record) => `${record.recordType}:${record.id}`)
      );
      setAssignReview(false);
      setAssignmentError('Some records could not be assigned. Review and retry the remaining records.');
    } else {
      setAssignSheetOpen(false);
    }

    setAssigning(false);
  };

  if (loading) return <ListSkeleton rows={4} label="Loading accounts" />;
  if (loadError || goalContributionError) {
    return (
      <RetryState
        message={loadError || goalContributionError}
        onRetry={onRetry}
        retrying={loading}
      />
    );
  }

  return (
    <div className="accounts-layout">
      {undoAction && (
        <UndoToast
          message={undoAction.message}
          onUndo={runUndo}
          onDismiss={() => setUndoAction(null)}
          undoing={undoingDelete}
        />
      )}
      {error && !addSheetOpen && (
        <p
          role="alert"
          className="accounts-banner error-boundary"
        >
          {error}
        </p>
      )}
      {goalContributionError && (
        <p role="alert" className="accounts-banner error-boundary">
          {goalContributionError}
        </p>
      )}

      {showReturnToIncome && (
        <div className="accounts-income-banner accounts-banner flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            Add your account below, then return to Income to finish logging the payment.
          </p>
          <a
            href="#income"
            onClick={(event) => {
              event.preventDefault();
              onReturnToIncome?.();
            }}
            className="shrink-0 font-medium underline underline-offset-4"
          >
            Back to Income
          </a>
        </div>
      )}

      <section className="accounts-summary" aria-label="Combined account balance">
        <div className="accounts-summary-copy">
          <div>
            <h3 className="panel-heading">Combined balance</h3>
            <p className="accounts-formula">opening + income - expenses - goal savings</p>
          </div>
          <p className={`accounts-combined-balance ${totalBalance < 0 ? 'is-negative' : ''}`}>
            {formatMoney(totalBalance, currency)}
          </p>
        </div>
      </section>

      <div className="accounts-toolbar">
        <div>
          <h3 className="panel-heading">Accounts</h3>
          <p className="panel-subtitle">Balances update from income received and expenses paid from each account.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => {
          setForm(INITIAL_FORM);
          setError('');
          setAddSheetOpen(true);
        }}>
          Add account
        </button>
      </div>

      {unassignedRecords.length > 0 && (
        <section className="accounts-unassigned-section" aria-labelledby="accounts-unassigned-title">
          <div>
            <h3 id="accounts-unassigned-title" className="panel-heading">Unassigned</h3>
            <p className="panel-subtitle">
              {unassignedRecords.length} {unassignedRecords.length === 1 ? 'record' : 'records'}, {formatMoney(unassignedTotal, currency)} of spending
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={openAssignSheet}
            disabled={accounts.length === 0}
          >
            Assign
          </button>
        </section>
      )}

      {accounts.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          description="Add a cash, bank, or mobile-wallet account to get started."
        />
      ) : (
        <div className="accounts-grid">
          {accounts.map((account) => {
              const totals = accountTotals[account.id];
              const Icon =
                ACCOUNT_TYPES.find((option) => option.value === account.type)
                  ?.icon || Wallet;
              const isEditing = editingId === account.id;

              return (
                <article key={account.id} className="account-card">
                  {isEditing ? (
                    <div className="space-y-3">
                      <TextInput
                        aria-label="Account name"
                        type="text"
                        value={editForm.name}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            name: event.target.value,
                          }))
                        }
                      />
                      <div className="account-select-wrap">
                        <Select
                          aria-label="Account type"
                          className="account-select"
                        value={editForm.type}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            type: event.target.value,
                          }))
                        }
                        >
                        {ACCOUNT_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                        </Select>
                        <ChevronDown aria-hidden="true" />
                      </div>
                      <MoneyInput
                        currency={currency}
                        aria-label="Opening balance"
                        type="number"
                        step="0.01"
                        value={editForm.opening_balance}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            opening_balance: event.target.value,
                          }))
                        }
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(account.id)}
                          disabled={saving}
                          className="btn-primary flex-1"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="btn-secondary flex-1"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="account-card-content">
                      <div className="account-card-heading">
                        <div className="account-name-group">
                          <Icon className="account-type-icon" aria-hidden="true" />
                          <div>
                            <h4 className="account-name">{account.name}</h4>
                            <p className="account-type-label">{typeLabel(account.type)}</p>
                          </div>
                        </div>
                        <div className="account-actions">
                          <button
                            type="button"
                            onClick={() => startEdit(account)}
                            className="btn-ghost account-icon-button"
                            aria-label={`Edit ${account.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(account.id)}
                            className="btn-ghost-danger account-icon-button"
                            aria-label={`Delete ${account.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className={`account-balance ${totals.balance < 0 ? 'is-negative' : ''}`}>
                        {formatMoney(totals.balance, currency)}
                      </p>
                      <div className="account-breakdown">
                        <p>Income {formatMoney(totals.income, currency)}</p>
                        <p>Expenses {formatMoney(totals.expenses, currency)}</p>
                        <p>Goal savings {formatMoney(totals.savings, currency)}</p>
                      </div>
                    </div>
                  )}
                </article>
              );
          })}
        </div>
      )}

      {addSheetOpen && (
        <div className="accounts-sheet-backdrop" role="presentation" onClick={() => setAddSheetOpen(false)}>
          <section
            className="accounts-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="add-account-title" className="panel-title">Add account</h2>
            <p className="accounts-security-copy">
              SpendWise never asks for a card number, CVV, PIN, or online-banking password.
            </p>
            <form onSubmit={handleSubmit} className="accounts-form">
              {error && <p className="text-sm text-[var(--danger)]" role="alert">{error}</p>}
              <Field label="Account name" id="account_name">
                <TextInput
                  id="account_name"
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleFormChange}
                  placeholder="e.g. Main bank"
                  required
                />
              </Field>
              <Field label="Account type" id="account_type">
                <div className="account-select-wrap">
                  <Select
                    id="account_type"
                    name="type"
                    className="account-select"
                    value={form.type}
                    onChange={handleFormChange}
                  >
                    {ACCOUNT_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </Select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </Field>
              <Field label="Opening balance" id="account_opening_balance">
                <MoneyInput
                  currency={currency}
                  id="account_opening_balance"
                  name="opening_balance"
                  type="number"
                  step="0.01"
                  value={form.opening_balance}
                  onChange={handleFormChange}
                  placeholder="0.00"
                  required
                />
              </Field>
              <div className="accounts-sheet-actions">
                <button type="button" className="btn-secondary" onClick={() => setAddSheetOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Adding…' : 'Add account'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {assignSheetOpen && (
        <div className="accounts-sheet-backdrop" role="presentation" onClick={() => setAssignSheetOpen(false)}>
          <section
            className="accounts-sheet accounts-assign-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-expenses-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="assign-expenses-title" className="panel-title">Assign unassigned expenses</h2>
            {!assignReview ? (
              <>
                <div className="accounts-selection-header">
                  <label className="accounts-checkbox-row">
                    <input
                      type="checkbox"
                      checked={
                        unassignedRecords.length > 0 &&
                        selectedRecordKeys.length === unassignedRecords.length
                      }
                      onChange={toggleAllRecords}
                    />
                    <span>Select all ({unassignedRecords.length})</span>
                  </label>
                  <span>{selectedRecordKeys.length} selected</span>
                </div>
                <ul className="accounts-unassigned-list">
                  {unassignedRecords.map((record) => {
                    const recordKey = `${record.recordType}:${record.id}`;
                    return (
                    <li key={recordKey}>
                      <label className="accounts-checkbox-row">
                        <input
                          type="checkbox"
                          checked={selectedRecordKeys.includes(recordKey)}
                          onChange={() => toggleRecord(recordKey)}
                        />
                        <span className="accounts-unassigned-record">
                          <span>{record.description || record.category || (record.recordType === 'income' ? 'Income' : 'Expense')}</span>
                          <span>{record.recordType === 'income' ? 'Income' : 'Expense'} · {record.date} · {formatMoney(record.amount, currency)}</span>
                        </span>
                      </label>
                    </li>
                    );
                  })}
                </ul>
                <Field label="Assign to account" id="assignment-account">
                  <div className="account-select-wrap">
                    <Select
                      id="assignment-account"
                      className="account-select"
                      value={assignmentAccountId}
                      onChange={(event) => setAssignmentAccountId(event.target.value)}
                    >
                      {accounts.map((account) => (
                        <option key={account.id} value={account.id}>{account.name}</option>
                      ))}
                    </Select>
                    <ChevronDown aria-hidden="true" />
                  </div>
                </Field>
                {assignmentError && <p className="text-sm text-[var(--danger)]" role="alert">{assignmentError}</p>}
                <div className="accounts-sheet-actions">
                  <button type="button" className="btn-secondary" onClick={() => setAssignSheetOpen(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={selectedRecordKeys.length === 0 || !assignmentAccountId}
                    onClick={() => setAssignReview(true)}
                  >
                    Review assignment
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="panel-muted">
                  Assign {selectedRecords.length} {selectedRecords.length === 1 ? 'record' : 'records'} to {selectedAccount?.name}. Expenses: {formatMoney(selectedExpenseTotal, currency)}. Income: {formatMoney(selectedIncomeTotal, currency)}.
                </p>
                <div className="accounts-balance-preview">
                  <p><span>Current balance</span><strong>{formatMoney(selectedAccountBalance, currency)}</strong></p>
                  <p><span>New balance</span><strong className={projectedAccountBalance < 0 ? 'is-negative' : ''}>{formatMoney(projectedAccountBalance, currency)}</strong></p>
                </div>
                {assignmentError && <p className="text-sm text-[var(--danger)]" role="alert">{assignmentError}</p>}
                <div className="accounts-sheet-actions">
                  <button type="button" className="btn-secondary" onClick={() => setAssignReview(false)} disabled={assigning}>
                    Back
                  </button>
                  <button type="button" className="btn-primary" onClick={applyAssignment} disabled={assigning}>
                    {assigning ? 'Applying…' : 'Confirm and apply'}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteId != null}
        title="Are you sure you want to delete this account?"
        message="This account will be removed. Linked activity stays in your history and can be reconnected using Undo."
        confirmLabel="Delete account"
        danger
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export default Accounts;
