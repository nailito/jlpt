import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { lireReglages } from '../src/logique/entree'
import { dejaAcquis, lectureDonnee } from '../src/logique/niveaux'
import type { Mot } from '../src/logique/types'

const base = { niveauVise: 'N3', objectif: 2, dateExamen: '2027-07-04', modifieLe: '2026-12-26T10:00:00.000Z' }

it('lit les anciens réglages, et laisse le niveau qu’on y déclarait', () => {
  expect(lireReglages(base)).toEqual(base)
  expect(lireReglages({ ...base, acquis: 'N4' })).toEqual(base)
})
it('lit le réglage « Retracer les kanji ratés »', () => {
  expect(lireReglages({ ...base, retracer: false })).toEqual({ ...base, retracer: false })
  // Activé par défaut : seul le refus se garde.
  for (const retracer of [true, undefined]) expect(lireReglages({ ...base, retracer })).not.toHaveProperty('retracer')
  expect(lireReglages({ ...base, retracer: 'oui' })).toBeNull()
})
it('le N4 acquis comprend le N5', () => {
  expect(([5, 4, 3] as const).map((n) => dejaAcquis(n, 4))).toEqual([true, true, false])
  expect(([5, 4, 3] as const).map((n) => dejaAcquis(n, 5))).toEqual([true, false, false])
  expect(dejaAcquis(5, undefined)).toBe(false)
})
it('accepte les niveaux du site comme objectif, pas ceux à venir', () => {
  for (const niveauVise of ['N5', 'N4', 'N3']) expect(lireReglages({ ...base, niveauVise })!.niveauVise).toBe(niveauVise)
  for (const niveauVise of ['N2', 'N1']) expect(lireReglages({ ...base, niveauVise })).toBeNull()
})
it('montre la lecture d’un mot N4 ou N3 seulement si un de ses kanji est trop dur pour l’examen', () => {
  const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
  const donnee = (id: string) => lectureDonnee(mots.find((m) => m.id === id)!, 3)
  for (const id of ['挨拶|あいさつ', '雰囲気|ふんいき']) expect(donnee(id), id).toBe(true)
  for (const id of ['訓練|くんれん', '港|みなと', '税金|ぜいきん']) expect(donnee(id), id).toBe(false)
})
it('écrit en hiragana les mots qu’on écrit rarement en kanji', () => {
  const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
  expect(['良い|よい', '済ませる|すませる', '一層|いっそう'].map((id) => mots.find((m) => m.id === id)!.ecriture)).toEqual(['よい', 'すませる', 'いっそう'])
})
