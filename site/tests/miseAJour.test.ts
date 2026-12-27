import { expect, it } from 'vitest'
import { peutRecharger } from '../src/logique/miseAJour'

const ecran = (page: string | undefined, plus = {}) => peutRecharger({ page, fenetre: false, saisie: false, ...plus })

it('recharge sur les écrans où rien n’est en cours', () => {
  for (const p of ['aujourdhui', 'lecons', 'progres', 'erreurs']) expect(ecran(p)).toBe(true)
})
it('attend pendant un exercice, un test, un examen ou une connexion', () => {
  for (const p of ['bloc', 'lecon', 'examen', 'reglages', 'connexion', 'onboarding', 'autre_compte', 'admin', undefined]) expect(ecran(p)).toBe(false)
})
it('attend tant qu’une fenêtre est ouverte ou qu’on écrit', () => {
  expect(ecran('aujourdhui', { fenetre: true })).toBe(false)
  expect(ecran('aujourdhui', { saisie: true })).toBe(false)
})
