-- HS Matchplay: private, automatic round backups.
-- Reusable in the same Supabase project as HS Score.
-- Does not alter any existing HS Score / Golftrip tables or records.
create table if not exists public.hs_matchplay_rounds (
  user_id uuid not null references auth.users(id) on delete cascade,
  round_id text not null check (length(round_id) between 1 and 100),
  played_at timestamptz not null,
  round_data jsonb not null check (jsonb_typeof(round_data) = 'object'),
  saved_at timestamptz not null default now(),
  primary key (user_id, round_id)
);
alter table public.hs_matchplay_rounds enable row level security;
-- No anonymous browsing; each authenticated user only sees their own rounds.
revoke all on table public.hs_matchplay_rounds from anon;
revoke all on table public.hs_matchplay_rounds from authenticated;
grant select, insert on table public.hs_matchplay_rounds to authenticated;
drop policy if exists hs_matchplay_select_own on public.hs_matchplay_rounds;
create policy hs_matchplay_select_own on public.hs_matchplay_rounds
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists hs_matchplay_insert_own on public.hs_matchplay_rounds;
create policy hs_matchplay_insert_own on public.hs_matchplay_rounds
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- Backup is append-only: restoring never deletes previous rounds.
notify pgrst, 'reload schema';
