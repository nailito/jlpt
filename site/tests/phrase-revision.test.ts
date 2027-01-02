import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { revisions } from '../src/donnees/lexique-grammaire.json'
import { phrasesDe } from '../src/logique/blocs'
import { cleGrammaire } from '../src/logique/cartes'
import { choisirPhraseRevision } from '../src/logique/phrase-revision'
import type { Mot, PointGrammaire, Question } from '../src/logique/types'
import { cleLecon, type Lecon } from '../src/logique/lecons'
import { sensAppris } from '../src/logique/sens-appris'
import { entree, question, T0 } from './outils'

const lire = <T>(nom: string): T => JSON.parse(readFileSync(new URL(`../public/contenu/${nom}.json`, import.meta.url), 'utf8')) as T
const questions = lire<Question[]>('questions')
const regles = lire<PointGrammaire[]>('grammaire').map((g) => ({ id: g.id, phrases: phrasesDe(cleGrammaire(g.id), questions) })).filter((r) => r.phrases.length)
const index: Record<string, string[]> = revisions
const phrasesDeLaRegle = (id: string) => regles.find((r) => r.id === id)!.phrases

/** Toutes les phrases que le hasard peut donner. */
const possibles = (phrases: Question[], appris: Iterable<string> = []) => {
  const mots = new Set(appris)
  return [...new Set(Array.from({ length: 60 }, (_, i) => choisirPhraseRevision(phrases, mots, () => i / 60).id))].sort()
}

describe('avec les vraies phrases de keigo-humble', () => {
  const phrases = phrasesDeLaRegle('keigo-humble')

  it('prend la phrase ご連絡 quand ses trois mots sont appris, et pas celle où il en manque un', () => {
    expect(index['forme:keigo-humble:3']).toEqual(['明日|あした', '私|わたし', '連絡|れんらく'])
    const autres = phrases.filter((q) => q.id !== 'forme:keigo-humble:1')
    expect(possibles(autres, ['明日|あした', '私|わたし', '連絡|れんらく'])).toEqual(['forme:keigo-humble:3'])
    // Sans 連絡, il manque un mot à cette phrase : la phrase des bagages passe devant.
    expect(possibles(autres, ['明日|あした', '私|わたし', 'その|その', '荷物|にもつ'])).toEqual(['forme:keigo-humble:0'])
  })

  it('réintroduit ご連絡 après la leçon de kanji qui enseigne le mot, même en révisant le N4', () => {
    const catalogue = { mots: lire<Mot[]>('mots'), questions, lecons: lire<Lecon[]>('lecons'), acquis: 5 as const }
    const avant = sensAppris({ ...catalogue, journal: [] })
    const fin = entree(cleLecon('n3-102'), 'termine', T0, { typeBloc: 'nouveaux' })
    const apres = sensAppris({ ...catalogue, journal: [fin] })
    expect(possibles(phrases, avant)).not.toContain('forme:keigo-humble:3')
    expect(possibles(phrases, apres)).toContain('forme:keigo-humble:3')
  })

  it('compte les mots qui manquent, pas les mots connus', () => {
    // はじめまして。私は田中と… n'a qu'un mot à connaître. Celle des bagages en a deux d'appris, mais il lui en manque encore un.
    expect(possibles(phrases)).toEqual(['forme:keigo-humble:1'])
    expect(possibles(phrases.filter((q) => q.id !== 'forme:keigo-humble:1'), ['私|わたし', 'その|その'])).toEqual(['forme:keigo-humble:0'])
  })

  it('varie entre toutes les phrases à égalité, et seulement elles', () => {
    expect(possibles(phrases, ['私|わたし', '明日|あした', '連絡|れんらく'])).toEqual(['forme:keigo-humble:1', 'forme:keigo-humble:3'])
    expect(possibles(phrases, phrases.flatMap((q) => index[q.id]))).toEqual(phrases.map((q) => q.id).sort())
  })

  it('tire chaque phrase à égalité aussi souvent que les autres', () => {
    const appris = new Set(phrases.flatMap((q) => index[q.id])), compte = new Map<string, number>()
    for (let i = 0; i < 400; i++) {
      const { id } = choisirPhraseRevision(phrases, appris, () => i / 400)
      compte.set(id, (compte.get(id) ?? 0) + 1)
    }
    expect([...compte.values()]).toEqual(phrases.map(() => 400 / phrases.length))
  })
})

describe('quand le vocabulaire d’une phrase n’est pas connu', () => {
  const absente = question('forme:absente:0'), indexee = phrasesDeLaRegle('keigo-humble')[0]

  it('ne préfère pas une phrase absente de l’index, même si l’autre n’a que des mots inconnus', () => {
    expect(possibles([absente, indexee])).toEqual([indexee.id])
    // Un identifiant qui porte le nom d'une propriété d'objet reste absent de l'index.
    expect(possibles([question('constructor'), indexee])).toEqual([indexee.id])
  })

  it('ne préfère pas une phrase sans mot identifié', () => {
    for (const id of ['forme-te', 'ta-koto-ga-aru', 'hodo-nai', 'nanka-nante']) {
      const phrases = phrasesDeLaRegle(id), vide = phrases.find((q) => !index[q.id].length)!
      expect(vide, id).toBeDefined()
      expect(possibles(phrases), id).not.toContain(vide.id)
      expect(possibles(phrases, phrases.flatMap(q => index[q.id])), id).toContain(vide.id)
    }
  })

  it('tire au hasard parmi toutes si aucune n’est exploitable', () => {
    const vide = questions.find((q) => q.id === 'forme:forme-te:1')!
    expect(possibles([absente, vide, question('forme:absente:1')])).toEqual(['forme:absente:0', 'forme:absente:1', 'forme:forme-te:1'])
  })

  it('refuse une liste vide', () => {
    expect(() => choisirPhraseRevision([], new Set())).toThrow('Aucune phrase à choisir')
  })
})

describe('sur les 176 règles', () => {
  it('donne toujours une phrase de la règle, au plus petit nombre de mots inconnus', () => {
    expect(regles).toHaveLength(176)
    const tous = [...new Set(Object.values(index).flat())]
    for (const appris of [[], tous.filter((_, i) => i % 2), tous.filter((_, i) => i % 3 === 0), tous]) {
      const mots = new Set(appris), manque = (q: Question) => index[q.id].filter((m) => !mots.has(m)).length
      for (const { id, phrases } of regles) {
        const utiles = phrases.filter((q) => index[q.id].length), minimum = Math.min(...utiles.map(manque))
        const attendues = utiles.every(q => manque(q) === 0) ? phrases : utiles.filter(q => manque(q) === minimum)
        expect(possibles(phrases, appris), id).toEqual(attendues.map(q => q.id).sort())
      }
    }
  })

  it('rend la question d’origine, sans rien modifier', () => {
    const avant = JSON.stringify(regles)
    for (const { phrases } of regles) expect(phrases).toContain(choisirPhraseRevision(Object.freeze([...phrases]) as Question[], new Set()))
    expect(JSON.stringify(regles)).toBe(avant)
  })
})
