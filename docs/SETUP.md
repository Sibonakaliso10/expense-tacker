# Setup Guide — SpendWise

Complete steps to run SpendWise locally and configure Supabase, authentication, and storage.

---

## Table of contents

1. [Local development](#1-local-development)
2. [Supabase project](#2-supabase-project)
3. [Database schema](#3-database-schema)
4. [Storage (avatars)](#4-storage-avatars)
5. [Environment variables](#5-environment-variables)
6. [Supabase auth URLs](#6-supabase-auth-urls)
7. [Email authentication](#7-email-authentication)
8. [Test locally](#8-test-locally)
9. [Production preview](#9-production-preview)
10. [Deploy to Vercel](#10-deploy-to-vercel)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Local development

### Install Node.js

Install Node.js 20 or later from [nodejs.org](https://nodejs.org/).

```bash
node -v
npm -v
```

### Install dependencies

```bash
cd expense-tacker
npm install
```

### Environment file

Copy the example file:

```bash
copy .env.example .env.local
```

You will fill in Supabase values in [section 5](#5-environment-variables). The app will not start without them.

### Start the dev server

```bash
npm run dev
```

Local URL:

```text
http://localhost:5173
```

---

## 2. Supabase project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New project**.
3. Choose a name (for example `spendwise`), database password, and region.
4. Wait until the project is ready.

### Get API credentials

1. Open **Project Settings → API**.
2. Copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** key → `VITE_SUPABASE_ANON_KEY`

---

## 3. Database schema

SpendWise stores data in PostgreSQL with Row Level Security (RLS). Each user can only read and write their own rows.

### Run SQL in this order

1. Open **SQL Editor → New query**.
2. Paste and run each file:

| Order | File | Purpose |
|---|---|---|
| 1 | `supabase/schema.sql` | `profiles`, `user_preferences`, `transactions`, `budgets`, `budget_goals` |
| 2 | `supabase/income-tables.sql` | `income_streams`, `income_entries` |
| 3 | `supabase/accounts.sql` | `accounts` plus `account_id` on transactions and income entries |
| 4 | `supabase/income-tables-fix.sql` | Only if the Income tab reports a permission error |

### Tables

| Table | Purpose |
|---|---|
| `profiles` | Display name and avatar URL |
| `user_preferences` | Currency, monthly budget, budget reset day |
| `transactions` | Expenses |
| `accounts` | Manual cash / bank / mobile-wallet accounts |
| `income_streams` | Named income sources |
| `income_entries` | Logged income payments |
| `budgets` | Category limits per month |
| `budget_goals` | Savings goals and contributions |

### Verify

In **Table Editor** you should see those tables. Confirm **RLS** is enabled on each.

---

## 4. Storage (avatars)

Profile photos use a public Storage bucket named `avatars`.

1. Open **Storage → New bucket**.
2. Name: `avatars`
3. Make it **public** so avatar URLs can load in the app.
4. Add policies so authenticated users can upload and update objects under their own user id, for example path `userId/filename`.

---

## 5. Environment variables

Edit `.env.local` in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

Rules:

- Names must start with `VITE_` so Vite exposes them to the browser.
- Do not commit `.env.local`.
- Restart the dev server after changes:

```bash
# Stop with Ctrl+C, then:
npm run dev
```

---

## 6. Supabase auth URLs

Go to **Authentication → URL Configuration**.

### Local development

| Setting | Value |
|---|---|
| **Site URL** | `http://localhost:5173` |
| **Redirect URLs** | `http://localhost:5173/reset-password` |

Click **Save**.

SpendWise uses email and password only (no Google or GitHub login).

---

## 7. Email authentication

Email/password is enabled in Supabase by default.

### Sign-up

1. Open `http://localhost:5173`.
2. Switch to **Sign up**.
3. Enter email and password, accept Terms and Privacy Policy.

Password rules: at least 8 characters, including a letter, a number, and a special character.

### Email confirmation

If **Confirm email** is enabled under **Authentication → Providers → Email**, users must click the confirmation link before signing in. For local testing you can turn confirmation off, or confirm the user in **Authentication → Users**.

### Password reset

1. On the login page, click **Forgot password?**
2. Enter email. Supabase sends a link to `/reset-password`.
3. Set a new password on that page.

`http://localhost:5173/reset-password` must be in Redirect URLs.

---

## 8. Test locally

Checklist:

- [ ] `npm run dev` starts without a missing-env error
- [ ] App opens at `http://localhost:5173`
- [ ] Sign-up and sign-in work
- [ ] Password reset email arrives (check spam)
- [ ] You can create an account, add an expense, and log income
- [ ] Data is still there after refresh
- [ ] **Help** opens from the sidebar under Settings

Run tests:

```bash
npm test
```

Use **Chrome** or **Edge**. Embedded IDE browsers can mishandle auth redirects.

---

## 9. Production preview

```bash
npm run build
npm run preview
```

Open **http://localhost:4173** and confirm the app still talks to Supabase.

---

## 10. Deploy to Vercel

### Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/expense-tracker.git
git push -u origin main
```

### Import on Vercel

1. Open [vercel.com](https://vercel.com) and sign in.
2. **Add New → Project** and import the repo.
3. Framework: **Vite**.
4. Environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy.

### Update Supabase for production

In **Authentication → URL Configuration**, add (keep localhost URLs too):

| Setting | Value |
|---|---|
| Site URL | `https://your-app.vercel.app` |
| Redirect URLs | `https://your-app.vercel.app/reset-password` |

`vercel.json` already rewrites unknown paths to `index.html` so client routes work.

---

## 11. Troubleshooting

### Missing env error on start

The client throws if `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is empty. Confirm the file is named `.env.local` in the project root, then restart Vite.

### Cannot add an expense

Create at least one row on **Accounts**. The form requires **Paid from**.

### Income tab: permission denied

Run `supabase/income-tables-fix.sql` in the SQL Editor, then refresh.

### Account insert fails

Run `supabase/accounts.sql` after `schema.sql` and `income-tables.sql`.

### Password reset lands on login

Add `http://localhost:5173/reset-password` (and the Vercel URL in production) to Redirect URLs.

### Avatars do not upload

Create the `avatars` bucket and allow authenticated uploads.

### Data not saving

Confirm all SQL files ran, RLS is on, and you are signed in (**Authentication → Users**).

---

## Quick reference

| What | Local URL |
|---|---|
| App | `http://localhost:5173` |
| Password reset (Supabase redirect) | `http://localhost:5173/reset-password` |
| Privacy | `http://localhost:5173/privacy` |
| Terms | `http://localhost:5173/terms` |

---

## Related docs

- [README.md](../README.md) — project overview
- [USER-GUIDE.md](./USER-GUIDE.md) — how to use the app (also in-app via **Help**)

---

**Author:** Sibonakaliso  
**Project:** SpendWise
