-- Run after schema.sql, income-tables.sql, and accounts.sql.
-- Goal contributions are account transfers, not spending transactions.

create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.budget_goals (id) on delete set null,
  goal_name text not null,
  account_id uuid references public.accounts (id) on delete set null,
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists goal_contributions_user_id_created_at_idx
  on public.goal_contributions (user_id, created_at desc);
create index if not exists goal_contributions_account_id_idx
  on public.goal_contributions (account_id);

alter table public.goal_contributions enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update on public.goal_contributions to authenticated;

drop policy if exists "Users select own goal contributions" on public.goal_contributions;
drop policy if exists "Users insert own goal contributions" on public.goal_contributions;
drop policy if exists "Users update own goal contributions" on public.goal_contributions;

create policy "Users select own goal contributions"
  on public.goal_contributions for select to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own goal contributions"
  on public.goal_contributions for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own goal contributions"
  on public.goal_contributions for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.record_goal_contribution(
  p_goal_id uuid,
  p_account_id uuid,
  p_amount numeric
)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal public.budget_goals%rowtype;
  v_contribution public.goal_contributions%rowtype;
  v_account_balance numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Contribution amount must be greater than zero';
  end if;

  select *
    into v_goal
    from public.budget_goals
   where id = p_goal_id
     and user_id = v_user_id
   for update;

  if not found then
    raise exception 'Savings goal not found';
  end if;

  select
    account_row.opening_balance
      + coalesce((
          select sum(income_row.amount)
            from public.income_entries income_row
           where income_row.user_id = v_user_id
             and income_row.account_id = account_row.id
        ), 0)
      - coalesce((
          select sum(expense_row.amount)
            from public.transactions expense_row
           where expense_row.user_id = v_user_id
             and expense_row.account_id = account_row.id
        ), 0)
      - coalesce((
          select sum(saved_row.amount)
            from public.goal_contributions saved_row
           where saved_row.user_id = v_user_id
             and saved_row.account_id = account_row.id
        ), 0)
    into v_account_balance
    from public.accounts account_row
   where account_row.id = p_account_id
     and account_row.user_id = v_user_id
   for update;

  if not found then
    raise exception 'Account not found';
  end if;

  if v_account_balance < p_amount then
    raise exception 'Insufficient account balance';
  end if;

  insert into public.goal_contributions (
    user_id,
    goal_id,
    goal_name,
    account_id,
    amount
  )
  values (
    v_user_id,
    v_goal.id,
    v_goal.name,
    p_account_id,
    p_amount
  )
  returning * into v_contribution;

  update public.budget_goals
     set current_amount = current_amount + p_amount
   where id = v_goal.id
     and user_id = v_user_id
  returning * into v_goal;

  return jsonb_build_object(
    'contribution', to_jsonb(v_contribution),
    'goal', to_jsonb(v_goal),
    'account_balance', v_account_balance - p_amount
  );
end;
$$;

revoke all on function public.record_goal_contribution(uuid, uuid, numeric) from public;
grant execute on function public.record_goal_contribution(uuid, uuid, numeric) to authenticated;
