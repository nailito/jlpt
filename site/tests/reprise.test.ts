import { describe, expect, it } from 'vitest'
import { fileApres, lirePlaceFile, lirePlaces, repere, type Place } from '../src/logique/reprise'

const place: Place = { etape: 3, date: '2026-12-27T10:00:00.000Z', bloc: 'b', detail: { file: ['a', 'b'], rang: 1, justes: 1 } }

describe('places des leçons', () => {
  it('se relisent telles quelles', () => expect(lirePlaces(JSON.stringify({ 'n5-1': place }))).toEqual({ 'n5-1': place }))
  it('ignorent ce qui est illisible sans perdre le reste', () => {
    expect([null, '', '{', 'null', '3', '[]'].map((t) => lirePlaces(t))).toEqual(Array(6).fill({}))
    expect(lirePlaces(JSON.stringify({ x: null, y: { etape: -1 }, z: { ...place, etape: 1.5 }, w: { ...place, bloc: 3 }, 'n5-1': place }))).toEqual({ 'n5-1': place })
  })
  it('s’oublient après une remise à zéro, même faite sur un autre appareil', () => {
    const t = JSON.stringify({ 'n5-1': place })
    expect(lirePlaces(t, '2026-12-27T11:00:00.000Z')).toEqual({})
    expect(lirePlaces(t, '2026-12-27T09:00:00.000Z')).toEqual({ 'n5-1': place })
  })
})

describe('file d’une étape', () => {
  it('remet à la fin ce qui est raté, deux fois au plus', () => {
    expect(fileApres(['a', 'b'], 0, false)).toEqual(['a', 'b'])
    const un = fileApres(['a', 'b'], 0, true)
    expect(un).toEqual(['a', 'b', 'a'])
    const deux = fileApres(un, 2, true)
    expect(deux).toEqual(['a', 'b', 'a', 'a'])
    expect(fileApres(deux, 3, true)).toBe(deux)
  })
  it('accepte une étape dont tout est répondu, refuse un rang impossible', () => {
    expect(lirePlaceFile({ file: ['a'], rang: 1, justes: 1 })).toEqual({ file: ['a'], rang: 1, justes: 1 })
    expect([null, {}, { file: [], rang: 0, justes: 0 }, { file: ['a'], rang: 2, justes: 0 }, { file: ['a'], rang: -1, justes: 0 }, { file: [1], rang: 0, justes: 0 }, { file: ['a'], rang: 0 }].map(lirePlaceFile)).toEqual(Array(7).fill(null))
  })
})

describe('repère affiché', () => {
  const f = (rang: number) => ({ file: ['a', 'b', 'c'], rang, justes: 0 })
  it('dit où l’on reprend', () => {
    expect(repere('quiz', f(2))).toBe('question 3')
    expect(repere('cartes', f(1))).toBe('carte 2')
    expect(repere('mots', f(1))).toBe('carte 2')
    expect(repere('exercices', f(1))).toBe('exercice 2')
    expect(repere('decouvrir', { rang: 2 })).toBe('kanji 3')
    expect(repere('ecrire', { rang: 1, mode: 'memoire' })).toBe('kanji 2')
    expect(repere('regles', { rang: 1 })).toBe('règle 2')
  })
  it('se tait au début, à la fin ou sans rien de lisible', () => {
    expect([repere('quiz', f(0)), repere('quiz', f(3)), repere('dialogue', { question: true }), repere('decouvrir', { rang: 0 }), repere('decouvrir', 'x'), repere('quiz', undefined)]).toEqual(Array(6).fill(''))
  })
})
