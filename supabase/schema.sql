-- Core SpendWise tables. Run this first in the Supabase SQL Editor,
-- then supabase/income-tables.sql, then supabase/accounts.sql.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'ZAR',
  monthly_budget numeric,
  budget_reset_day integer not null default 1
    check (budget_reset_day between 1 and 28)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  category text not null,
  description text not null default '',
  amount numeric not null check (amount > 0),
  account_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  amount numeric not null check (amount > 0),
  month date not null,
  rollover_enabled boolean not null default false,
  unique (user_id, category, month)
);

create table if not exists public.budget_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  target_amount numeric not null check (target_amount > 0),
  target_date date,
  current_amount numeric not null default 0 check (current_amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_id_date_idx
  on public.transactions (user_id, date desc);
create index if not exists budgets_user_id_month_idx
  on public.budgets (user_id, month desc);
create index if not exists budget_goals_user_id_idx
  on public.budget_goals (user_id);

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_goals enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.budget_goals to authenticated;

drop policy if exists "Users select own profile" on public.profiles;
drop policy if exists "Users insert own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;

create policy "Users select own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);
create policy "Users insert own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users select own preferences" on public.user_preferences;
drop policy if exists "Users insert own preferences" on public.user_preferences;
drop policy if exists "Users update own preferences" on public.user_preferences;

create policy "Users select own preferences"
  on public.user_preferences for select to authenticated
  using (auth.uid() = user_id);
create policy "Users insert own preferences"
  on public.user_preferences for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users update own preferences"
  on public.user_preferences for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users select own transactions" on public.transactions;
drop policy if exists "Users insert own transactions" on public.transactions;
drop policy if exists "Users update own transactions" on public.transactions;
drop policy if exists "Users delete own transactions" on public.transactions;

create policy "Users select own transactions"
  on public.transactions for select to authenticated
  using (auth.uid() = user_id);
create policy "Users insert own transactions"
  on public.transactions for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users update own transactions"
  on public.transactions for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users delete own transactions"
  on public.transactions for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users select own budgets" on public.budgets;
drop policy if exists "Users insert own budgets" on public.budgets;
drop policy if exists "Users update own budgets" on public.budgets;
drop policy if exists "Users delete own budgets" on public.budgets;

create policy "Users select own budgets"
  on public.budgets for select to authenticated
  using (auth.uid() = user_id);
create policy "Users insert own budgets"
  on public.budgets for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users update own budgets"
  on public.budgets for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users delete own budgets"
  on public.budgets for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users select own budget goals" on public.budget_goals;
drop policy if exists "Users insert own budget goals" on public.budget_goals;
drop policy if exists "Users update own budget goals" on public.budget_goals;
drop policy if exists "Users delete own budget goals" on public.budget_goals;

create policy "Users select own budget goals"
  on public.budget_goals for select to authenticated
  using (auth.uid() = user_id);
create policy "Users insert own budget goals"
  on public.budget_goals for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users update own budget goals"
  on public.budget_goals for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users delete own budget goals"
  on public.budget_goals for delete to authenticated
  using (auth.uid() = user_id);
