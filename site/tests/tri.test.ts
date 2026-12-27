import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sensCourt, sensNus, type Lecon } from '../src/logique/lecons'
import { choixKanji, ecart, questionsMot } from '../src/logique/tri'
import type { Mot } from '../src/logique/types'

const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))

describe('question de tri', () => {
  const kanji = mots.filter((m) => /[㐀-鿿々]/.test(m.ecriture)), kana = mots.filter((m) => !kanji.includes(m))
  it('demande quatre lectures puis quatre sens, tous différents, pour un mot en kanji', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const { lectures, sens } = questionsMot(mot, mots), ou = JSON.stringify([mot.id, lectures, sens])
      expect([lectures!.length, new Set(lectures).size, sens.length], ou).toEqual([4, 4, 4])
      expect([lectures![0], sens[0]], ou).toEqual([mot.lecture, sensCourt(mot)])
      // Un mauvais choix n'est jamais une autre lecture ni un autre sens de la même écriture.
      const jumeaux = mots.filter((m) => m.ecriture === mot.ecriture)
      expect(jumeaux.some((m) => lectures!.slice(1).includes(m.lecture)), ou).toBe(false)
      const vrais = new Set(jumeaux.flatMap(sensNus))
      expect(sens.slice(1).flatMap((x) => sensNus({ sens: [x] })).some((x) => vrais.has(x)), ou).toBe(false)
      const nus = sens.flatMap((x) => sensNus({ sens: [x] }))
      expect(new Set(nus).size, ou).toBe(nus.length)
    }
  })
  it('ne laisse pas deviner la lecture en prenant la plus proche ou la plus éloignée des autres', { timeout: 60_000 }, () => {
    let proche = 0, loin = 0
    for (const mot of kanji) {
      const l = questionsMot(mot, mots).lectures!
      const d = l.map((x) => l.reduce((s, y) => s + ecart(x, y), 0)), min = Math.min(...d), max = Math.max(...d)
      if (d[0] === min) proche += 1 / d.filter((x) => x === min).length
      if (d[0] === max) loin += 1 / d.filter((x) => x === max).length
    }
    // Au hasard, on a juste une fois sur quatre.
    expect(proche / kanji.length).toBeLessThan(0.35)
    expect(loin / kanji.length).toBeLessThan(0.35)
  })
  it('ne demande que le sens d’un mot en kana', { timeout: 60_000 }, () => {
    for (const mot of kana) {
      const { lectures, sens } = questionsMot(mot, mots), ou = JSON.stringify([mot.id, sens])
      expect([lectures, sens.length], ou).toEqual([undefined, 4])
      const nus = sens.flatMap((x) => sensNus({ sens: [x] }))
      expect(new Set(nus).size, ou).toBe(nus.length)
    }
  })
  it('laisse les kana visibles dans la mauvaise lecture : ils ne la trahissent pas', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const motif = new RegExp(`^${mot.ecriture.replace(/[㐀-鿿々]+/g, '.+')}$`)
      if (!motif.test(mot.lecture)) continue
      for (const l of questionsMot(mot, mots).lectures!) expect(motif.test(l), `${mot.id} ${l}`).toBe(true)
    }
  })
})

describe('des mauvais sens du même genre', () => {
  const sensDe = (ecriture: string) => questionsMot(mots.find((m) => m.ecriture === ecriture)!, mots).sens
  it('propose des nombres pour un nombre, des verbes pour un verbe', () => {
    const nombres = new Set(mots.filter((m) => /^[一二三四五六七八九十百千万]+つ?$/.test(m.ecriture)).map(sensCourt))
    for (let i = 0; i < 20; i++) {
      for (const e of ['四つ', '四', '二つ']) expect(sensDe(e).filter((s) => !nombres.has(s)), e).toEqual([])
      expect(sensDe('かぶる').filter((s) => !/(er|ir|re)\b|^(s'|se |être |avoir )/.test(s))).toEqual([])
    }
  })
})

describe('mots que l’on écrit en hiragana', () => {
  const mot = (id: string) => mots.find((m) => m.id === id)!
  it('montre たくさん et non 沢山, sans changer l’identifiant qui porte la progression', () => {
    expect(mot('沢山|たくさん')).toMatchObject({ ecriture: 'たくさん', lecture: 'たくさん', enKanji: '沢山' })
    expect(mot('山|やま').ecriture).toBe('山')
  })
  it('ne demande jamais leur lecture', () => {
    for (const m of mots.filter((x) => x.ecriture === x.lecture)) expect(questionsMot(m, mots).lectures, m.id).toBeUndefined()
    expect(questionsMot(mot('御飯|ごはん'), mots).lectures![0]).toBe('ごはん')
  })
  it('ne montre pas deux cartes pour le même mot et le même sens', () => {
    const vus = mots.flatMap((m) => m.sens.map((s) => `${m.ecriture}|${m.lecture}|${s}`))
    expect(vus.length).toBe(new Set(vus).size)
  })
})

describe('à l’oreille et en leçon', () => {
  it('ne demande que le sens à l’oreille : la lecture est entendue', () => {
    const q = questionsMot(mots.find((m) => m.ecriture === '水')!, mots, { oreille: true })
    expect([q.lectures, q.sens.length]).toEqual([undefined, 4])
  })
  it('propose quatre sens différents pour chaque kanji des leçons', () => {
    const lecons: Lecon[] = JSON.parse(readFileSync('public/contenu/lecons.json', 'utf8'))
    for (const fiche of lecons.flatMap((l) => l.kanji)) {
      const c = choixKanji(fiche, lecons), nus = c.flatMap((x) => sensNus({ sens: [x] }))
      expect(c, fiche.kanji).toHaveLength(4)
      expect(c[0]).toBe(fiche.sens)
      expect(new Set(nus).size, JSON.stringify(c)).toBe(nus.length)
    }
  })
})
