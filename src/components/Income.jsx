import { useEffect, useMemo, useState } from 'react';
import { Trash2, Pencil } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { formatCurrency } from './formatCurrency';
import { getTodayDateInputValue } from '../utils/dateUtils';
import EmptyState from './EmptyState';
import ConfirmDialog from './ConfirmDialog';

const inputClasses = 'input-field input-field-icon';

function sortEntriesNewestFirst(list) {
  return [...list].sort((a, b) => {
    const dateCompare = (b.date || '').localeCompare(a.date || '');
    if (dateCompare !== 0) return dateCompare;
    return String(b.id).localeCompare(String(a.id));
  });
}

function Income({
  userId,
  currency = 'ZAR',
  accounts = [],
  onEntriesChange,
  onManageAccounts,
}) {
  const [streams, setStreams] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
      setError('');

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
        setError(
          loadError.message?.includes('permission denied') || loadError.code === '42501'
            ? 'Income tables exist but permissions are missing. Run supabase/income-tables-fix.sql in Supabase SQL Editor, then refresh.'
            : `Could not load income data: ${loadError.message}`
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
  }, [userId]);

  useEffect(() => {
    if (loading || typeof onEntriesChange !== 'function') return;
    onEntriesChange(entries);
  }, [entries, loading, onEntriesChange]);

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
  };

  if (loading) {
    return <p className="panel-muted">Loading income…</p>;
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {error}
        </p>
      )}

      <div className="dashboard-panel-inner">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="panel-heading">Income streams</h3>
            <p className="mt-1 text-sm text-white/70">
              Add sources like salary or freelance work with an expected amount.
            </p>
          </div>
          <p className="text-sm text-emerald-300">
            Total logged: <span className="font-semibold">{formatCurrency(totalLogged, currency)}</span>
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
                  className="flex flex-col gap-3 rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 sm:flex-row sm:items-center sm:justify-between"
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
                        <p className="font-medium text-white">{stream.name}</p>
                        <p className="text-sm text-white/70">
                          Expected {formatCurrency(Number(stream.expected_amount || 0), currency)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEditStream(stream)}
                          className="rounded-lg border border-slate-600/50 p-2 text-white/80 hover:text-white"
                          aria-label={`Edit ${stream.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteStreamId(stream.id)}
                          className="rounded-lg border border-rose-500/30 p-2 text-rose-300 hover:text-rose-200"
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
        <p className="mb-4 text-sm text-white/70">Record income when it arrives.</p>

        {accounts.length === 0 && (
          <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-white">
            <p>Add a manual account before logging income. No card details are needed.</p>
            <button
              type="button"
              onClick={onManageAccounts}
              className="mt-2 font-semibold text-amber-200 hover:text-white hover:underline"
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

      <div className="dashboard-panel-inner overflow-x-auto">
        <h3 className="panel-heading mb-4">Income history</h3>
        {entries.length === 0 ? (
          <EmptyState
            title="No income logged yet"
            description="Logged payments appear here separately from your expense transactions."
          />
        ) : (
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-700/60 text-white/80">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Stream</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-800/60 text-slate-200">
                  <td className="px-4 py-3">{entry.date}</td>
                  <td className="px-4 py-3">{streamMap[entry.stream_id]?.name || 'Unknown'}</td>
                  <td className="px-4 py-3">{accountMap[entry.account_id]?.name || 'Unassigned'}</td>
                  <td className="px-4 py-3 font-medium text-emerald-300">
                    {formatCurrency(Number(entry.amount || 0), currency)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPendingDeleteEntryId(entry.id)}
                      className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10"
                      aria-label="Delete income entry"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={pendingDeleteStreamId != null}
        title="Delete income stream?"
        message="This removes the stream and all logged income linked to it."
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteStreamId(null)}
        onConfirm={confirmDeleteStream}
      />

      <ConfirmDialog
        open={pendingDeleteEntryId != null}
        title="Delete income entry?"
        message="This permanently removes the logged income record."
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteEntryId(null)}
        onConfirm={confirmDeleteEntry}
      />
    </div>
  );
}

export default Income;
