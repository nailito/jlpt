import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { nomVoix } from '../src/logique/voix'
import type { Mot } from '../src/logique/types'

it('chaque mot a son fichier de voix, à lui seul', () => {
  const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
  const noms = mots.map((m) => `${nomVoix(m.id)}.mp3`)
  expect(new Set(noms).size).toBe(mots.length)
  expect(noms.sort()).toEqual(readdirSync('public/contenu/voix').filter((f) => f.endsWith('.mp3')).sort())
})
