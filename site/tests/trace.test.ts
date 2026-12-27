import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aRetracer, COTE, juger, kanjiARetracer, pointsDe, regulariser, type Point } from '../src/logique/trace'

const lire = (nom: string): Record<string, string[]> => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
const traits = { ...lire('traits'), ...lire('traits-mots') }
const KANJI = Object.entries(traits).map(([k, l]) => [k, l.map(pointsDe)] as const)
/** Hasard reproductible. */
const des = (graine: number) => () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648)
/** Une main humaine : tout le trait est un peu décalé, agrandi, et tremble. */
const main = (p: Point[], h: () => number, force: number): Point[] => {
  const dx = (h() - 0.5) * force, dy = (h() - 0.5) * force, z = 1 + (h() - 0.5) * 0.24
  const [ox, oy] = p[0]
  return p.map(([x, y]) => [ox + (x - ox) * z + dx + (h() - 0.5) * 3, oy + (y - oy) * z + dy + (h() - 0.5) * 3])
}

describe('traits de KanjiVG', () => {
  it('se lisent en entier et restent dans le carré', () => {
    for (const [k, l] of KANJI) for (const p of l) {
      expect(p.length, k).toBeGreaterThan(5)
      for (const [x, y] of p) expect(x >= 0 && x <= COTE && y >= 0 && y <= COTE, `${k} ${x} ${y}`).toBe(true)
    }
  })
  it('donnent des points réguliers, du début à la fin', () => {
    const p = regulariser([[0, 0], [1, 0], [46, 0]])
    expect(p).toHaveLength(24)
    p.forEach((q, i) => expect(q[0]).toBeCloseTo(2 * i))
  })
})

describe('jugement du tracé', () => {
  const part = (mode: 'modele' | 'memoire', dessin: (l: Point[][], i: number, h: () => number) => Point[], voulu: string, garder = (_l: Point[][], _i: number) => true) => {
    const h = des(7)
    let bon = 0, total = 0
    for (const [, l] of KANJI) l.forEach((_, i) => {
      if (!garder(l, i)) return
      total++
      if (juger(dessin(l, i, h), l, i, mode) === voulu) bon++
    })
    return bon / total
  }
  const long = (l: Point[][], i: number) => Math.hypot(l[i][0][0] - l[i].at(-1)![0], l[i][0][1] - l[i].at(-1)![1]) > 18

  it('accepte le trait parfait, partout', () => expect(part('modele', (l, i) => l[i], 'juste')).toBe(1))
  it('accepte une main normale', () => {
    expect(part('modele', (l, i, h) => main(l[i], h, 10), 'juste')).toBeGreaterThan(0.98)
    expect(part('memoire', (l, i, h) => main(l[i], h, 18), 'juste')).toBeGreaterThan(0.95)
  })
  it('refuse un trait fait à l’envers', () => expect(part('modele', (l, i) => [...l[i]].reverse(), 'sens', long)).toBeGreaterThan(0.97))
  it('refuse le trait suivant fait trop tôt', () => {
    const loin = (l: Point[][], i: number) => i + 1 < l.length && Math.hypot(l[i][0][0] - l[i + 1][0][0], l[i][0][1] - l[i + 1][0][1]) > 12
    expect(1 - part('modele', (l, i) => l[i + 1] ?? l[i], 'juste', loin)).toBeGreaterThan(0.97)
  })
  it('refuse un gribouillis, un point et un grand trait en diagonale', () => {
    const h = des(3)
    expect(part('memoire', () => Array.from({ length: 40 }, () => [h() * COTE, h() * COTE] as const), 'juste')).toBe(0)
    expect(part('memoire', (l, i) => [l[i][0], l[i][0]], 'juste')).toBe(0)
    expect(part('modele', () => [[0, 109], [109, 0]], 'juste')).toBeLessThan(0.02)
  })
})

describe('kanji à retracer après une erreur', () => {
  it('prend seulement le kanji confondu', () => {
    expect(kanjiARetracer('明後日', '朝後日', traits)).toEqual(['明'])
    expect(kanjiARetracer('赤い', '青い', traits)).toEqual(['赤'])
  })
  it('les prend tous sans réponse, ou si seul l’ordre changeait', () => {
    expect(kanjiARetracer('明後日', null, traits)).toEqual(['明', '後', '日'])
    expect(kanjiARetracer('会社', '社会', traits)).toEqual(['会', '社'])
  })
  it('laisse de côté le nombre ou le nom collé au mot à apprendre', () => {
    expect(aRetracer('一週間以内', { ecriture: '以内' })).toBe('以内')
    expect(aRetracer('切ります', { ecriture: '切る' })).toBe('切る')
    expect(aRetracer('赤い', undefined)).toBe('赤い')
    expect(aRetracer('会社', { ecriture: '社長' })).toBe('会社')
  })
  it('ne demande ni kana, ni deux fois le même, ni un kanji sans tracé', () => {
    expect(kanjiARetracer('人人', null, traits)).toEqual(['人'])
    expect(kanjiARetracer('きれい', null, traits)).toEqual([])
    expect(kanjiARetracer('鬱', null, traits)).toEqual([])
    expect(kanjiARetracer('時々', null, traits)).toEqual(['時'])
  })
})
