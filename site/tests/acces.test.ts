import { expect, it } from 'vitest'
import { accesInitial, choisirAcces, estNeuf } from '../src/logique/acces'
import { REGLAGES_DEPART } from '../src/logique/types'
import { entree, T0 } from './outils'

it('reconnaît un compte jamais utilisé', () => {
  expect(estNeuf({ journal: [], reglages: REGLAGES_DEPART })).toBe(true)
  expect(estNeuf({ journal: [entree('mot:a|a', 'su', T0)], reglages: REGLAGES_DEPART })).toBe(false)
  // Après une remise à zéro, les réglages restent : pas de nouvel onboarding.
  expect(estNeuf({ journal: [], reglages: { ...REGLAGES_DEPART, modifieLe: '2026-12-26T10:00:00.000Z' } })).toBe(false)
})
it('ouvre tout de suite un appareil déjà utilisé, même hors ligne', () => {
  expect(accesInitial(true, true, false)).toBe('site')
  expect(choisirAcces('site', 'erreur', false)).toBe('site')
  expect([accesInitial(true, false, true), accesInitial(true, true, true), accesInitial(true, false, false)]).toEqual(['attente', 'attente', 'attente'])
  expect(accesInitial(false, false, true)).toBe('site')
})
it('demande de se connecter sans session', () => {
  for (const p of ['attente', 'site', 'onboarding', 'autre_compte'] as const) expect(choisirAcces(p, 'deconnecte', false)).toBe('connexion')
})
it('ne lance l’onboarding qu’après une synchronisation réussie', () => {
  expect(choisirAcces('connexion', 'ok', true)).toBe('onboarding')
  expect(choisirAcces('connexion', 'ok', false)).toBe('site')
  expect(choisirAcces('connexion', 'erreur', true)).toBe('panne')
  expect(choisirAcces('panne', 'ok', false)).toBe('site')
})
it('une synchronisation en arrière-plan ne change pas l’écran affiché', () => {
  for (const p of ['attente', 'connexion', 'panne', 'onboarding', 'site'] as const) expect(choisirAcces(p, 'en_cours', true)).toBe(p)
  // Les réglages viennent d'être enregistrés à l'écran 2, l'écran 3 est encore à lire.
  for (const e of ['ok', 'erreur'] as const) expect(choisirAcces('onboarding', e, false)).toBe('onboarding')
})
it('ne mélange pas deux comptes, même si le réseau se coupe ou si la page se recharge', () => {
  expect(choisirAcces('connexion', 'autre_compte', false)).toBe('autre_compte')
  expect(choisirAcces('autre_compte', 'erreur', false)).toBe('autre_compte')
  expect(accesInitial(true, true, false, true)).toBe('autre_compte')
  // Une fois l'appareil effacé, le nouveau compte peut continuer.
  expect(choisirAcces('autre_compte', 'erreur', true)).toBe('panne')
  expect(choisirAcces('autre_compte', 'ok', true)).toBe('onboarding')
})
it('le compte qui gère les autres garde son écran, même sur un appareil neuf ou si le réseau se coupe', () => {
  for (const neuf of [true, false]) expect(choisirAcces('connexion', 'admin', neuf)).toBe('admin')
  for (const e of ['en_cours', 'erreur'] as const) expect(choisirAcces('admin', e, true)).toBe('admin')
  expect(choisirAcces('admin', 'deconnecte', true)).toBe('connexion')
})
