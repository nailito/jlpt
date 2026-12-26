-- À coller une fois dans Supabase : SQL Editor > New query > Run.
-- Le script peut être relancé sans rien effacer.

create table if not exists public.journal (
  numero bigint generated always as identity unique,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  appareil text not null check (length(appareil) <= 64),
  date timestamptz not null,
  bloc uuid not null,
  type_bloc text not null,
  element text not null check (length(element) <= 200),
  resultat text not null,
  duree integer not null check (duree between 0 and 3600000),
  primary key (user_id, id)
);
-- À part, pour que relancer le script ajoute les nouvelles valeurs à une table déjà créée.
alter table public.journal
  drop constraint if exists journal_type_bloc_check,
  drop constraint if exists journal_resultat_check,
  add constraint journal_type_bloc_check check (type_bloc in ('revisions', 'nouveaux', 'tri', 'grammaire', 'questions', 'lecture', 'ecoute', 'test')),
  add constraint journal_resultat_check check (resultat in ('rate', 'difficile', 'su', 'connu', 'a_apprendre', 'juste', 'faux', 'signale', 'termine'));
create index if not exists journal_par_numero on public.journal (user_id, numero);

create table if not exists public.reglages (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees jsonb not null check (length(donnees::text) <= 2000)
);

-- Une seule ligne, sans donnée personnelle : la date du dernier signal quotidien.
create table if not exists public.signal (
  id integer primary key check (id = 1),
  vu_le timestamptz not null default now()
);

alter table public.journal enable row level security;
alter table public.reglages enable row level security;
alter table public.signal enable row level security;

-- Le journal se lit et se complète. Il ne se modifie pas et ne s'efface pas depuis le site.
revoke all on public.journal, public.reglages, public.signal from anon, authenticated;
grant select, insert on public.journal to authenticated;
grant select, insert, update on public.reglages to authenticated;

drop policy if exists "lire son journal" on public.journal;
create policy "lire son journal" on public.journal for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "completer son journal" on public.journal;
create policy "completer son journal" on public.journal for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "lire ses reglages" on public.reglages;
create policy "lire ses reglages" on public.reglages for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "creer ses reglages" on public.reglages;
create policy "creer ses reglages" on public.reglages for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "changer ses reglages" on public.reglages;
create policy "changer ses reglages" on public.reglages for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Appelée chaque jour par GitHub Actions. Elle écrit la date et ne donne accès à rien d'autre.
create or replace function public.signaler() returns timestamptz
language sql security definer set search_path = ''
as $$
  insert into public.signal (id, vu_le) values (1, now())
  on conflict (id) do update set vu_le = excluded.vu_le
  returning vu_le;
$$;
revoke all on function public.signaler() from public;
grant execute on function public.signaler() to anon, authenticated;

-- Le code que les amis tapent pour créer leur compte. Il s'enregistre à la main, jamais ici : ce fichier est public.
create table if not exists public.invitation (
  id integer primary key check (id = 1),
  code text not null check (length(trim(code)) >= 8)
);
alter table public.invitation enable row level security;
revoke all on public.invitation from anon, authenticated;

-- Appelée par Supabase avant chaque création de compte (Authentication > Hooks > Before User Created).
-- Sans code enregistré, elle refuse tout.
create or replace function public.verifier_invitation(event jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  refus text;
begin
  if coalesce(event->'user'->>'email', '') !~ '^[a-z0-9_-]{3,20}@jlpt\.invalid$' then
    refus := 'pseudo_invalide';
  elsif not exists (
    select 1 from public.invitation
    where lower(trim(code)) = lower(trim(event->'user'->'user_metadata'->>'invitation'))
  ) then
    refus := 'code_invalide';
  end if;
  if refus is null then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', refus));
end;
$$;
-- Supabase donne sinon l'exécution à tous par défaut.
revoke all on function public.verifier_invitation(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.verifier_invitation(jsonb) to supabase_auth_admin;
