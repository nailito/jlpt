import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { uuid } from './outils'

// Vrai moteur Postgres, avec le strict nécessaire de ce que Supabase fournit.
const MOI = '11111111-1111-4111-8111-111111111111'
const AUTRE = '22222222-2222-4222-8222-222222222222'
const sql = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8')
let db: PGlite

async function en<T = Record<string, unknown>>(role: 'anon' | 'authenticated', user: string, requete: string, p: unknown[] = []) {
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
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    insert into auth.users values ('${MOI}'), ('${AUTRE}');`)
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
