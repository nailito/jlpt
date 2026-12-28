import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Mot } from '../src/logique/types'

const mots: Mot[] = JSON.parse(readFileSync(new URL('../public/contenu/mots.json', import.meta.url), 'utf8'))

it('relie les kanji au sens de chaque mot qui en a au moins deux', () => {
  for (const m of mots) {
    const kanji = m.ecriture.match(/[㐀-鿿々]/g) ?? []
    expect(!!m.pourquoi, m.id).toBe(kanji.length > 1)
    for (const k of m.pourquoi ? kanji : []) expect(m.pourquoi, m.id).toContain(k)
  }
})
it('ne confond pas les deux lectures de 一日 et de 方々', () => {
  for (const e of ['一日', '方々']) expect(new Set(mots.filter((m) => m.ecriture === e).map((m) => m.pourquoi)).size).toBe(2)
})
