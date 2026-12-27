import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { uuid } from './outils'

// Vrai moteur Postgres, avec le strict nécessaire de ce que Supabase fournit.
const MOI = '11111111-1111-4111-8111-111111111111'
const AUTRE = '22222222-2222-4222-8222-222222222222'
const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8')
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
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(`create role anon; create role authenticated; create role supabase_auth_admin; create schema auth;
    create schema extensions; create extension pgcrypto schema extensions;
    create table auth.users (id uuid primary key, email text unique, encrypted_password text, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
      created_at timestamptz default now(), updated_at timestamptz);
    create table auth.identities (user_id uuid references auth.users on delete cascade, provider text, identity_data jsonb, updated_at timestamptz);
    create table auth.sessions (user_id uuid references auth.users on delete cascade);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users (id, email) values ('${MOI}', 'moi@jlpt.invalid'), ('${AUTRE}', 'autre@jlpt.invalid');`)
  await db.exec(sql)
  await db.exec(sql)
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
it('les questions signalées se lisent sans compte, sans dire par qui', async () => {
  const ajouter = (user: string, element: string, resultat: string, date: string) => en('authenticated', user, `insert into public.journal (user_id, id, appareil, date, bloc, type_bloc, element, resultat, duree)
    values ($1, $2, 'mac', $5, $2, 'questions', $3, $4, 0)`, [user, uuid(), element, resultat, date])
  await ajouter(MOI, 'q:a¦non¦oui¦non', 'signale', '2026-01-01')
  await ajouter(MOI, 'q:b', 'signale', '2026-01-02')
  await ajouter(MOI, 'q:c', 'faux', '2026-01-03')
  const { rows } = await en<{ element: string }>('anon', '', 'select * from public.signalements()')
  expect(rows.map((l) => l.element)).toEqual(['q:b', 'q:a¦non¦oui¦non'])
  expect(Object.keys(rows[0])).toEqual(['date', 'element'])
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

describe('gestion des comptes', () => {
  const ADMIN = '33333333-3333-4333-8333-333333333333'
  const LEA = '44444444-4444-4444-8444-444444444444'
  const ACTIONS: [string, unknown[]][] = [
    ['select * from public.admin_comptes()', []],
    ['select public.admin_renommer($1, $2)', [LEA, 'pirate']],
    ['select public.admin_mot_de_passe($1, $2)', [LEA, 'motdepasse']],
    ['select public.admin_supprimer($1)', [LEA]],
    ['select public.admin_invitation()', []],
    ['select public.admin_changer_invitation($1)', ['Nouveau-Code']],
  ]
  const lea = async () => (await db.query<{ email: string; encrypted_password: string | null }>('select * from auth.users where id = $1', [LEA])).rows[0]
  const admin = (requete: string, p: unknown[] = []) => en<any>('authenticated', ADMIN, requete, p)

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email, raw_app_meta_data) values ('${ADMIN}', 'admin@jlpt.invalid', '{"admin": true}'), ('${LEA}', 'lea@jlpt.invalid', '{}');
      insert into auth.identities values ('${LEA}', 'email', '{"email": "lea@jlpt.invalid"}');
      insert into auth.sessions values ('${LEA}');`)
    await en('authenticated', LEA, ...ajout(LEA, uuid()))
    await en('authenticated', LEA, 'insert into public.reglages (user_id, donnees) values ($1, $2)', [LEA, '{"niveauVise":"N4"}'])
    // Ce que chacun peut écrire dans son propre compte ne donne aucun droit.
    await db.query(`update auth.users set raw_user_meta_data = '{"admin": true}' where id = $1`, [MOI])
  })

  it('refuse tout à un compte ordinaire et sans connexion', async () => {
    for (const [r, p] of ACTIONS) {
      await expect(en('authenticated', MOI, r, p)).rejects.toThrow(/acces_refuse/)
      await expect(en('anon', '', r, p)).rejects.toThrow(/permission denied/)
    }
    expect((await lea()).email).toBe('lea@jlpt.invalid')
  })
  it('liste les comptes sans le sien', async () => {
    const { rows } = await admin('select * from public.admin_comptes()')
    expect(rows.map((l) => l.adresse).sort()).toEqual(['autre@jlpt.invalid', 'lea@jlpt.invalid', 'moi@jlpt.invalid'])
    expect(rows.find((l) => l.id === LEA)).toMatchObject({ niveau: 'N4', reponses: 1, derniere: expect.any(Date) })
    expect(rows.find((l) => l.id === AUTRE)).toMatchObject({ niveau: null, reponses: 0, derniere: null })
  })
  it('renomme, sauf vers un pseudo pris ou non valable', async () => {
    await admin('select public.admin_renommer($1, $2)', [LEA, ' Lea-2 '])
    expect((await lea()).email).toBe('lea-2@jlpt.invalid')
    expect((await db.query('select identity_data from auth.identities')).rows).toEqual([{ identity_data: { email: 'lea-2@jlpt.invalid' } }])
    await expect(admin('select public.admin_renommer($1, $2)', [LEA, 'moi'])).rejects.toThrow(/pseudo_pris/)
    for (const p of ['le', 'léa', 'a b c', null]) await expect(admin('select public.admin_renommer($1, $2)', [LEA, p])).rejects.toThrow(/pseudo_invalide/)
  })
  it('remplace un mot de passe et ferme les sessions', async () => {
    await expect(admin('select public.admin_mot_de_passe($1, $2)', [LEA, 'court'])).rejects.toThrow(/weak_password/)
    await admin('select public.admin_mot_de_passe($1, $2)', [LEA, 'nouveau-mdp'])
    const { encrypted_password: h } = await lea()
    expect((await db.query(`select extensions.crypt('nouveau-mdp', $1) = $1 as bon`, [h])).rows).toEqual([{ bon: true }])
    expect((await db.query('select * from auth.sessions')).rows).toEqual([])
  })
  it('lit et change le code d’invitation', async () => {
    await admin('select public.admin_changer_invitation($1)', [' Code-Suivant '])
    expect((await admin('select public.admin_invitation() as code')).rows).toEqual([{ code: 'Code-Suivant' }])
    await expect(admin('select public.admin_changer_invitation($1)', ['court'])).rejects.toThrow(/code_trop_court/)
  })
  it('ne touche pas au compte admin', async () => {
    for (const [r, p] of ACTIONS.slice(1, 4)) await expect(admin(r, [ADMIN, ...p.slice(1)])).rejects.toThrow(/compte_protege/)
  })
  it('supprime un compte avec ses réponses et ses réglages, et lui seul', async () => {
    const reste = async () => (await db.query<{ n: number }>('select count(*)::int n from public.journal where user_id <> $1', [LEA])).rows[0].n
    const avant = await reste()
    await admin('select public.admin_supprimer($1)', [LEA])
    expect(await lea()).toBeUndefined()
    for (const t of ['journal', 'reglages']) expect((await db.query(`select * from public.${t} where user_id = $1`, [LEA])).rows).toEqual([])
    expect(await reste()).toBe(avant)
    await expect(admin('select public.admin_supprimer($1)', [LEA])).rejects.toThrow(/compte_introuvable/)
  })
})
