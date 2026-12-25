import { createClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'
import { creerDistant } from '../src/donnees/supabase'
import { entree, T0 } from './outils'

const MOI = '11111111-1111-4111-8111-111111111111'

function serveur(reponse: unknown, statut = 200) {
  const vues: { url: URL; methode: string; entetes: Headers; corps: any }[] = []
  const c = createClient('https://exemple.test', 'sb_publishable_test', {
    auth: { persistSession: false },
    global: { fetch: async (u, o) => {
      vues.push({ url: new URL(String(u)), methode: o!.method!, entetes: new Headers(o!.headers), corps: o!.body ? JSON.parse(String(o!.body)) : null })
      return new Response(JSON.stringify(reponse), { status: statut, headers: { 'Content-Type': 'application/json' } })
    } },
  })
  return { distant: creerDistant(c), vues }
}

it('envoie les réponses avec les noms de colonnes de la base, en ignorant les doublons', async () => {
  const { distant, vues } = serveur(null, 201)
  const e = entree('mot:犬|いぬ', 'su', T0)
  await distant.envoyer(MOI, [e])
  expect(vues[0].url.pathname).toBe('/rest/v1/journal')
  expect(vues[0].url.searchParams.get('on_conflict')).toBe('user_id,id')
  expect(vues[0].entetes.get('prefer')).toContain('resolution=ignore-duplicates')
  expect(vues[0].corps).toEqual([{ user_id: MOI, id: e.id, appareil: 'mac', date: e.date, bloc: e.bloc, type_bloc: 'revisions', element: e.element, resultat: 'su', duree: 5000 }])
})
it('relit les réponses au format de Postgres et écarte une ligne anormale', async () => {
  const e = entree('mot:犬|いぬ', 'su', T0)
  const ligne = { numero: 7, id: e.id, appareil: 'mac', date: e.date.replace('.000Z', '+00:00'), bloc: e.bloc, type_bloc: 'revisions', element: e.element, resultat: 'su', duree: 5000 }
  const { distant, vues } = serveur([ligne, { ...ligne, numero: 8, resultat: 'triche' }])
  expect(await distant.recevoir(3)).toEqual({ entrees: [e], curseur: 8 })
  expect(vues[0].url.searchParams.get('numero')).toBe('gt.3')
})
it('signale une erreur du serveur', async () => {
  await expect(serveur({ message: 'refusé', code: '42501' }, 403).distant.envoyer(MOI, [entree('mot:a|a', 'su', T0)])).rejects.toMatchObject({ message: 'refusé' })
})
it('sans session, aucun compte', async () => { expect(await serveur(null).distant.utilisateur()).toBeNull() })
