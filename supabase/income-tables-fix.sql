-- Run this in Supabase SQL Editor if Income tab shows a load error
-- but income_streams / income_entries tables already exist.

grant usage on schema public to authenticated;

grant select, insert, update, delete on public.income_streams to authenticated;
grant select, insert, update, delete on public.income_entries to authenticated;

alter table public.income_streams enable row level security;
alter table public.income_entries enable row level security;

drop policy if exists "Users manage own income streams" on public.income_streams;
drop policy if exists "Users manage own income entries" on public.income_entries;
drop policy if exists "Users select own income streams" on public.income_streams;
drop policy if exists "Users insert own income streams" on public.income_streams;
drop policy if exists "Users update own income streams" on public.income_streams;
drop policy if exists "Users delete own income streams" on public.income_streams;
drop policy if exists "Users select own income entries" on public.income_entries;
drop policy if exists "Users insert own income entries" on public.income_entries;
drop policy if exists "Users update own income entries" on public.income_entries;
drop policy if exists "Users delete own income entries" on public.income_entries;

create policy "Users select own income streams"
  on public.income_streams for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own income streams"
  on public.income_streams for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own income streams"
  on public.income_streams for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own income streams"
  on public.income_streams for delete
  to authenticated
  using (auth.uid() = user_id);

create policy "Users select own income entries"
  on public.income_entries for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own income entries"
  on public.income_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own income entries"
  on public.income_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own income entries"
  on public.income_entries for delete
  to authenticated
  using (auth.uid() = user_id);
