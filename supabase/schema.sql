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
