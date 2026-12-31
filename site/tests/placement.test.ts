import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleLecon, composerQuiz, marquerSues, prochaineLecon, type Lecon } from '../src/logique/lecons'
import { composerExercices, type ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { leconsAPlacer, placementUtile, placerGrammaire, placerKanji } from '../src/logique/placement'
import type { LigneTest } from '../src/logique/questions'
import type { Mot, Question, Resultat } from '../src/logique/types'
import { entree, T0 } from './outils'

const lire = <T,>(n: string): T => JSON.parse(readFileSync(`public/contenu/${n}.json`, 'utf8'))
const lecons = lire<Lecon[]>('lecons'), grammaire = lire<ContenuGrammaire>('lecons-grammaire').lecons
const parId = new Map(lire<Mot[]>('mots').map((m) => [m.id, m])), questions = lire<Question[]>('questions')
const marque = (id: string, resultat: Resultat, t = T0) => entree(cleLecon(id), resultat, t, { typeBloc: 'nouveaux' })

describe('questions du placement', () => {
  it('pose deux questions différentes sur chaque leçon de kanji, quel que soit le niveau visé', { timeout: 60_000 }, () => {
    for (const vise of [5, 4, 3] as const) for (const l of lecons) {
      const q = placerKanji(composerQuiz(l, lecons, parId, vise))
      expect(q, l.id).toHaveLength(2)
      expect(q[0].mot.id === q[1].mot.id && q[0].type === q[1].type, l.id).toBe(false)
    }
  })
  it('pose deux exercices rapides sur chaque leçon de grammaire, sur deux règles quand il y en a deux', () => {
    for (const l of grammaire) {
      const e = placerGrammaire(composerExercices(l, questions))
      expect(e, l.id).toHaveLength(2)
      expect(e.some((x) => x.type === 'ordre')).toBe(false)
      if (l.regles.length > 1) expect(e[0].regle, l.id).not.toBe(e[1].regle)
    }
  })
})

describe('leçons à placer', () => {
  it('reprend où on s’est arrêté : ni les sues, ni les ratées, ni les faites', () => {
    const journal = [marque('n5-1', 'connu'), marque('n5-2', 'a_apprendre'), marque('n5-3', 'termine')]
    expect(leconsAPlacer(lecons, journal, 5)[0].id).toBe('n5-4')
    expect(leconsAPlacer(lecons, journal, 5)).toHaveLength(lecons.filter((l) => l.niveau === 5).length - 3)
  })
  it('puis propose les leçons ratées dans l’ordre, avant le niveau suivant', () => {
    const n5 = lecons.filter((l) => l.niveau === 5), ratees = ['n5-3', 'n5-7']
    const journal = n5.map((l, i) => marque(l.id, ratees.includes(l.id) ? 'a_apprendre' : 'connu', T0 + i))
    expect(prochaineLecon(lecons, journal)?.id).toBe('n5-3')
    expect(prochaineLecon(lecons, [...journal, marque('n5-3', 'termine', T0 + 99)])?.id).toBe('n5-7')
    expect(prochaineLecon(lecons, [...journal, ...ratees.map((id) => marque(id, 'termine', T0 + 99))])?.id).toBe('n4-1')
  })
  it('après un placement arrêté en route, passe aux leçons pas encore vérifiées', () => {
    const journal = marquerSues(lecons.slice(0, 4), new Map(), 'b').map((e) => entree(e.element, e.resultat, T0, e))
    expect(prochaineLecon(lecons, journal)?.id).toBe('n5-5')
  })
})

describe('quand le proposer', () => {
  const l = (niveau: 5 | 4 | 3, justes: number, competence: LigneTest['competence'] = 'vocabulaire', faites = 4): LigneTest => ({ niveau, competence, justes, faites, total: 4 })
  it('seulement pour un niveau solide au test', () => {
    expect(placementUtile('kanji', 5, [l(5, 4)])).toBe(true)
    expect(placementUtile('kanji', 5, [l(5, 1)])).toBe(false)
    expect(placementUtile('kanji', 5, [])).toBe(false)
    expect(placementUtile('kanji', 5, [l(5, 2, 'vocabulaire', 2)])).toBe(false)
    expect(placementUtile('kanji', 4, [l(5, 4), l(4, 1)])).toBe(false)
    expect(placementUtile('kanji', 5, [l(4, 4), l(3, 1)])).toBe(true)
  })
  it('chaque sorte de leçon regarde sa partie du test', () => {
    const lignes = [l(5, 4), l(5, 0, 'grammaire')]
    expect(placementUtile('kanji', 5, lignes)).toBe(true)
    expect(placementUtile('grammaire', 5, lignes)).toBe(false)
  })
})
