# SpendWise

A personal finance tracker for recording spending, income, accounts, category budgets, and savings goals. SpendWise is built with React and Supabase.

**Created by [Sibonakaliso](https://github.com/Sibonakaliso10)**

---

## Live demo

> Add your Vercel URL after deployment, for example:  
> `https://spendwise.vercel.app`

---

## Features

### Money tracking
- **Overview** — current-period totals, remaining budget, combined balance, and recent transactions
- **Add Expense** — date, category, account, and amount (no future dates)
- **Transactions** — search, export CSV, print, and delete with a short Undo window
- **Income** — streams, logged payments, stacked history rows, and Undo after deletion
- **Accounts** — cash, bank, or mobile wallet with opening balance only (no card numbers)

### Planning
- **Budgets** — one overall limit, category limits carried into each new period, optional rollover, and budget history
- **Savings goals** — targets and account-backed contributions that reduce the selected account balance
- **Analytics** — ranked category spending, daily spending trend, month comparison, and sentence-style category changes

### Account
- Email and password sign-up / sign-in
- Google sign-in (requires Google OAuth configuration in Supabase; see [setup guide](./docs/SETUP.md))
- Forgot password and reset-password flow
- Currency and budget reset day
- Profile name and photo in Settings
- In-app **Help** pane under Settings
- Retry states for failed data loads and loading skeletons
- Responsive light theme with keyboard focus indicators

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7 |
| Styling | Tailwind CSS v4 |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Supabase (PostgreSQL, Auth, Storage, RLS) |
| Testing | Vitest |
| Deployment | Vercel |

---

## Prerequisites

- [Node.js](https://nodejs.org/) 20 or later
- npm (included with Node.js)
- A [Supabase](https://supabase.com) account (free tier works)

---

## Quick start

```bash
# 1. Open the project folder
cd expense-tacker

# 2. Install dependencies
npm install

# 3. Configure environment variables
copy .env.example .env.local
# Edit .env.local with your Supabase URL and anon key

# 4. Set up the database (see docs/SETUP.md)
# Run the SQL scripts in the order listed there

# 5. Start the development server
npm run dev
```

Open **http://localhost:5173** in your browser.

For detailed setup (Supabase, auth URLs, storage), see **[docs/SETUP.md](./docs/SETUP.md)**.

## Documentation

| Guide | Description |
|---|---|
| [docs/USER-GUIDE.md](./docs/USER-GUIDE.md) | How to use SpendWise day to day |
| [docs/SETUP.md](./docs/SETUP.md) | Local development and Supabase configuration |

In the app, open **Help** in the sidebar (directly under **Settings**).

---

## Environment variables

Create a `.env.local` file in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anonymous (public) API key |

Get both values from **Supabase → Project Settings → API**.

> Never commit `.env.local` to version control. Only `.env.example` is tracked.

---

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server at `http://localhost:5173` |
| `npm run build` | Create production build in `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests once |
| `npm run test:watch` | Run tests in watch mode |

---

## Project structure

```
expense-tacker/
├── docs/
│   ├── SETUP.md              # Local + Supabase setup
│   └── USER-GUIDE.md         # End-user guide
├── public/
├── src/
│   ├── auth/                 # Session provider and route guards
│   ├── components/           # Pages, shared UI, loading/retry states, charts, help
│   ├── content/              # In-app help topics
│   ├── lib/                  # Shared money formatting
│   ├── utils/                # Dates, passwords, budget period
│   ├── App.jsx               # Routes
│   └── supabaseClient.js     # Supabase client
├── supabase/
│   ├── schema.sql            # Core tables + RLS
│   ├── income-tables.sql     # Income streams and entries
│   ├── income-tables-fix.sql # Permission repair for income tables
│   ├── accounts.sql          # Manual accounts
│   └── goal-contributions.sql # Account-backed savings transfers
├── .env.example
├── vercel.json
└── package.json
```

---

## Routes

| Path | Description | Auth |
|---|---|---|
| `/` or `/login` | Sign in / sign up / forgot password | Public |
| `/reset-password` | Set a new password from email link | Recovery |
| `/privacy` | Privacy Policy | Public |
| `/terms` | Terms of Service | Public |
| `/dashboard` and `/dashboard/:section` | Main app views (overview, transactions, income, accounts, budgets, analytics, settings, help) | Protected |

---

## Deployment (Vercel)

1. Push the project to GitHub.
2. Import the repo on [vercel.com](https://vercel.com).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Deploy.
5. In **Supabase → Authentication → URL Configuration**, add:
   - Site URL: `https://your-app.vercel.app`
   - Redirect URLs: `https://your-app.vercel.app/**`
6. To enable Google sign-in, configure the Google OAuth provider in Supabase as described in [docs/SETUP.md](./docs/SETUP.md).

`vercel.json` is already configured for SPA routing.

---

## Testing

```bash
npm test
```

---

## Troubleshooting

| Issue | Solution |
|---|---|
| App crashes on start | Confirm `.env.local` exists and variables start with `VITE_` |
| Env vars not applying | Restart `npm run dev` after editing `.env.local` |
| Cannot add an expense | Create an account on the **Accounts** page first |
| Income tab fails to load | Run `supabase/income-tables.sql`, then `income-tables-fix.sql` if needed |
| Goal contributions fail | Run `supabase/goal-contributions.sql` after the schema, income, and account scripts; check Data API exposure and RLS as described in `docs/SETUP.md` |
| Data not saving | Confirm `schema.sql` ran and RLS policies are enabled |
| Password reset link fails | Add `/reset-password` to Supabase redirect URLs |

See **[docs/SETUP.md](./docs/SETUP.md)** for step-by-step configuration.

---

## License

MIT © Sibonakaliso
