import { describe, expect, it } from 'vitest'
import { estJuste } from '../src/logique/parcours/format'
import { parcoursPour, seancesDe } from '../src/logique/parcours/moteur'

describe('Conjugaisons N5', () => {
  it('fait écrire un autre verbe en reprise au lieu de laisser recopier le corrigé', () => {
    for (const id of ['g5-17', 'g5-18', 'g5-19']) for (const x of parcoursPour(id).exercices) {
      if (x.question.type !== 'ecrire' || x.reprise?.type !== 'ecrire') continue
      const seconde = x.reprise
      for (const r of x.question.reponses) expect(estJuste(seconde, [r]), id + ' ' + x.id + ' ' + r).toBe(false)
    }
  })

  it('montre le changement de kana avant chaque exercice sur parler', () => {
    const p = parcoursPour('g5-18')
    for (const [forme, transformation] of [['話す', 'し devient *す*'], ['話して', 'す devient *して*']]) {
      const ex = p.exercices.find(x => x.question.type === 'ecrire' && x.question.reponses[0] === forme)!
      expect(p.lecons[ex.page]).toContain(transformation)
      expect(p.exemples[ex.page].some(e => e.jp.includes(forme))).toBe(false)
    }
  })

  it('distingue les onglets et préserve les variantes avec を', () => {
    for (const id of ['g5-17', 'g5-18', 'g5-19']) {
      const p = parcoursPour(id)
      for (const exemples of Object.values(p.exemples)) {
        expect(new Set(exemples.map(e => e.onglet)).size).toBe(exemples.length)
      }
    }
    const ex = parcoursPour('g5-18').exercices.find(x => x.question.phrase.includes('[練習して]'))!
    expect(estJuste(ex.question, ['練習をして'])).toBe(true)
    expect(estJuste(ex.reprise!, ['掃除をして'])).toBe(false) // 部屋を contient déjà を.
  })

  it('enseigne la négation avant le passé et garde le dialogue en dernier', () => {
    const p = parcoursPour('g5-19')
    expect(seancesDe('g5-19').map(s => p.series[s.debut]?.[0].regle)).toEqual([
      'forme-nai', 'forme-nai', 'forme-nai', 'forme-ta', 'forme-ta', undefined,
    ])
  })

  it.each([
    ['来ない', 'こない', 'きない くない 着ない'],
    ['会わなかった', 'あわなかった', 'ああなかった あいなかった 会わない'],
    ['行った', 'いった', '行いた 言った 行って'],
    ['急いだ', 'いそいだ', '急いた 急いで'],
    ['降りた', 'おりた', '降った 下りない'],
  ])('accepte la lecture de %s et distingue les confusions courantes', (kanji, kana, erreurs) => {
    const p = parcoursPour('g5-19')
    const q = p.exercices.map(x => x.question).find(q => q.type === 'ecrire' && q.reponses[0] === kanji)!
    expect(estJuste(q, [kana])).toBe(true)
    for (const e of erreurs.split(' ')) expect(estJuste(q, [e]), e).toBe(false)
  })
})
