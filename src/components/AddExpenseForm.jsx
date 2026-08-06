//{useState} is a hook which tracks what the user types
import { useState } from 'react';
import { CalendarDays, Tag, FileText } from 'lucide-react'
import { CATEGORY_OPTIONS } from '../constants';

// An object for all controlled fields keeps the component simple to extend
//its a blank form, how every field looks like before the user types anything
const INITIAL_FORM_STATE = {date:'',category: CATEGORY_OPTIONS[0],description: '',amount: '',};

const inputClasses = 'input-field input-field-icon';

// destructuring the callback function from dashboard that actually adds the new expense in the market list
function AddExpenseForm({onAddTransaction, onCancel, currency = 'ZAR'}){
    const [formData, setFormData] = useState(INITIAL_FORM_STATE);
    // It holds a validation error message, empty string means "no error"
    const [error, setError] = useState('');


    // Generic  change event handler works for every input via the 'name' attribute

    const handleChange = (event) =>{
        const {name,value} = event.target;
        setFormData((prev)=>({ 
            ...prev,[name]: value
        }))
    };

// called when the form is submitted
const handleSubmit = async (e)=>{
    // clicking the add transaction button stops the browser from reloading the page
    e.preventDefault();
// validation to check if the fields are empty, setting the error message and stopping the function from submitting
// return an error immediately
    if(!formData.date || !formData.description || !formData.amount){
        setError('please fill in date,description, and amount');
        return;
    }

// the amount is always a string, .parseFloat() converts it into a number
    const parsedAmount = parseFloat(formData.amount);
    //isNaN() catches non-numeric junk and negative amount
    if(Number.isNaN(parsedAmount) || parsedAmount <=0){
        setError('Amount must be a positive number.');
        return;
    }
try {
     await onAddTransaction({date:formData.date,
        category: formData.category, 
        description: formData.description, 
        amount: parsedAmount
    });

     // reset the form to be blank and clears any error messages
        //so the user sees an empty form entry ready for the next entry
        setFormData(INITIAL_FORM_STATE);
        setError('');

}catch(err){
    console.error('Failed adding transaction:', err);
    setError('Failed to add transaction. Please try again.');
}
}
   
         return(
            <>
            <div className='dashboard-panel w-full h-auto'>
                <h2 className='panel-title mb-5'>Add Expense</h2>

                {error && <p role='alert' className='mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600'>
                    {error}</p>}

                <form onSubmit = {handleSubmit} className='space-y-4'>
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
                                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none text-sm"
                            />
                        </div>
                    </div>
                

                      <div>
                        <label htmlFor="category" className='form-label'>
                           Category</label>
                        <div className='relative'>
                        <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/>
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
                                placeholder="e.g. Weekly groceries"
                                className={inputClasses}/>
                            </div>
                        </div>
                           
                           <div>
                            <label htmlFor="amount" className='form-label' >
                                Amount</label>
                                <div className='relative'>
                                       <input id="amount"
                                            name="amount" 
                                            type="number"
                                            step="0.10"
                                            min="0"
                                            placeholder="0.00"
                                            value={formData.amount}
                                            onChange={handleChange}
                                            className="input-field"/>
                            </div>
                         </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="submit"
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