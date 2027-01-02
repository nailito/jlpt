import { describe, expect, it } from 'vitest'
import { DIRECTS, exercice, lireHistorique, TOTAL } from '../src/logique/conjugaison/serie'
import { situations } from '../src/logique/conjugaison/situations'
import { formes, type Tentative } from '../src/logique/conjugaison/types'
import { conjuguer, estJuste, verbes } from '../src/logique/conjugaison/verbes'

describe('séries de conjugaison', () => {
  it('chaque situation peut être complétée avec le verbe proposé', () => {
    for (const s of situations) {
      const v = verbes.find(v => v.jp === s.verbe)
      expect(v, s.fr).toBeDefined()
      const r = conjuguer(v!, s.forme)
      expect(estJuste(r.jp, r)).toBe(true)
      expect(estJuste(r.kana, r)).toBe(true)
      expect(estJuste(v!.jp, r)).toBe(false)
    }
  })
  it.each(formes)('passe du verbe à la phrase en %s', forme => {
    const historique: Tentative[] = []
    for (let i = 0; i < TOTAL; i++) {
      const { verbe, solution, phrase } = exercice(forme, i, historique, () => .55)
      if (i < DIRECTS) expect(phrase).toBeUndefined()
      else expect(phrase).toMatchObject({ verbe: verbe.jp, forme })
      historique.push({ verbe: verbe.jp, famille: solution.famille, forme, juste: i % 2 === 0, contexte: !!phrase })
    }
    expect(lireHistorique(JSON.stringify(historique))).toEqual(historique)
    expect(lireHistorique(JSON.stringify(Array(30).fill(historique).flat()))).toHaveLength(200)
  })
  it('ignore les données locales incomplètes ou retirées', () => {
    for (const t of [null, '{}', '[', '[null,{},{"forme":"te","verbe":"disparu"}]']) expect(lireHistorique(t)).toEqual([])
  })
})
