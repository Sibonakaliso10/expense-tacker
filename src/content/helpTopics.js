export const HELP_TOPICS = [
  {
    id: 'getting-started',
    title: 'Getting started',
    summary: 'Sign in, add an account, then log your first expense.',
    items: [
      'Create an account on the sign-in page with email and password, and accept the Terms and Privacy Policy.',
      'After login you land on Overview — your home view for this budget period.',
      'Open Accounts first and add at least one cash, bank, or mobile-wallet account. SpendWise never asks for card numbers or bank passwords.',
      'Set a monthly budget on Overview, then use Add Expense to record spending.',
      'On a phone, tap the menu icon to open the sidebar.',
    ],
  },
  {
    id: 'overview',
    title: 'Overview',
    summary: 'See this period’s totals, remaining budget, and charts.',
    items: [
      'Overview cards show expenses, income, remaining budget, and account balance for the current budget period.',
      'The budget period follows the reset day you choose in Settings (for example the 25th through the day before the next 25th).',
      'Enter a monthly spending limit on Overview and click Set Budget.',
      'Charts on Overview use only transactions inside the current period.',
      'A warning appears on the budget card when you have spent more than the limit.',
    ],
  },
  {
    id: 'accounts',
    title: 'Accounts',
    summary: 'Track cash, bank, and mobile-wallet balances by hand.',
    items: [
      'Add an account with a name, type, and opening balance. No card number, CVV, PIN, or online-banking login is stored.',
      'Each card shows income received, expenses paid, and the running balance.',
      'Balance = opening balance + all-time income − all-time expenses for that account.',
      'You must select an account when logging an expense or income payment.',
      'Deleting an account leaves past records in history, but they become unassigned.',
    ],
  },
  {
    id: 'expenses',
    title: 'Expenses',
    summary: 'Add, search, export, print, and delete spending.',
    items: [
      'Use Add Expense (or + Add New Expense in the header) to record a payment from an account.',
      'Choose date, category, account, and amount. Dates cannot be in the future.',
      'If the category is Other, add a short description.',
      'On Transactions, search by description or category, export a CSV, or print a preview.',
      'Delete is permanent after you confirm. There is no undo.',
    ],
  },
  {
    id: 'income',
    title: 'Income',
    summary: 'Set up income streams and log payments when they arrive.',
    items: [
      'Create a stream (for example Salary or Freelance) with an expected amount.',
      'When money arrives, log a payment: choose the stream, the account it landed in, the amount, and the date.',
      'Income is stored separately from expenses and feeds Overview, Analytics, and account balances.',
      'If you have no accounts yet, use the prompt to open Accounts, then return to Income.',
    ],
  },
  {
    id: 'budgets',
    title: 'Budgets & goals',
    summary: 'Set category limits and savings targets.',
    items: [
      'On Budgets, set a monthly amount per category such as Groceries or Transport.',
      'Optional rollover carries unused budget from last month into this month.',
      'Progress bars compare this period’s spending with each category limit.',
      'Create a savings goal with a name, target amount, and optional target date.',
      'After you set money aside in real life, add a contribution here to track progress. SpendWise does not move money between banks.',
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics',
    summary: 'Spot trends, month-over-month changes, and insights.',
    items: [
      'Open Analytics for spending trends, this-month vs last-month category comparison, and insight cards.',
      'Trend range (30 days, 3 months, 6 months, or all time) affects the trend chart only.',
      'Insights and the month comparison always use calendar months.',
      'Insights appear once you have enough transactions to compare.',
    ],
  },
  {
    id: 'settings',
    title: 'Settings & profile',
    summary: 'Currency, budget reset day, password, and display name.',
    items: [
      'Settings → Preferences: choose currency (USD, EUR, GBP, ZAR, SZL, CAD, AUD).',
      'Budget reset day (1–28) is when your budget period starts. Overview metrics and charts use that window.',
      'Change your password in Settings. It must be at least 8 characters with a letter, a number, and a special character.',
      'Update your display name and photo from the profile card in the sidebar.',
      'Use Forgot password on the sign-in page if you cannot log in.',
    ],
  },
];

export const HELP_FAQ = [
  {
    question: 'Where is Help?',
    answer: 'Open Help in the sidebar, directly under Settings.',
  },
  {
    question: 'Why can I not add an expense yet?',
    answer:
      'Add at least one account on the Accounts page first, then choose that account as Paid from when you add the expense.',
  },
  {
    question: 'Does SpendWise connect to my bank?',
    answer:
      'No. You add accounts by name and opening balance only. Never enter a card number, CVV, PIN, or online-banking password.',
  },
  {
    question: 'Why do Overview totals look different from all transactions?',
    answer:
      'Overview and its charts use the current budget period (from your reset day). The Transactions list shows your full history unless you search.',
  },
  {
    question: 'How do I export or print expenses?',
    answer:
      'Open Transactions. Use Export CSV in the header, or Print on the table for a printable preview.',
  },
  {
    question: 'What if I am offline?',
    answer:
      'A banner appears at the top. You can still browse loaded data, but new saves need an internet connection. The banner confirms when you are back online.',
  },
];
