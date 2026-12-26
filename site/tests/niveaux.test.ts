import { expect, it } from 'vitest'
import { lireReglages } from '../src/logique/entree'
import { acquisInferieur, declareAcquis, niveauAcquis, niveauxTest } from '../src/logique/niveaux'
import { REGLAGES_DEPART } from '../src/logique/types'

const base = { niveauVise: 'N3', objectif: 2, dateExamen: '2027-07-04', modifieLe: '2026-12-26T10:00:00.000Z' }

it('lit les anciens réglages et le niveau acquis', () => {
  expect(lireReglages(base)).toEqual(base)
  expect(lireReglages({ ...base, acquis: 'N4' })).toEqual({ ...base, acquis: 'N4' })
  expect(lireReglages({ ...base, acquis: undefined })).not.toHaveProperty('acquis')
  expect(lireReglages({ ...base, acquis: 'N2' })).toBeNull()
})
it('lit le réglage « Retracer les kanji ratés »', () => {
  expect(lireReglages({ ...base, retracer: true })).toEqual({ ...base, retracer: true })
  for (const retracer of [false, undefined]) expect(lireReglages({ ...base, retracer })).not.toHaveProperty('retracer')
  expect(lireReglages({ ...base, retracer: 'oui' })).toBeNull()
})
it('viser le N4 ramène le N4 acquis au N5', () => {
  expect(lireReglages({ ...base, niveauVise: 'N4', acquis: 'N4' })!.acquis).toBe('N5')
})
it('le N4 acquis comprend le N5', () => {
  expect(([5, 4, 3] as const).map((n) => declareAcquis(n, 4))).toEqual([true, true, false])
  expect(([5, 4, 3] as const).map((n) => declareAcquis(n, 5))).toEqual([true, false, false])
  expect(declareAcquis(5, undefined)).toBe(false)
  expect([niveauAcquis({ ...REGLAGES_DEPART, acquis: 'N4' }), niveauAcquis({ ...REGLAGES_DEPART, acquis: 'N5' }), niveauAcquis(REGLAGES_DEPART)]).toEqual([4, 5, undefined])
})
it('le test porte sur le niveau visé et celui d’avant', () => {
  expect([niveauxTest(4), niveauxTest(3)]).toEqual([[5, 4], [4, 3]])
  expect([acquisInferieur(4), acquisInferieur(5)]).toEqual(['N5', undefined])
})
