import { useState } from 'react';
import { Tag, FileText, Landmark } from 'lucide-react'
import { CATEGORY_OPTIONS } from '../constants';
import { getTodayDateInputValue } from '../utils/dateUtils';

const OTHER_CATEGORY = 'Other';
const INITIAL_FORM_STATE = {
    date: '',
    category: CATEGORY_OPTIONS[0],
    description: '',
    amount: '',
    account_id: '',
};

const inputClasses = 'input-field input-field-icon';

function AddExpenseForm({
    onAddTransaction,
    onCancel,
    currency = 'ZAR',
    accounts = [],
    onManageAccounts,
}) {
    const [formData, setFormData] = useState(INITIAL_FORM_STATE);
    const [error, setError] = useState('');
    const today = getTodayDateInputValue();
    const isOtherCategory = formData.category === OTHER_CATEGORY;

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => {
            const next = { ...prev, [name]: value };
            if (name === 'category' && value !== OTHER_CATEGORY) {
                next.description = '';
            }
            return next;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.date || !formData.amount) {
            setError('Please fill in date and amount.');
            return;
        }

        if (!formData.account_id) {
            setError('Select the account used for this expense.');
            return;
        }

        if (isOtherCategory && !formData.description.trim()) {
            setError('Please add a description for the Other category.');
            return;
        }

        if (formData.date > today) {
            setError('Expense date cannot be in the future.');
            return;
        }

        const parsedAmount = parseFloat(formData.amount);
        if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
            setError('Amount must be a positive number.');
            return;
        }

        try {
            await onAddTransaction({
                date: formData.date,
                category: formData.category,
                description: isOtherCategory ? formData.description.trim() : formData.category,
                amount: parsedAmount,
                account_id: formData.account_id,
            });

            setFormData(INITIAL_FORM_STATE);
            setError('');
        } catch (err) {
            console.error('Failed adding transaction:', err);
            setError('Failed to add transaction. Please try again.');
        }
    }

    return (
        <>
            <div className='dashboard-panel w-full h-auto'>
                <h2 className='panel-title mb-5'>Add Expense</h2>

                {error && <p role='alert' className='mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600'>
                    {error}</p>}

                <form onSubmit={handleSubmit} className='space-y-4'>
                    {accounts.length === 0 && (
                        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-white">
                            <p>Add a manual account before recording an expense. No card number or bank login is needed.</p>
                            <button
                                type="button"
                                onClick={onManageAccounts}
                                className="mt-3 font-semibold text-amber-200 hover:text-white hover:underline"
                            >
                                Go to Accounts
                            </button>
                        </div>
                    )}

                    <div>
                        <label htmlFor="expense_account" className="form-label">
                            Paid from
                        </label>
                        <div className="relative">
                            <Landmark className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select
                                id="expense_account"
                                name="account_id"
                                value={formData.account_id}
                                onChange={handleChange}
                                className={`${inputClasses} appearance-none`}
                                required
                                disabled={accounts.length === 0}
                            >
                                <option value="">Select account</option>
                                {accounts.map((account) => (
                                    <option key={account.id} value={account.id}>
                                        {account.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="date" className='form-label'>
                            Date
                        </label>
                        <div>
                            <input
                                id="date"
                                name="date"
                                type="date"
                                value={formData.date}
                                onChange={handleChange}
                                max={today}
                                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none text-sm"
                            />
                        </div>
                    </div>


                    <div>
                        <label htmlFor="category" className='form-label'>
                            Category</label>
                        <div className='relative'>
                            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select id="category"
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                className={`${inputClasses} appearance-none`}>

                                {CATEGORY_OPTIONS.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                        </div>
                    </div>


                    {isOtherCategory && (
                        <div>
                            <label htmlFor="description" className='form-label'>
                                Description</label>
                            <div className='relative'>
                                <FileText className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input id="description"
                                    name="description"
                                    type="text"
                                    value={formData.description}
                                    onChange={handleChange}
                                    placeholder="e.g. Custom expense details"
                                    className={inputClasses} />
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor="amount" className='form-label' >
                            Amount ({currency})</label>
                        <div className='relative'>
                            <input id="amount"
                                name="amount"
                                type="number"
                                step="0.10"
                                min="0"
                                placeholder="0.00"
                                value={formData.amount}
                                onChange={handleChange}
                                className="input-field" />
                        </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <button
                            type="submit"
                            disabled={accounts.length === 0}
                            className="btn-primary w-full"
                        >
                            Add Transaction
                        </button>
                        <button
                            type="button"
                            onClick={onCancel}
                            className="btn-secondary w-full"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </>
    );

}
export default AddExpenseForm;
