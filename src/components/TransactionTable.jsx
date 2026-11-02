// This component never touches Dashboard state directly. It receives the array, loops over it to display rows
// one interactive Delete part

import { useEffect, useState } from 'react';
import { Trash2, Printer, X } from 'lucide-react';
import { formatCurrency } from './formatCurrency';

const CATEGORY_STYLES = {
    Groceries: 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/30',
    Transport: 'bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30',
    Entertainment: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30',
    Dining: 'bg-fuchsia-500/15 text-fuchsia-300 ring-1 ring-fuchsia-400/30',
    Utilities: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30',
    Rent: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30',
    Shopping: 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-400/30',
    Banking: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30',
    Healthcare: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30',
    Other: 'bg-slate-500/15 text-slate-300 ring-1 ring-slate-400/30',
};

function TransactionTable({
    transactions,
    onDeleteTransaction,
    currency = 'ZAR',
    emptyMessage,
    accounts = [],
}){
    const [showPreview, setShowPreview] = useState(false);
    const accountMap = Object.fromEntries(
        accounts.map((account) => [account.id, account.name])
    );

    useEffect(() => {
        if (!showPreview) return undefined;

        const onKeyDown = (event) => {
            if (event.key === 'Escape') setShowPreview(false);
        };

        document.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };
    }, [showPreview]);

    const handleConfirmPrint = () => {
        // Keep preview open so print CSS can target the preview content.
        window.print();
    };

    // Checks an empty array, the function stops and returns a simple message
    // prevent showing empty data
    if(!transactions || transactions.length === 0){

        // Returns is a function( returns the description of what should appear on the screen)
        // called by React (it is what is render)
        return(
            <section aria-label="Transactions" className='dashboard-panel p-8 text-center'>
                <h2 className='panel-title mb-2'>Transactions</h2>
                <p className='panel-muted'>{emptyMessage ?? 'No transactions yet. Add one to get started.'}</p>
            </section>
        );
    }

    return(
      <>
        <section
          aria-label="Transactions"
          className='dashboard-panel overflow-hidden p-0'
        >
             <div className='flex flex-wrap items-center justify-between gap-3 border-b border-slate-600/50 px-6 py-4'>
                <div>
                  <h2 className='panel-title tracking-tight'>Transaction History</h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className='text-xs font-medium text-white'>{transactions.length} total</span>
                  <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    className="btn-secondary gap-2 px-3.5 py-2 text-xs"
                    aria-label="Preview and print transaction history"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>
             </div>
             {/* Overflow-x-auto=> creates a scrollbar on the horizontal axis when needed e.g when content is wider */}
             <div className="overflow-x-auto">
                 <table className='w-full text-left text-sm'>
                <thead>
                    <tr className='bg-slate-700/40 text-xs uppercase tracking-wider text-white'>
                        <th scope="col" className='px-6 py-3.5 font-medium'>Date</th>
                        <th scope="col" className='px-6 py-3.5 font-medium'>Category</th>
                        <th scope="col" className='px-6 py-3.5 font-medium'>Account</th>
                        <th scope="col" className='px-6 py-3.5 font-medium'>Description</th>
                        <th scope="col" className='px-6 py-3.5 font-medium'>Amount</th>
                        <th scope="col" className='px-6 py-3.5 font-medium text-right'>Actions</th>
                    </tr>
                </thead>

                <tbody className='divide-y divide-slate-700/60'>
                    {/*It is a looping system, means for every object in the array produce one piece*/}
                   {transactions.map((transaction) =>(
                    <tr
                      key={transaction.id}
                      className="group bg-slate-800 transition-colors duration-200 hover:bg-slate-700/70"
                    >
                        <td className="px-6 py-3.5 text-slate-400 transition-colors duration-200 group-hover:text-slate-300">
                            {transaction.date}
                        </td>
                        <td className="px-6 py-3.5">
                             <span
                        className={`inline-flex rounded-md px-2.5 py-1 text-xs font-medium transition-transform duration-200 group-hover:scale-[1.02] ${CATEGORY_STYLES[transaction.category]|| CATEGORY_STYLES.Other}`}
                        >{transaction.category}</span></td>

                          <td className="px-6 py-3.5 text-slate-300">
                            {accountMap[transaction.account_id] || 'Unassigned'}
                          </td>
                          <td className="px-6 py-3.5 text-slate-200 transition-colors duration-200 group-hover:text-white">{transaction.description}</td>
                        <td className="px-6 py-3.5 font-semibold tabular-nums text-rose-400 transition-colors duration-200 group-hover:text-rose-300">
                            {formatCurrency(transaction.amount, currency)}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                            <button type="button"
                            onClick={() => onDeleteTransaction(transaction.id)}
                            aria-label={`Delete ${transaction.description || 'transaction'}`}
                            className='rounded-lg p-2 text-white opacity-70 transition-all duration-200 hover:bg-rose-500/15 hover:text-rose-400 hover:opacity-100 group-hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50'>
                                <Trash2 className="h-4 w-4"/>
                            </button>
                        </td>
                    </tr>
                   ))}
                </tbody>
             </table>

             </div>
        </section>

        {showPreview && (
          <div
            className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm no-print-chrome"
            role="dialog"
            aria-modal="true"
            aria-labelledby="print-preview-title"
          >
            <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-600/50 bg-slate-900 shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-slate-700/60 px-5 py-4 no-print-chrome">
                <div>
                  <h2 id="print-preview-title" className="text-base font-semibold text-white">
                    Print preview
                  </h2>
                  <p className="mt-0.5 text-xs text-white/60">
                    Review the page below, then confirm print.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="rounded-lg p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Close print preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto bg-slate-950/40 p-4">
                <div
                  data-print-section
                  className="rounded-xl border border-slate-600/40 bg-white p-5 text-slate-900 shadow-sm"
                >
                  <div className="mb-4 border-b border-slate-200 pb-3">
                    <h3 className="text-lg font-semibold text-slate-900">Transaction History</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Preview · {new Date().toLocaleDateString()} · {transactions.length} transactions · {currency}
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                          <th className="px-3 py-2.5 font-medium">Date</th>
                          <th className="px-3 py-2.5 font-medium">Category</th>
                          <th className="px-3 py-2.5 font-medium">Account</th>
                          <th className="px-3 py-2.5 font-medium">Description</th>
                          <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.map((transaction) => (
                          <tr key={`preview-${transaction.id}`}>
                            <td className="px-3 py-2.5 text-slate-600">{transaction.date}</td>
                            <td className="px-3 py-2.5 text-slate-700">{transaction.category}</td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {accountMap[transaction.account_id] || 'Unassigned'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-800">{transaction.description}</td>
                            <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                              {formatCurrency(transaction.amount, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-700/60 px-5 py-4 no-print-chrome">
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="btn-secondary px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPrint}
                  className="btn-primary gap-2 px-4 py-2"
                >
                  <Printer className="h-4 w-4" />
                  Confirm print
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
}

export default TransactionTable;
