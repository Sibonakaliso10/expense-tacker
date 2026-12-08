import { useEffect, useMemo, useState } from 'react';
import { Trash2, Pencil } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { formatMoney } from '../lib/money';
import { getTodayDateInputValue } from '../utils/dateUtils';
import EmptyState from './EmptyState';
import ConfirmDialog from './ConfirmDialog';
import { ListSkeleton, RetryState, UndoToast } from './AsyncStates';

const inputClasses = 'input-field input-field-icon';

function sortEntriesNewestFirst(list) {
  return [...list].sort((a, b) => {
    const dateCompare = (b.date || '').localeCompare(a.date || '');
    if (dateCompare !== 0) return dateCompare;
    return String(b.id).localeCompare(String(a.id));
  });
}

function Income({
  currency = 'SZL',
  userId,
  accounts = [],
  accountsLoadError = '',
  onRetryDashboardData,
  onEntriesChange,
  onManageAccounts,
}) {
  const [streams, setStreams] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [streamForm, setStreamForm] = useState({ name: '', expected_amount: '' });
  const [savingStream, setSavingStream] = useState(false);
  const [editingStreamId, setEditingStreamId] = useState(null);
  const [editStreamForm, setEditStreamForm] = useState({ name: '', expected_amount: '' });

  const [entryForm, setEntryForm] = useState({
    stream_id: '',
    account_id: '',
    amount: '',
    date: '',
  });
  const [savingEntry, setSavingEntry] = useState(false);

  const [pendingDeleteStreamId, setPendingDeleteStreamId] = useState(null);
  const [pendingDeleteEntryId, setPendingDeleteEntryId] = useState(null);
  const [undoAction, setUndoAction] = useState(null);
  const [undoingDelete, setUndoingDelete] = useState(false);

  const today = getTodayDateInputValue();

  const streamMap = useMemo(
    () => Object.fromEntries(streams.map((stream) => [stream.id, stream])),
    [streams]
  );

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account])),
    [accounts]
  );

  const totalLogged = useMemo(
    () => entries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0),
    [entries]
  );

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    const loadIncome = async () => {
      setLoading(true);
      setLoadError('');

      const [streamsResult, entriesResult] = await Promise.all([
        supabase
          .from('income_streams')
          .select('id, name, expected_amount, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: true }),
        supabase
          .from('income_entries')
          .select('id, stream_id, account_id, amount, date, created_at')
          .eq('user_id', userId)
          .order('date', { ascending: false }),
      ]);

      if (cancelled) return;

      if (streamsResult.error || entriesResult.error) {
        const loadError = streamsResult.error || entriesResult.error;
        console.error('Failed loading income:', loadError);
        setLoadError(
          loadError.message?.includes('permission denied') || loadError.code === '42501'
            ? 'Income tables exist but permissions are missing. Run supabase/income-tables-fix.sql in Supabase SQL Editor, then refresh.'
            : 'Could not load income data.'
        );
      } else {
        setStreams(streamsResult.data || []);
        setEntries(sortEntriesNewestFirst(entriesResult.data || []));
      }

      setLoading(false);
    };

    loadIncome();

    return () => {
      cancelled = true;
    };
  }, [userId, retryKey]);

  useEffect(() => {
    if (loading || loadError || typeof onEntriesChange !== 'function') return;
    onEntriesChange(entries);
  }, [entries, loading, loadError, onEntriesChange]);

  const handleStreamSubmit = async (event) => {
    event.preventDefault();
    const name = streamForm.name.trim();
    const expected = Number(streamForm.expected_amount);

    if (!name) {
      setError('Stream name is required.');
      return;
    }
    if (streamForm.expected_amount === '' || Number.isNaN(expected) || expected < 0) {
      setError('Expected amount must be zero or more.');
      return;
    }

    setSavingStream(true);
    setError('');

    const { data, error: insertError } = await supabase
      .from('income_streams')
      .insert([{ user_id: userId, name, expected_amount: expected }])
      .select('id, name, expected_amount, created_at');

    if (insertError) {
      console.error('Failed creating income stream:', insertError);
      setError('Could not add income stream. Please try again.');
    } else if (data?.[0]) {
      setStreams((prev) => [...prev, data[0]]);
      setStreamForm({ name: '', expected_amount: '' });
    }

    setSavingStream(false);
  };

  const startEditStream = (stream) => {
    setEditingStreamId(stream.id);
    setEditStreamForm({
      name: stream.name,
      expected_amount: String(stream.expected_amount ?? ''),
    });
  };

  const handleSaveStreamEdit = async (streamId) => {
    const name = editStreamForm.name.trim();
    const expected = Number(editStreamForm.expected_amount);

    if (!name) {
      setError('Stream name is required.');
      return;
    }
    if (editStreamForm.expected_amount === '' || Number.isNaN(expected) || expected < 0) {
      setError('Expected amount must be zero or more.');
      return;
    }

    setError('');
    const { data, error: updateError } = await supabase
      .from('income_streams')
      .update({ name, expected_amount: expected })
      .eq('id', streamId)
      .eq('user_id', userId)
      .select('id, name, expected_amount, created_at')
      .single();

    if (updateError) {
      console.error('Failed updating income stream:', updateError);
      setError('Could not update income stream.');
      return;
    }

    setStreams((prev) => prev.map((stream) => (stream.id === streamId ? data : stream)));
    setEditingStreamId(null);
  };

  const confirmDeleteStream = async () => {
    const streamId = pendingDeleteStreamId;
    setPendingDeleteStreamId(null);
    if (!streamId) return;
    const stream = streams.find((item) => item.id === streamId);
    if (!stream) return;
    const relatedEntries = entries.filter((entry) => entry.stream_id === streamId);

    const { error: deleteError } = await supabase
      .from('income_streams')
      .delete()
      .eq('id', streamId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Failed deleting income stream:', deleteError);
      setError('Could not delete income stream.');
      return;
    }

    setStreams((prev) => prev.filter((stream) => stream.id !== streamId));
    setEntries((prev) => prev.filter((entry) => entry.stream_id !== streamId));
    let streamRestored = false;
    setUndoAction({
      message: `${stream.name} and its logged income deleted.`,
      restore: async () => {
        if (!streamRestored) {
          const { error: restoreError } = await supabase
            .from('income_streams')
            .insert([{ ...stream, user_id: userId }]);
          if (restoreError) {
            console.error('Failed restoring income stream:', restoreError);
            setError('Could not undo stream deletion. Please retry.');
            return false;
          }
          streamRestored = true;
          setStreams((prev) => [...prev.filter((item) => item.id !== streamId), stream]);
        }
        if (relatedEntries.length) {
          const { error: entriesRestoreError } = await supabase
            .from('income_entries')
            .insert(relatedEntries.map((entry) => ({ ...entry, user_id: userId })));
          if (entriesRestoreError) {
            console.error('Failed restoring stream income entries:', entriesRestoreError);
            setError('The stream was restored, but its income history could not be restored. Retry Undo.');
            return false;
          }
          setEntries((prev) => sortEntriesNewestFirst([
            ...prev,
            ...relatedEntries.filter((entry) => !prev.some((item) => item.id === entry.id)),
          ]));
        }
        setError('');
        return true;
      },
    });
  };

  const handleEntrySubmit = async (event) => {
    event.preventDefault();

    const amount = Number(entryForm.amount);
    if (!entryForm.stream_id) {
      setError('Select an income stream.');
      return;
    }
    if (!entryForm.account_id) {
      setError('Select the account that received this income.');
      return;
    }
    if (!entryForm.date) {
      setError('Date is required.');
      return;
    }
    if (entryForm.date > today) {
      setError('Income date cannot be in the future.');
      return;
    }
    if (entryForm.amount === '' || Number.isNaN(amount) || amount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }

    setSavingEntry(true);
    setError('');

    const { data, error: insertError } = await supabase
      .from('income_entries')
      .insert([
        {
          user_id: userId,
          stream_id: entryForm.stream_id,
          account_id: entryForm.account_id,
          amount,
          date: entryForm.date,
        },
      ])
      .select('id, stream_id, account_id, amount, date, created_at');

    if (insertError) {
      console.error('Failed logging income:', insertError);
      setError('Could not log income. Please try again.');
    } else if (data?.[0]) {
      setEntries((prev) => sortEntriesNewestFirst([data[0], ...prev]));
      setEntryForm((prev) => ({ ...prev, amount: '', date: '' }));
    }

    setSavingEntry(false);
  };

  const confirmDeleteEntry = async () => {
    const entryId = pendingDeleteEntryId;
    setPendingDeleteEntryId(null);
    if (!entryId) return;

    const { error: deleteError } = await supabase
      .from('income_entries')
      .delete()
      .eq('id', entryId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Failed deleting income entry:', deleteError);
      setError('Could not delete income entry.');
      return;
    }

    setEntries((prev) => prev.filter((entry) => entry.id !== entryId));
    const deletedEntry = entries.find((entry) => entry.id === entryId);
    if (deletedEntry) {
      setUndoAction({
        message: 'Income entry deleted.',
        restore: async () => {
          const { error: restoreError } = await supabase
            .from('income_entries')
            .insert([{ ...deletedEntry, user_id: userId }]);
          if (restoreError) {
            console.error('Failed restoring income entry:', restoreError);
            setError('Could not undo income deletion. Please retry.');
            return false;
          }
          setEntries((prev) => sortEntriesNewestFirst([...prev, deletedEntry]));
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

  if (loading) {
    return <ListSkeleton rows={4} label="Loading income" />;
  }
  if (accountsLoadError || loadError) {
    return (
      <RetryState
        message={accountsLoadError || loadError}
        onRetry={accountsLoadError ? onRetryDashboardData : () => setRetryKey((key) => key + 1)}
      />
    );
  }

  return (
    <div className="space-y-6">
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

      <div className="dashboard-panel-inner">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="panel-heading">Income streams</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Add sources like salary or freelance work with an expected amount.
            </p>
          </div>
          <p className="text-sm text-[var(--income)]">
            Total logged: <span className="font-semibold">{formatMoney(totalLogged, currency)}</span>
          </p>
        </div>

        <form onSubmit={handleStreamSubmit} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label htmlFor="stream_name" className="form-label">Stream name</label>
            <input
              id="stream_name"
              name="name"
              type="text"
              value={streamForm.name}
              onChange={(event) => setStreamForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="e.g. Salary"
              className="input-field"
              required
            />
          </div>
          <div>
            <label htmlFor="stream_expected" className="form-label">Expected amount</label>
            <input
              id="stream_expected"
              name="expected_amount"
              type="number"
              min="0"
              step="0.01"
              value={streamForm.expected_amount}
              onChange={(event) => setStreamForm((prev) => ({ ...prev, expected_amount: event.target.value }))}
              placeholder="0.00"
              className="input-field"
              required
            />
          </div>
          <button type="submit" disabled={savingStream} className="btn-primary w-full md:w-auto">
            {savingStream ? 'Adding…' : 'Add stream'}
          </button>
        </form>

        {streams.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No income streams yet"
              description="Create your first stream above, then log income when it arrives."
            />
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {streams.map((stream) => {
              const isEditing = editingStreamId === stream.id;
              return (
                <li
                  key={stream.id}
                  className="income-stream-row"
                >
                  {isEditing ? (
                    <>
                      <div className="grid flex-1 gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editStreamForm.name}
                          onChange={(event) => setEditStreamForm((prev) => ({ ...prev, name: event.target.value }))}
                          className="input-field"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={editStreamForm.expected_amount}
                          onChange={(event) => setEditStreamForm((prev) => ({ ...prev, expected_amount: event.target.value }))}
                          className="input-field"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleSaveStreamEdit(stream.id)} className="btn-primary px-4 py-2">
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingStreamId(null)} className="btn-secondary px-4 py-2">
                          Cancel
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <p className="font-medium text-[var(--ink)]">{stream.name}</p>
                        <p className="text-sm text-[var(--muted)]">
                          Expected {formatMoney(Number(stream.expected_amount || 0), currency)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEditStream(stream)}
                          className="btn-ghost account-icon-button"
                          aria-label={`Edit ${stream.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteStreamId(stream.id)}
                          className="btn-ghost-danger account-icon-button"
                          aria-label={`Delete ${stream.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="dashboard-panel-inner">
        <h3 className="panel-heading mb-1">Log income</h3>
        <p className="mb-4 text-sm text-[var(--muted)]">Record income when it arrives.</p>

        {accounts.length === 0 && (
          <div className="income-account-notice mb-4 p-4 text-sm">
            <p>Add a manual account before logging income. No card details are needed.</p>
            <button
              type="button"
              onClick={onManageAccounts}
              className="mt-2 font-semibold text-[var(--brand)] underline underline-offset-2"
            >
              Go to Accounts
            </button>
          </div>
        )}

        <form onSubmit={handleEntrySubmit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label htmlFor="entry_stream" className="form-label">Income stream</label>
            <select
              id="entry_stream"
              value={entryForm.stream_id}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, stream_id: event.target.value }))}
              className={`${inputClasses} appearance-none`}
              required
              disabled={streams.length === 0}
            >
              <option value="">Select stream</option>
              {streams.map((stream) => (
                <option key={stream.id} value={stream.id}>{stream.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="entry_account" className="form-label">Received into</label>
            <select
              id="entry_account"
              value={entryForm.account_id}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, account_id: event.target.value }))}
              className={`${inputClasses} appearance-none`}
              required
              disabled={accounts.length === 0}
            >
              <option value="">Select account</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="entry_amount" className="form-label">Amount received</label>
            <input
              id="entry_amount"
              type="number"
              min="0"
              step="0.01"
              value={entryForm.amount}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, amount: event.target.value }))}
              placeholder="0.00"
              className="input-field"
              required
              disabled={streams.length === 0 || accounts.length === 0}
            />
          </div>
          <div>
            <label htmlFor="entry_date" className="form-label">Date received</label>
            <input
              id="entry_date"
              type="date"
              max={today}
              value={entryForm.date}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, date: event.target.value }))}
              className="input-field"
              required
              disabled={streams.length === 0 || accounts.length === 0}
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={savingEntry || streams.length === 0 || accounts.length === 0}
              className="btn-primary w-full"
            >
              {savingEntry ? 'Saving…' : 'Log income'}
            </button>
          </div>
        </form>
      </div>

      <section className="dashboard-panel-inner income-history">
        <h3 className="panel-heading mb-4">Income history</h3>
        {entries.length === 0 ? (
          <EmptyState
            title="No income logged yet"
            description="Logged payments appear here separately from your expense transactions."
          />
        ) : (
          <ul className="income-history-list">
              {entries.map((entry) => (
                <li key={entry.id} className="income-history-row">
                  <div className="income-history-copy">
                    <span>{entry.date} · {streamMap[entry.stream_id]?.name || 'Unknown'} · {accountMap[entry.account_id]?.name || 'Unassigned'}</span>
                  </div>
                  <div className="income-history-actions">
                    <span className="income-history-amount">{formatMoney(Number(entry.amount || 0), currency)}</span>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteEntryId(entry.id)}
                      className="btn-ghost-danger account-icon-button"
                      aria-label={`Delete income entry from ${streamMap[entry.stream_id]?.name || 'unknown stream'}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={pendingDeleteStreamId != null}
        title="Delete income stream?"
        message="This removes the stream and its logged income. You can restore them briefly with Undo."
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteStreamId(null)}
        onConfirm={confirmDeleteStream}
      />

      <ConfirmDialog
        open={pendingDeleteEntryId != null}
        title="Delete income entry?"
        message="This removes the logged income record. You can restore it briefly with Undo."
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteEntryId(null)}
        onConfirm={confirmDeleteEntry}
      />
    </div>
  );
}

export default Income;
