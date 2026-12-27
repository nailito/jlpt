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

-- Les 100 dernières questions signalées, pour en discuter : contenu/signalements.py les lit.
-- Lisible sans compte, comme le site : la question, la réponse choisie et la date, jamais qui l'a signalée.
create or replace function public.signalements() returns table (date timestamptz, element text)
language sql stable security definer set search_path = ''
as $$
  select j.date, j.element from public.journal j where j.resultat = 'signale' order by j.date desc limit 100;
$$;
revoke all on function public.signalements() from public;
grant execute on function public.signalements() to anon, authenticated;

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

-- Page de gestion des comptes. Le compte qui y a droit porte {"admin": true} dans raw_app_meta_data,
-- que personne ne peut changer depuis le site. Chaque fonction ci-dessous le vérifie elle-même.
create or replace function public.admin_exiger() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = auth.uid() and raw_app_meta_data -> 'admin' = 'true'::jsonb) then
    raise exception 'acces_refuse' using errcode = '42501';
  end if;
end;
$$;

-- Le compte à modifier doit exister et ne pas être celui qui gère les autres.
create or replace function public.admin_exiger_cible(compte uuid) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.admin_exiger();
  if not exists (select 1 from auth.users where id = compte) then
    raise exception 'compte_introuvable';
  elsif exists (select 1 from auth.users where id = compte and raw_app_meta_data -> 'admin' = 'true'::jsonb) then
    raise exception 'compte_protege';
  end if;
end;
$$;

create or replace function public.admin_comptes()
returns table (id uuid, adresse text, cree_le timestamptz, niveau text, reponses bigint, derniere timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.admin_exiger();
  return query
    select u.id, u.email::text, u.created_at, r.donnees ->> 'niveauVise', count(j.numero), max(j.date)
    from auth.users u
    left join public.reglages r on r.user_id = u.id
    left join public.journal j on j.user_id = u.id
    where u.raw_app_meta_data -> 'admin' is distinct from 'true'::jsonb
    group by u.id, r.user_id
    order by max(j.date) desc nulls last, u.created_at desc;
end;
$$;

create or replace function public.admin_renommer(compte uuid, pseudo text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  nouvelle text := lower(trim(coalesce(pseudo, ''))) || '@jlpt.invalid';
begin
  perform public.admin_exiger_cible(compte);
  -- La même règle que verifier_invitation.
  if nouvelle !~ '^[a-z0-9_-]{3,20}@jlpt\.invalid$' then
    raise exception 'pseudo_invalide';
  end if;
  update auth.users set email = nouvelle, updated_at = now(),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || jsonb_build_object('email', nouvelle)
  where auth.users.id = compte;
  update auth.identities set identity_data = identity_data || jsonb_build_object('email', nouvelle), updated_at = now()
  where user_id = compte and provider = 'email';
exception when unique_violation then
  raise exception 'pseudo_pris';
end;
$$;

-- Les appareils du compte devront se reconnecter.
create or replace function public.admin_mot_de_passe(compte uuid, mot_de_passe text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.admin_exiger_cible(compte);
  if length(coalesce(mot_de_passe, '')) < 8 then
    raise exception 'weak_password';
  end if;
  update auth.users set encrypted_password = extensions.crypt(mot_de_passe, extensions.gen_salt('bf', 10)), updated_at = now()
  where auth.users.id = compte;
  delete from auth.sessions where user_id = compte;
end;
$$;

-- Ses réponses et ses réglages partent avec lui (on delete cascade).
create or replace function public.admin_supprimer(compte uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.admin_exiger_cible(compte);
  delete from auth.users where auth.users.id = compte;
end;
$$;

create or replace function public.admin_invitation() returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.admin_exiger();
  return (select i.code from public.invitation i where i.id = 1);
end;
$$;

create or replace function public.admin_changer_invitation(nouveau text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.admin_exiger();
  if length(trim(coalesce(nouveau, ''))) < 8 then
    raise exception 'code_trop_court';
  end if;
  insert into public.invitation (id, code) values (1, trim(nouveau))
  on conflict (id) do update set code = excluded.code;
end;
$$;

revoke all on function public.admin_exiger(), public.admin_exiger_cible(uuid), public.admin_comptes(), public.admin_renommer(uuid, text),
  public.admin_mot_de_passe(uuid, text), public.admin_supprimer(uuid), public.admin_invitation(), public.admin_changer_invitation(text)
  from public, anon, authenticated;
grant execute on function public.admin_comptes(), public.admin_renommer(uuid, text),
  public.admin_mot_de_passe(uuid, text), public.admin_supprimer(uuid), public.admin_invitation(), public.admin_changer_invitation(text)
  to authenticated;
