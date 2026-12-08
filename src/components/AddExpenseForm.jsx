import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CATEGORY_OPTIONS } from '../constants';
import { getTodayDateInputValue } from '../utils/dateUtils';
import { DateInput, Field, MoneyInput, Select, TextInput } from './ui';

function createInitialFormState(accounts, lastUsedAccountId) {
    const accountId = accounts.some((account) => account.id === lastUsedAccountId)
        ? lastUsedAccountId
        : accounts[0]?.id || '';

    return {
    date: getTodayDateInputValue(),
    category: '',
    description: '',
    amount: '',
    account_id: accountId,
};
}

function AddExpenseForm({
    currency = 'SZL',
    onAddTransaction,
    onCancel,
    accounts = [],
    onManageAccounts,
    lastUsedAccountId,
}) {
    const [formData, setFormData] = useState(() =>
        createInitialFormState(accounts, lastUsedAccountId)
    );
    const [errors, setErrors] = useState({});
    const [submitError, setSubmitError] = useState('');
    const [saving, setSaving] = useState(false);
    const today = getTodayDateInputValue();
    const selectedAccountId = accounts.some((account) => account.id === formData.account_id)
        ? formData.account_id
        : accounts.some((account) => account.id === lastUsedAccountId)
          ? lastUsedAccountId
          : accounts[0]?.id || '';
    const dateLabel = formData.date
        ? new Intl.DateTimeFormat('en-GB', {
            day: 'numeric',
            month: 'short',
        }).format(new Date(`${formData.date}T12:00:00`))
        : '';
    const dateHint = formData.date === today
        ? `Today, ${dateLabel}`
        : dateLabel;

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !saving) onCancel();
        };

        document.addEventListener('keydown', handleKeyDown);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [onCancel, saving]);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((previous) => ({ ...previous, [name]: value }));
        setErrors((previous) => ({ ...previous, [name]: '' }));
        setSubmitError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const nextErrors = {};
        const amount = Number(formData.amount);

        if (!formData.amount || !Number.isFinite(amount) || amount <= 0) {
            nextErrors.amount = 'Enter an amount greater than zero.';
        }
        if (!formData.category) {
            nextErrors.category = 'Choose a category.';
        }
        if (!selectedAccountId) {
            nextErrors.account_id = 'Choose the account used for this expense.';
        }
        if (!formData.date) {
            nextErrors.date = 'Choose a date.';
        }
        if (formData.date > today) {
            nextErrors.date = 'Expense date cannot be in the future.';
        }
        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }

        setSaving(true);
        setErrors({});
        setSubmitError('');
        try {
            await onAddTransaction({
                date: formData.date,
                category: formData.category,
                description: formData.description.trim(),
                amount,
                account_id: selectedAccountId,
            });

        } catch (err) {
            console.error('Failed adding transaction:', err);
            setSubmitError('Could not save the expense. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <div
            className="expense-form-backdrop"
            role="presentation"
            onClick={() => !saving && onCancel()}
        >
            <section
                className="expense-form-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="expense-form-title"
                onClick={(event) => event.stopPropagation()}
            >
                <h2 id="expense-form-title" className="panel-title">Add expense</h2>

                {submitError && (
                    <p className="expense-form-error" role="alert">{submitError}</p>
                )}

                {accounts.length === 0 && (
                    <div className="expense-form-account-notice">
                        <p>Add an account before recording an expense.</p>
                        <button type="button" onClick={onManageAccounts} className="overview-text-link">
                            Go to Accounts
                        </button>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="expense-form-fields" noValidate>
                    <Field label="Amount" id="expense-amount" error={errors.amount}>
                        <MoneyInput
                            currency={currency}
                            id="expense-amount"
                            name="amount"
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="0.00"
                            value={formData.amount}
                            onChange={handleChange}
                            autoFocus
                            required
                        />
                    </Field>

                    <Field label="Category" id="expense-category" error={errors.category}>
                        <div className="expense-form-select-wrap">
                            <Select
                                id="expense-category"
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Choose a category</option>
                                {CATEGORY_OPTIONS.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </Select>
                            <ChevronDown aria-hidden="true" />
                        </div>
                    </Field>

                    <Field label="Paid from" id="expense-account" error={errors.account_id}>
                        <div className="expense-form-select-wrap">
                            <Select
                                id="expense-account"
                                name="account_id"
                                value={selectedAccountId}
                                onChange={handleChange}
                                required
                                disabled={accounts.length === 0}
                            >
                                <option value="">Choose an account</option>
                                {accounts.map((account) => (
                                    <option key={account.id} value={account.id}>{account.name}</option>
                                ))}
                            </Select>
                            <ChevronDown aria-hidden="true" />
                        </div>
                    </Field>

                    <Field label="Date" id="expense-date" hint={dateHint} error={errors.date}>
                        <DateInput
                            id="expense-date"
                            name="date"
                            value={formData.date}
                            onChange={handleChange}
                            max={today}
                            required
                        />
                    </Field>

                    <Field label="Note (optional)" id="expense-note">
                        <TextInput
                            id="expense-note"
                            name="description"
                            type="text"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="e.g. Shoprite"
                        />
                    </Field>

                    <div className="expense-form-actions">
                        <button type="button" onClick={onCancel} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={saving || accounts.length === 0} className="btn-primary">
                            {saving ? 'Saving…' : 'Save expense'}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );

}
export default AddExpenseForm;
