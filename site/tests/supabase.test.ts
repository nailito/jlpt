import { createClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { changerMotDePasse, connecter, creerCompte, creerDistant } from '../src/donnees/supabase'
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
  return { c, distant: creerDistant(c), vues }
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

it('crée un compte avec le pseudo et le code du groupe', async () => {
  const { c, vues } = serveur({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: MOI } })
  expect(await creerCompte(c, ' Lea ', 'motdepasse', 'Fuji')).toBeNull()
  expect(vues[0].url.pathname).toBe('/auth/v1/signup')
  expect(vues[0].corps).toMatchObject({ email: 'lea@jlpt.invalid', password: 'motdepasse', data: { invitation: 'Fuji' } })
})
it('traduit le refus du serveur', async () => {
  expect(await creerCompte(serveur({ code: 403, error_code: 'x', msg: 'code_invalide' }, 403).c, 'lea', 'motdepasse', 'non')).toBe('Ce code d’invitation n’est pas le bon.')
  expect(await connecter(serveur({ code: 400, error_code: 'invalid_credentials', msg: 'x' }, 400).c, 'lea', 'motdepasse')).toBe('Pseudo ou mot de passe incorrect.')
})
it('ne prend pas pour réussi un compte qui attend une confirmation par e-mail', async () => {
  expect(await creerCompte(serveur({ id: MOI, email: 'lea@jlpt.invalid' }).c, 'lea', 'motdepasse', 'Fuji')).toBe('Ça n’a pas marché. Réessaie.')
})
it('hors ligne, une session expirée n’est pas une déconnexion', async () => {
  vi.useFakeTimers()
  try {
    const session = JSON.stringify({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) - 7200, user: { id: MOI } })
    const c = createClient('https://exemple.test', 'sb_publishable_test', {
      auth: { persistSession: true, autoRefreshToken: false, storageKey: 'essai', storage: { getItem: (k) => (k === 'essai' ? session : null), setItem: () => {}, removeItem: () => {} } },
      global: { fetch: async () => { throw new TypeError('Failed to fetch') } },
    })
    const essai = expect(creerDistant(c).utilisateur()).rejects.toMatchObject({ name: 'AuthRetryableFetchError' })
    await vi.advanceTimersByTimeAsync(120_000)
    await essai
  } finally { vi.useRealTimers() }
})

it('change le mot de passe du compte ouvert, et dit pourquoi quand c’est refusé', async () => {
  const session = JSON.stringify({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: MOI } })
  const essai = async (reponse: unknown, statut = 200) => {
    const vues: { methode: string; chemin: string; corps: unknown }[] = []
    const c = createClient('https://exemple.test', 'sb_publishable_test', {
      auth: { persistSession: true, autoRefreshToken: false, storageKey: 'essai', storage: { getItem: (k) => (k === 'essai' ? session : null), setItem: () => {}, removeItem: () => {} } },
      global: { fetch: async (u, o) => {
        vues.push({ methode: o!.method!, chemin: new URL(String(u)).pathname, corps: JSON.parse(String(o!.body)) })
        return new Response(JSON.stringify(reponse), { status: statut, headers: { 'Content-Type': 'application/json' } })
      } },
    })
    return { message: await changerMotDePasse(c, 'nouveau-mdp'), vues }
  }
  const { message, vues } = await essai({ id: MOI })
  expect(message).toBeNull()
  expect(vues).toMatchObject([{ methode: 'PUT', chemin: '/auth/v1/user', corps: { password: 'nouveau-mdp' } }])
  expect((await essai({ error_code: 'same_password', msg: 'x' }, 422)).message).toBe('C’est déjà ton mot de passe.')
  expect((await essai({ error_code: 'reauthentication_needed', msg: 'x' }, 400)).message).toBe('Déconnecte-toi, reconnecte-toi, puis réessaie.')
})
