import { describe, expect, it } from 'vitest'
import { lirePlaces, migrerPlaceGrammaire, PARCOURS_GRAMMAIRE, type Place } from '../src/logique/reprise'

const ancienne = (etape: number, detail?: unknown): Place => ({ etape, date: '2026-12-27T10:00:00.000Z', bloc: 'b', detail })
const file = { file: ['mot:a', 'mot:b'], rang: 1, justes: 1 }

// Avant : dialogue, règles, mots, exercices. Maintenant : dialogue, mots, règles, exercices.
describe('reprise d’une leçon de grammaire commencée avant le nouveau parcours', () => {
  it('laissée dans les règles : repart des mots, puis toutes les règles', () => {
    expect(migrerPlaceGrammaire(ancienne(1, { rang: 2 }))).toEqual({ ...ancienne(1), parcours: PARCOURS_GRAMMAIRE })
  })
  it('laissée dans les mots : reprend la même carte, les règles viennent ensuite', () => {
    expect(migrerPlaceGrammaire(ancienne(2, file))).toEqual({ ...ancienne(1, file), parcours: PARCOURS_GRAMMAIRE })
  })
  it('laissée au dialogue ou aux exercices : ne bouge pas', () => {
    for (const p of [ancienne(0, { question: true }), ancienne(3, file)]) expect(migrerPlaceGrammaire(p)).toEqual({ ...p, parcours: PARCOURS_GRAMMAIRE })
  })
  it('déjà dans le nouveau parcours : ne bouge plus, même après relecture', () => {
    const p: Place = { ...ancienne(2, { rang: 1, phase: 'pratique' }), parcours: PARCOURS_GRAMMAIRE }
    expect(migrerPlaceGrammaire(lirePlaces(JSON.stringify({ 'g5-1': p }))['g5-1'])).toEqual(p)
  })
})
