-- dart-Training: Tabelle für Trainingsdaten je Konto
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und ausführen.

create table if not exists public.dt_state (
  user_id    uuid primary key references auth.users on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.dt_state enable row level security;

create policy "eigene Daten lesen"   on public.dt_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "eigene Daten anlegen" on public.dt_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene Daten ändern"  on public.dt_state for update to authenticated using ((select auth.uid()) = user_id);

-- Ranglisten und Wochen-Challenge
create table if not exists public.am_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  game text not null check (char_length(game) <= 20),
  variant text not null default '' check (char_length(variant) <= 30),
  score numeric not null,
  low boolean not null default false,
  week text,
  created_at timestamptz not null default now()
);
alter table public.am_scores enable row level security;
create policy "Ranglisten lesen" on public.am_scores for select to authenticated using (true);
create policy "eigene Ergebnisse eintragen" on public.am_scores for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene Ergebnisse löschen" on public.am_scores for delete to authenticated using ((select auth.uid()) = user_id);
