import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { uuid } from './outils'

// Vrai moteur Postgres, avec le strict nécessaire de ce que Supabase fournit.
const MOI = '11111111-1111-4111-8111-111111111111'
const AUTRE = '22222222-2222-4222-8222-222222222222'
const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8')
const sqlLivrets = readFileSync(new URL('../../supabase/livrets.sql', import.meta.url), 'utf8')
let db: PGlite

async function en<T = Record<string, unknown>>(role: 'anon' | 'authenticated' | 'supabase_auth_admin', user: string, requete: string, p: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user])
    await tx.exec(`set local role ${role}`)
    return tx.query<T>(requete, p)
  })
}
const ajout = (user: string, id: string): [string, unknown[]] => [`insert into public.journal (user_id, id, appareil, date, bloc, type_bloc, element, resultat, duree)
  values ($1, $2, 'mac', now(), $2, 'tri', 'mot:a|a', 'connu', 10) on conflict (user_id, id) do nothing`, [user, id]]

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create role supabase_auth_admin; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${MOI}'), ('${AUTRE}');`)
  await db.exec(sql)
  await db.exec(sql)
  // L'espace de fichiers de Supabase, réduit à ce que les règles regardent.
  await db.exec(`create schema storage; grant usage on schema storage to anon, authenticated;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;`)
  await db.exec(sqlLivrets)
  await db.exec(sqlLivrets)
})

it('chacun ne lit et n’écrit que son journal, un double envoi est ignoré', async () => {
  const id = uuid()
  await en('authenticated', MOI, ...ajout(MOI, id))
  await en('authenticated', MOI, ...ajout(MOI, id))
  expect((await en('authenticated', MOI, 'select * from public.journal')).rows).toHaveLength(1)
  expect((await en('authenticated', AUTRE, 'select * from public.journal')).rows).toHaveLength(0)
  await expect(en('authenticated', AUTRE, ...ajout(MOI, uuid()))).rejects.toThrow(/row-level security/)
})
it('le journal ne se modifie pas et ne s’efface pas', async () => {
  await expect(en('authenticated', MOI, `update public.journal set resultat = 'su'`)).rejects.toThrow(/permission denied/)
  await expect(en('authenticated', MOI, 'delete from public.journal')).rejects.toThrow(/permission denied/)
})
it('sans connexion, rien n’est lisible, seul le signal passe', async () => {
  for (const t of ['journal', 'reglages', 'signal']) await expect(en('anon', '', `select * from public.${t}`)).rejects.toThrow(/permission denied/)
  await expect(en('anon', '', ...ajout(MOI, uuid()))).rejects.toThrow(/permission denied/)
  await en('anon', '', 'select public.signaler()')
  await en('anon', '', 'select public.signaler()')
  expect((await db.query('select * from public.signal')).rows).toHaveLength(1)
})
it('chacun ne change que ses réglages', async () => {
  const maj = `insert into public.reglages (user_id, donnees) values ($1, $2) on conflict (user_id) do update set donnees = excluded.donnees`
  await en('authenticated', MOI, maj, [MOI, '{"a":1}'])
  await en('authenticated', MOI, maj, [MOI, '{"a":2}'])
  expect((await en<{ donnees: unknown }>('authenticated', MOI, 'select donnees from public.reglages')).rows).toEqual([{ donnees: { a: 2 } }])
  await expect(en('authenticated', AUTRE, maj, [MOI, '{"a":3}'])).rejects.toThrow(/row-level security/)
})
it('accepte tous les types de bloc du site, et eux seuls', async () => {
  const ajouter = (type: string) => en('authenticated', MOI, `insert into public.journal (user_id, id, appareil, date, bloc, type_bloc, element, resultat, duree)
    values ($1, $2, 'mac', now(), $2, $3, 'q:a', 'juste', 10)`, [MOI, uuid(), type])
  for (const t of ['revisions', 'nouveaux', 'tri', 'grammaire', 'questions', 'lecture', 'ecoute', 'test']) await ajouter(t)
  await expect(ajouter('inconnu')).rejects.toThrow(/check constraint/)
})

describe('code du groupe', () => {
  const creer = async (email: string, invitation?: string) => (await en<{ r: unknown }>('supabase_auth_admin', '',
    'select public.verifier_invitation($1::jsonb) as r', [JSON.stringify({ user: { email, user_metadata: invitation === undefined ? {} : { invitation } } })])).rows[0].r
  const refus = (message: string) => ({ error: { http_code: 403, message } })

  it('refuse tout tant qu’aucun code n’est enregistré', async () => {
    expect(await creer('lea@jlpt.invalid', '')).toEqual(refus('code_invalide'))
    expect(await creer('lea@jlpt.invalid')).toEqual(refus('code_invalide'))
  })
  it('accepte le bon code, sans tenir compte des majuscules ni des espaces autour', async () => {
    await db.query(`insert into public.invitation (id, code) values (1, 'Fuji-Essai-42')`)
    expect(await creer('lea@jlpt.invalid', ' fuji-essai-42 ')).toEqual({})
    for (const c of ['fuji-essai-43', '', undefined]) expect(await creer('lea@jlpt.invalid', c)).toEqual(refus('code_invalide'))
  })
  it('refuse une vraie adresse ou un pseudo non valable, même avec le bon code', async () => {
    for (const e of ['lea@gmail.com', 'le@jlpt.invalid', 'léa@jlpt.invalid', 'a'.repeat(21) + '@jlpt.invalid', 'lea@jlpt.invalid.fr'])
      expect(await creer(e, 'Fuji-Essai-42')).toEqual(refus('pseudo_invalide'))
  })
  it('le site ne peut ni lire le code ni appeler la fonction', async () => {
    for (const r of ['anon', 'authenticated'] as const) {
      await expect(en(r, MOI, 'select * from public.invitation')).rejects.toThrow(/permission denied/)
      await expect(en(r, MOI, `select public.verifier_invitation('{}')`)).rejects.toThrow(/permission denied/)
    }
  })
})

it('chacun ne voit que ses livrets, dans un espace privé', async () => {
  const ranger = (qui: string, nom: string, espace = 'livrets') => en('authenticated', qui, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [espace, nom])
  await ranger(MOI, `${MOI}/2018-n3.livret`)
  expect((await en('authenticated', MOI, 'select * from storage.objects')).rows).toHaveLength(1)
  expect((await en('authenticated', AUTRE, 'select * from storage.objects')).rows).toHaveLength(0)
  expect((await en('anon', '', 'select * from storage.objects')).rows).toHaveLength(0)
  for (const [qui, nom, espace] of [[AUTRE, `${MOI}/2018-n4.livret`], [MOI, `${MOI}/film.mp4`], [MOI, `${MOI}/a/2018-n3.livret`], [MOI, '2018-n3.livret'], [MOI, `${MOI}/2018-n3.livret`, 'autre']])
    await expect(ranger(qui, nom, espace)).rejects.toThrow(/row-level security/)
  await en('authenticated', AUTRE, 'delete from storage.objects')
  expect((await db.query('select public from storage.buckets')).rows).toEqual([{ public: false }])
  expect((await db.query('select * from storage.objects')).rows).toHaveLength(1)
})
