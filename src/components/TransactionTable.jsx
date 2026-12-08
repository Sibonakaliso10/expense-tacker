import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  MoreHorizontal,
  Pencil,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney } from '../lib/money';
import { getTodayDateInputValue } from '../utils/dateUtils';
import { DateInput, EmptyState, Field, MoneyInput, Select, TextInput } from './ui';
import ConfirmDialog from './ConfirmDialog';
import { RetryState } from './AsyncStates';

const PAGE_SIZE = 20;

function formatTransactionDate(date) {
  if (!date) return '—';
  const parsedDate = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsedDate.getTime())) return date;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(parsedDate);
}

function TransactionTable({
  currency = 'SZL',
  transactions = [],
  accounts = [],
  categories = [],
  searchQuery,
  onSearchChange,
  periodFilter,
  categoryFilter,
  accountFilter,
  unassignedFilter,
  customFrom,
  customTo,
  onFilterChange,
  onClearFilters,
  filterKey,
  onDeleteTransaction,
  onUpdateTransaction,
  onExportCsv,
  exporting = false,
  loading = false,
  loadError = '',
  onRetry,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [pagination, setPagination] = useState({ filterKey: '', page: 1 });
  const moreMenuRef = useRef(null);

  const accountMap = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const filteredExpenseTotal = useMemo(
    () => transactions.reduce(
      (sum, transaction) => sum + Number(transaction.amount || 0),
      0
    ),
    [transactions]
  );
  const pageCount = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const page = Math.min(
    pagination.filterKey === filterKey ? pagination.page : 1,
    pageCount
  );
  const pageTransactions = transactions.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );
  const selectedTransactions = transactions.filter(
    (transaction) => transaction.id === pendingDeleteId
  );
  const deleteTarget = selectedTransactions[0];
  const isEditing = editingTransaction != null;

  useEffect(() => {
    if (!isEditing && !showPrintPreview) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !savingEdit) {
        setEditingTransaction(null);
        setEditForm(null);
        setShowPrintPreview(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isEditing, savingEdit, showPrintPreview]);

  useEffect(() => {
    if (!moreOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!moreMenuRef.current?.contains(event.target)) setMoreOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  const openEditSheet = (transaction) => {
    setEditingTransaction(transaction);
    setEditForm({
      amount: String(transaction.amount ?? ''),
      category: transaction.category || '',
      account_id: transaction.account_id || '',
      date: transaction.date || getTodayDateInputValue(),
      description: transaction.description || '',
    });
    setEditErrors({});
    setEditError('');
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;
    setEditForm((previous) => ({ ...previous, [name]: value }));
    setEditErrors((previous) => ({ ...previous, [name]: '' }));
    setEditError('');
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    const amount = Number(editForm.amount);
    const nextErrors = {};
    if (!Number.isFinite(amount) || amount <= 0) {
      nextErrors.amount = 'Enter an amount greater than zero.';
    }
    if (!editForm.category) {
      nextErrors.category = 'Choose a category.';
    }
    if (!editForm.date) {
      nextErrors.date = 'Choose a date.';
    } else if (editForm.date > getTodayDateInputValue()) {
      nextErrors.date = 'Transaction date cannot be in the future.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setEditErrors(nextErrors);
      return;
    }

    setSavingEdit(true);
    const saved = await onUpdateTransaction(editingTransaction.id, {
      amount,
      category: editForm.category,
      account_id: editForm.account_id || null,
      date: editForm.date,
      description: editForm.description.trim(),
    });
    if (saved) {
      setEditingTransaction(null);
      setEditForm(null);
    } else {
      setEditError('Could not save your changes. Please try again.');
    }
    setSavingEdit(false);
  };

  const handleExport = () => {
    setMoreOpen(false);
    onExportCsv?.();
  };

  const openPrintPreview = () => {
    setMoreOpen(false);
    setShowPrintPreview(true);
  };

  const handleDeleteConfirmed = () => {
    if (deleteTarget) onDeleteTransaction(deleteTarget.id);
    setPendingDeleteId(null);
    setEditingTransaction(null);
    setEditForm(null);
  };

  return (
    <>
      <section aria-label="Transactions" className="transactions-page">
        <div className="transactions-toolbar">
          <div className="transactions-toolbar-heading">
            <h2 className="panel-title">Transactions</h2>
            {loading || loadError ? (
              <span className="transactions-summary-skeleton" aria-label="Loading transactions" />
            ) : (
              <p className="transactions-summary">
                {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'}
                {' · '}{formatMoney(filteredExpenseTotal, currency)} spent
              </p>
            )}
          </div>

          <div className="transactions-filters">
            <label className="transactions-search">
              <span className="sr-only">Search transactions</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search transactions"
              />
            </label>

            <label className="transactions-filter-control">
              <span className="sr-only">Period</span>
              <Select
                aria-label="Period"
                value={periodFilter}
                onChange={(event) => onFilterChange('period', event.target.value)}
              >
                <option value="this-month">This month</option>
                <option value="last-month">Last month</option>
                <option value="custom">Custom</option>
              </Select>
              <ChevronDown aria-hidden="true" />
            </label>

            <label className="transactions-filter-control">
              <span className="sr-only">Category</span>
              <Select
                aria-label="Category"
                value={categoryFilter}
                onChange={(event) => onFilterChange('category', event.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </Select>
              <ChevronDown aria-hidden="true" />
            </label>

            <label className="transactions-filter-control">
              <span className="sr-only">Account</span>
              <Select
                aria-label="Account"
                value={accountFilter}
                onChange={(event) => onFilterChange('account', event.target.value)}
              >
                <option value="">All accounts</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
              </Select>
              <ChevronDown aria-hidden="true" />
            </label>

            <label className="transactions-unassigned-toggle">
              <input
                type="checkbox"
                checked={unassignedFilter}
                onChange={(event) =>
                  onFilterChange('filter', event.target.checked ? 'unassigned' : '')
                }
              />
              <span>Unassigned</span>
            </label>

            {periodFilter === 'custom' && (
              <div className="transactions-custom-dates">
                <DateInput
                  aria-label="From date"
                  value={customFrom}
                  max={customTo || getTodayDateInputValue()}
                  onChange={(event) => onFilterChange('from', event.target.value)}
                />
                <span>to</span>
                <DateInput
                  aria-label="To date"
                  value={customTo}
                  min={customFrom || undefined}
                  max={getTodayDateInputValue()}
                  onChange={(event) => onFilterChange('to', event.target.value)}
                />
              </div>
            )}

            <div className="transactions-more" ref={moreMenuRef}>
              <button
                type="button"
                className="btn-secondary transactions-more-button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                <MoreHorizontal aria-hidden="true" />
                More
              </button>
              {moreOpen && (
                <div className="transactions-more-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={openPrintPreview}
                    disabled={loading || transactions.length === 0}
                  >
                    <Printer aria-hidden="true" />
                    Print
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleExport}
                    disabled={exporting || loading || transactions.length === 0}
                  >
                    <Download aria-hidden="true" />
                    {exporting ? 'Exporting…' : 'Export CSV'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {periodFilter === 'custom' && (
          <p className="transactions-period-hint">
            {customFrom && customTo
              ? `Showing ${formatTransactionDate(customFrom)}–${formatTransactionDate(customTo)}`
              : 'Choose a start date, end date, or both.'}
          </p>
        )}

        {loading ? (
          <div className="transactions-skeleton-list" aria-label="Loading transactions">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="transactions-skeleton-row" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <RetryState message={loadError} onRetry={onRetry} />
        ) : transactions.length === 0 ? (
          <EmptyState
            title="No transactions match these filters"
            action={(
              <button type="button" className="btn-secondary" onClick={onClearFilters}>
                Clear filters
              </button>
            )}
            className="transactions-empty-state"
          />
        ) : (
          <>
            <div className="transactions-desktop-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col" className="transactions-date-cell">Date</th>
                    <th scope="col">Description</th>
                    <th scope="col">Category</th>
                    <th scope="col">Account</th>
                    <th scope="col" className="transactions-amount-cell">Amount</th>
                    <th scope="col" className="transactions-actions-cell">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageTransactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td className="transactions-date-cell">
                        {formatTransactionDate(transaction.date)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="transactions-description-button"
                          onClick={() => openEditSheet(transaction)}
                        >
                          {transaction.description?.trim() || (
                            <span className="transactions-no-note">No note</span>
                          )}
                        </button>
                      </td>
                      <td>{transaction.category || '—'}</td>
                      <td>{accountMap[transaction.account_id] || 'Unassigned'}</td>
                      <td className={`transactions-amount-cell ${transaction.type === 'income' ? 'is-income' : ''}`}>
                        {formatMoney(transaction.amount, currency)}
                      </td>
                      <td className="transactions-actions-cell">
                        <button
                          type="button"
                          className="transactions-icon-button"
                          aria-label={`Edit ${transaction.description || 'transaction'}`}
                          onClick={() => openEditSheet(transaction)}
                        >
                          <Pencil aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="transactions-icon-button is-danger"
                          aria-label={`Delete ${transaction.description || 'transaction'}`}
                          onClick={() => setPendingDeleteId(transaction.id)}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="transactions-mobile-list">
              {pageTransactions.map((transaction) => (
                <button
                  type="button"
                  key={transaction.id}
                  className="transactions-mobile-row"
                  onClick={() => openEditSheet(transaction)}
                  aria-label={`Edit ${transaction.description || 'transaction'}`}
                >
                  <span className="transactions-mobile-first-line">
                    <span className={transaction.description?.trim() ? '' : 'transactions-no-note'}>
                      {transaction.description?.trim() || 'No note'}
                    </span>
                    <span className={`transactions-amount ${transaction.type === 'income' ? 'is-income' : ''}`}>
                      {formatMoney(transaction.amount, currency)}
                    </span>
                  </span>
                  <span className="transactions-mobile-second-line">
                    {[transaction.category || 'Uncategorized',
                      accountMap[transaction.account_id] || 'Unassigned',
                      formatTransactionDate(transaction.date)].join(' · ')}
                  </span>
                </button>
              ))}
            </div>

            {pageCount > 1 && (
              <nav className="transactions-pagination" aria-label="Transaction pages">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPagination({
                    filterKey,
                    page: Math.max(1, page - 1),
                  })}
                  disabled={page === 1}
                >
                  Previous
                </button>
                <span>Page {page} of {pageCount}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPagination({
                    filterKey,
                    page: Math.min(pageCount, page + 1),
                  })}
                  disabled={page === pageCount}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {editingTransaction && editForm && (
        <div
          className="transaction-edit-backdrop"
          role="presentation"
          onClick={() => !savingEdit && setEditingTransaction(null)}
        >
          <section
            className="transaction-edit-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-edit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="transaction-edit-heading">
              <h2 id="transaction-edit-title" className="panel-title">Edit transaction</h2>
              <button
                type="button"
                className="transactions-icon-button"
                aria-label="Close edit transaction"
                onClick={() => setEditingTransaction(null)}
                disabled={savingEdit}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            {editError && <p className="expense-form-error" role="alert">{editError}</p>}
            <form className="transaction-edit-form" onSubmit={handleEditSubmit} noValidate>
              <Field label="Amount" id="edit-transaction-amount" error={editErrors.amount}>
                <MoneyInput
                  currency={currency}
                  id="edit-transaction-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={editForm.amount}
                  onChange={handleEditChange}
                  autoFocus
                  required
                />
              </Field>
              <Field label="Category" id="edit-transaction-category" error={editErrors.category}>
                <div className="expense-form-select-wrap">
                  <Select
                    id="edit-transaction-category"
                    name="category"
                    value={editForm.category}
                    onChange={handleEditChange}
                    required
                  >
                    <option value="">Choose a category</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </Select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </Field>
              <Field label="Paid from" id="edit-transaction-account">
                <div className="expense-form-select-wrap">
                  <Select
                    id="edit-transaction-account"
                    name="account_id"
                    value={editForm.account_id}
                    onChange={handleEditChange}
                  >
                    <option value="">Unassigned</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </Select>
                  <ChevronDown aria-hidden="true" />
                </div>
              </Field>
              <Field
                label="Date"
                id="edit-transaction-date"
                hint={editForm.date === getTodayDateInputValue()
                  ? `Today, ${formatTransactionDate(editForm.date)}`
                  : formatTransactionDate(editForm.date)}
                error={editErrors.date}
              >
                <DateInput
                  id="edit-transaction-date"
                  name="date"
                  value={editForm.date}
                  max={getTodayDateInputValue()}
                  onChange={handleEditChange}
                  required
                />
              </Field>
              <Field label="Note (optional)" id="edit-transaction-note">
                <TextInput
                  id="edit-transaction-note"
                  name="description"
                  value={editForm.description}
                  onChange={handleEditChange}
                  placeholder="e.g. Shoprite"
                />
              </Field>
              <div className="transaction-edit-actions">
                <button
                  type="button"
                  className="btn-ghost-danger transaction-delete-from-edit"
                  onClick={() => setPendingDeleteId(editingTransaction.id)}
                  disabled={savingEdit}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEditingTransaction(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showPrintPreview && (
        <div
          className="transactions-print-backdrop"
          role="presentation"
          onClick={() => setShowPrintPreview(false)}
        >
          <section
            className="transactions-print-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transactions-print-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="transactions-print-heading">
              <div>
                <h2 id="transactions-print-title" className="panel-title">Print transactions</h2>
                <p className="panel-muted">{transactions.length} filtered transactions</p>
              </div>
              <button
                type="button"
                className="transactions-icon-button"
                aria-label="Close print preview"
                onClick={() => setShowPrintPreview(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="transactions-print-content" data-print-section>
              <h3>SpendWise transactions</h3>
              <p>{transactions.length} transactions · {formatMoney(filteredExpenseTotal, currency)} spent</p>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Account</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={`print-${transaction.id}`}>
                      <td>{formatTransactionDate(transaction.date)}</td>
                      <td>{transaction.description?.trim() || 'No note'}</td>
                      <td>{transaction.category || '—'}</td>
                      <td>{accountMap[transaction.account_id] || 'Unassigned'}</td>
                      <td>{formatMoney(transaction.amount, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="transaction-edit-actions no-print-chrome">
              <button type="button" className="btn-secondary" onClick={() => setShowPrintPreview(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                Print
              </button>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteId != null}
        title="Delete transaction?"
        message={`Are you sure you want to delete “${deleteTarget?.description?.trim() || 'No note'}”? You can undo this for a short time after deletion.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={handleDeleteConfirmed}
      />
    </>
  );
}

export default TransactionTable;
