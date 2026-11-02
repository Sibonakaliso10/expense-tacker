-- Run in Supabase SQL Editor to enable manually managed accounts.
-- Accounts store labels and balances only. Never store card numbers, CVVs,
-- PINs, or online-banking credentials.

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  type text not null check (type in ('cash', 'bank', 'mobile_wallet')),
  opening_balance numeric not null default 0,
  created_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists account_id uuid
  references public.accounts (id) on delete set null;

alter table public.income_entries
  add column if not exists account_id uuid
  references public.accounts (id) on delete set null;

create index if not exists accounts_user_id_idx
  on public.accounts (user_id);
create index if not exists transactions_account_id_idx
  on public.transactions (account_id);
create index if not exists income_entries_account_id_idx
  on public.income_entries (account_id);

alter table public.accounts enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.accounts to authenticated;

drop policy if exists "Users select own accounts" on public.accounts;
drop policy if exists "Users insert own accounts" on public.accounts;
drop policy if exists "Users update own accounts" on public.accounts;
drop policy if exists "Users delete own accounts" on public.accounts;

create policy "Users select own accounts"
  on public.accounts for select to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own accounts"
  on public.accounts for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own accounts"
  on public.accounts for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own accounts"
  on public.accounts for delete to authenticated
  using (auth.uid() = user_id);

-- Prevent a transaction or income entry from referencing another user's
-- account, even if a crafted request bypasses the frontend account selector.
create or replace function public.validate_owned_account()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.account_id is not null and not exists (
    select 1
    from public.accounts
    where id = new.account_id
      and user_id = new.user_id
  ) then
    raise exception 'Account does not belong to this user';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_transaction_account on public.transactions;
create trigger validate_transaction_account
  before insert or update of account_id, user_id
  on public.transactions
  for each row execute function public.validate_owned_account();

drop trigger if exists validate_income_entry_account on public.income_entries;
create trigger validate_income_entry_account
  before insert or update of account_id, user_id
  on public.income_entries
  for each row execute function public.validate_owned_account();
