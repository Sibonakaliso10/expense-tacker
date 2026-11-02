import { useMemo, useState } from 'react';
import { Landmark, Pencil, Smartphone, Trash2, Wallet } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { formatCurrency } from './formatCurrency';
import ConfirmDialog from './ConfirmDialog';
import EmptyState from './EmptyState';

const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Cash', icon: Wallet },
  { value: 'bank', label: 'Bank / debit', icon: Landmark },
  { value: 'mobile_wallet', label: 'Mobile wallet', icon: Smartphone },
];

const INITIAL_FORM = { name: '', type: 'bank', opening_balance: '' };

function Accounts({
  userId,
  accounts,
  transactions,
  incomeEntries,
  currency = 'ZAR',
  onAccountsChange,
  showReturnToIncome = false,
  onReturnToIncome,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  const accountTotals = useMemo(() => {
    const totals = Object.fromEntries(
      accounts.map((account) => [
        account.id,
        {
          income: 0,
          expenses: 0,
          balance: Number(account.opening_balance || 0),
        },
      ])
    );

    for (const entry of incomeEntries) {
      if (entry.account_id && totals[entry.account_id]) {
        const amount = Number(entry.amount || 0);
        totals[entry.account_id].income += amount;
        totals[entry.account_id].balance += amount;
      }
    }

    for (const transaction of transactions) {
      if (transaction.account_id && totals[transaction.account_id]) {
        const amount = Number(transaction.amount || 0);
        totals[transaction.account_id].expenses += amount;
        totals[transaction.account_id].balance -= amount;
      }
    }

    return totals;
  }, [accounts, incomeEntries, transactions]);

  const totalBalance = useMemo(
    () =>
      accounts.reduce(
        (sum, account) => sum + Number(account.opening_balance || 0),
        0
      ) +
      incomeEntries.reduce(
        (sum, entry) => sum + Number(entry.amount || 0),
        0
      ) -
      transactions.reduce(
        (sum, transaction) => sum + Number(transaction.amount || 0),
        0
      ),
    [accounts, incomeEntries, transactions]
  );

  const unassignedCount = useMemo(
    () =>
      incomeEntries.filter((entry) => !entry.account_id).length +
      transactions.filter((transaction) => !transaction.account_id).length,
    [incomeEntries, transactions]
  );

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
  };

  const typeLabel = (type) =>
    ACCOUNT_TYPES.find((option) => option.value === type)?.label || type;

  return (
    <div className="space-y-6">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600"
        >
          {error}
        </p>
      )}

      {showReturnToIncome && (
        <div className="flex flex-col gap-3 rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-4 text-sm text-white sm:flex-row sm:items-center sm:justify-between">
          <p>
            Add your account below, then return to Income to finish logging the payment.
          </p>
          <a
            href="#income"
            onClick={(event) => {
              event.preventDefault();
              onReturnToIncome?.();
            }}
            className="shrink-0 font-semibold text-indigo-200 underline underline-offset-4 transition-colors hover:text-white"
          >
            Back to Income
          </a>
        </div>
      )}

      <div className="dashboard-panel-inner">
        <h3 className="panel-heading">Add account manually</h3>
        <p className="mt-1 text-sm text-white/70">
          Enter only a name, type, and opening balance. SpendWise never asks
          for a card number, CVV, PIN, or online-banking password.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-5 grid gap-4 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end"
        >
          <div>
            <label htmlFor="account_name" className="form-label">
              Account name
            </label>
            <input
              id="account_name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleFormChange}
              placeholder="e.g. Main bank"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="account_type" className="form-label">
              Account type
            </label>
            <select
              id="account_type"
              name="type"
              value={form.type}
              onChange={handleFormChange}
              className="input-field appearance-none"
            >
              {ACCOUNT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="account_opening_balance" className="form-label">
              Opening balance
            </label>
            <input
              id="account_opening_balance"
              name="opening_balance"
              type="number"
              step="0.01"
              value={form.opening_balance}
              onChange={handleFormChange}
              placeholder="0.00"
              className="input-field"
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full xl:w-auto"
          >
            {saving ? 'Adding…' : 'Add account'}
          </button>
        </form>
      </div>

      <div className="dashboard-panel-inner">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="panel-heading">Your accounts</h3>
            <p className="mt-1 text-sm text-white/70">
              Balances update from income received and expenses paid from each
              account.
            </p>
          </div>
          <p className="text-sm text-emerald-300">
            Combined balance:{' '}
            <span className="font-semibold">
              {formatCurrency(totalBalance, currency)}
            </span>
          </p>
        </div>

        {unassignedCount > 0 && (
          <p className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            {unassignedCount} older record{unassignedCount === 1 ? '' : 's'} remain unassigned. They affect the combined balance but not an individual account card.
          </p>
        )}

        {accounts.length === 0 ? (
          <EmptyState
            title="No accounts yet"
            description="Add a cash, bank, or mobile-wallet account above."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {accounts.map((account) => {
              const totals = accountTotals[account.id];
              const Icon =
                ACCOUNT_TYPES.find((option) => option.value === account.type)
                  ?.icon || Wallet;
              const isEditing = editingId === account.id;

              return (
                <article
                  key={account.id}
                  className="rounded-2xl border border-slate-700/60 bg-slate-900/40 p-4"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            name: event.target.value,
                          }))
                        }
                        className="input-field"
                      />
                      <select
                        value={editForm.type}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            type: event.target.value,
                          }))
                        }
                        className="input-field appearance-none"
                      >
                        {ACCOUNT_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={editForm.opening_balance}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            opening_balance: event.target.value,
                          }))
                        }
                        className="input-field"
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
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="rounded-xl bg-indigo-500/15 p-2 text-indigo-300">
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <h4 className="font-semibold text-white">
                              {account.name}
                            </h4>
                            <p className="text-xs text-white/60">
                              {typeLabel(account.type)}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(account)}
                            className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"
                            aria-label={`Edit ${account.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(account.id)}
                            className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10"
                            aria-label={`Delete ${account.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <p
                        className={`mt-5 text-2xl font-semibold ${
                          totals.balance >= 0
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                      >
                        {formatCurrency(totals.balance, currency)}
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <p className="rounded-lg bg-emerald-500/10 px-2 py-1.5 text-emerald-200">
                          Income {formatCurrency(totals.income, currency)}
                        </p>
                        <p className="rounded-lg bg-rose-500/10 px-2 py-1.5 text-rose-200">
                          Expenses {formatCurrency(totals.expenses, currency)}
                        </p>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDeleteId != null}
        title="Delete account?"
        message="The account will be removed. Existing income and expenses will remain in history but become unassigned."
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export default Accounts;
