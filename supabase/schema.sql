-- Optional cloud sync for the GATE tracker.
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query).
create table if not exists public.gate_records (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  key        text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.gate_records enable row level security;

-- Each signed-in user can only see and change their own rows.
drop policy if exists "own rows - select" on public.gate_records;
drop policy if exists "own rows - insert" on public.gate_records;
drop policy if exists "own rows - update" on public.gate_records;
drop policy if exists "own rows - delete" on public.gate_records;
create policy "own rows - select" on public.gate_records for select using (auth.uid() = user_id);
create policy "own rows - insert" on public.gate_records for insert with check (auth.uid() = user_id);
create policy "own rows - update" on public.gate_records for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows - delete" on public.gate_records for delete using (auth.uid() = user_id);
