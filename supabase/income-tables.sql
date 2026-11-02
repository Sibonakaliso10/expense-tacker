-- Run in Supabase SQL Editor for income streams + logged entries.

create table if not exists public.income_streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  expected_amount numeric not null default 0 check (expected_amount >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.income_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  stream_id uuid not null references public.income_streams (id) on delete cascade,
  amount numeric not null check (amount > 0),
  date date not null,
  created_at timestamptz not null default now()
);

create index if not exists income_streams_user_id_idx on public.income_streams (user_id);
create index if not exists income_entries_user_id_idx on public.income_entries (user_id);
create index if not exists income_entries_stream_id_idx on public.income_entries (stream_id);
create index if not exists income_entries_date_idx on public.income_entries (date desc);

alter table public.income_streams enable row level security;
alter table public.income_entries enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.income_streams to authenticated;
grant select, insert, update, delete on public.income_entries to authenticated;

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
  on public.income_streams for select to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own income streams"
  on public.income_streams for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own income streams"
  on public.income_streams for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users delete own income streams"
  on public.income_streams for delete to authenticated
  using (auth.uid() = user_id);

create policy "Users select own income entries"
  on public.income_entries for select to authenticated
  using (auth.uid() = user_id);

create policy "Users insert own income entries"
  on public.income_entries for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own income entries"
  on public.income_entries for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users delete own income entries"
  on public.income_entries for delete to authenticated
  using (auth.uid() = user_id);
