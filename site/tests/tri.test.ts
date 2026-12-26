import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sensNus, type Lecon } from '../src/logique/lecons'
import { choixKanji, choixTri } from '../src/logique/tri'
import type { Mot } from '../src/logique/types'

const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))

describe('question de tri', () => {
  const kanji = mots.filter((m) => /[㐀-鿿々]/.test(m.ecriture)), kana = mots.filter((m) => !kanji.includes(m))
  it('croise deux lectures et deux sens, sur tous les mots en kanji', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const choix = choixTri(mot, mots), ou = JSON.stringify([mot.id, choix])
      expect(new Set(choix.map((c) => c.lecture + c.sens)).size, ou).toBe(4)
      const lectures = [...new Set(choix.map((c) => c.lecture))], sens = [...new Set(choix.map((c) => c.sens))]
      expect([lectures.length, sens.length], ou).toEqual([2, 2])
      expect(choix[0].lecture, ou).toBe(mot.lecture)
      // Le mauvais choix n'est jamais une autre lecture ni un autre sens de la même écriture.
      const jumeaux = mots.filter((m) => m.ecriture === mot.ecriture)
      expect(jumeaux.some((m) => m.lecture === lectures[1]), ou).toBe(false)
      const vrais = new Set(jumeaux.flatMap(sensNus))
      expect(sensNus({ ...mot, sens: [sens[1]] }).some((s) => vrais.has(s)), ou).toBe(false)
    }
  })
  it('ne demande que le sens d’un mot en kana, sans deux sens voisins', { timeout: 60_000 }, () => {
    for (const mot of kana) {
      const choix = choixTri(mot, mots), ou = JSON.stringify([mot.id, choix])
      expect(choix.length, ou).toBe(4)
      expect(choix.every((c) => c.lecture === undefined), ou).toBe(true)
      const nus = choix.flatMap((c) => sensNus({ ...mot, sens: [c.sens] }))
      expect(new Set(nus).size, ou).toBe(nus.length)
    }
  })
  it('laisse les kana visibles dans la mauvaise lecture : ils ne la trahissent pas', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const motif = new RegExp(`^${mot.ecriture.replace(/[㐀-鿿々]+/g, '.+')}$`)
      if (!motif.test(mot.lecture)) continue
      for (const c of choixTri(mot, mots)) expect(motif.test(c.lecture!), `${mot.id} ${c.lecture}`).toBe(true)
    }
  })
})

describe('à l’oreille et en leçon', () => {
  it('ne demande que le sens à l’oreille : la lecture est entendue', () => {
    const c = choixTri(mots.find((m) => m.ecriture === '水')!, mots, { oreille: true })
    expect(c).toHaveLength(4)
    expect(c.every((x) => x.lecture === undefined)).toBe(true)
  })
  it('propose quatre sens différents pour chaque kanji des leçons', () => {
    const lecons: Lecon[] = JSON.parse(readFileSync('public/contenu/lecons.json', 'utf8'))
    for (const fiche of lecons.flatMap((l) => l.kanji)) {
      const c = choixKanji(fiche, lecons), nus = c.flatMap((x) => sensNus({ sens: [x.sens] }))
      expect(c, fiche.kanji).toHaveLength(4)
      expect(c[0].sens).toBe(fiche.sens)
      expect(new Set(nus).size, JSON.stringify(c)).toBe(nus.length)
    }
  })
})
