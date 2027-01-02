import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleEcoute, cleGrammaire, cleLire } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { cleLecon, marquerSues, motsDe, type Lecon } from '../src/logique/lecons'
import { cleQuestion, cleSaisie, effets } from '../src/logique/questions'
import { sensAppris } from '../src/logique/sens-appris'
import { ecrireSignalement } from '../src/logique/signalement'
import type { Entree, Mot, Question, TypeQuestion } from '../src/logique/types'
import { entree, JOUR, T0 } from './outils'

const lire = <T,>(n: string): T => JSON.parse(readFileSync(`public/contenu/${n}.json`, 'utf8'))
const mots = lire<Mot[]>('mots'), questions = lire<Question[]>('questions'), lecons = lire<Lecon[]>('lecons')
const MOT = '予約|よやく'
const appris = (journal: Entree[], plus: Partial<Parameters<typeof sensAppris>[0]> = {}) => {
  // Chaque ligne doit pouvoir exister dans un vrai journal.
  for (const e of journal) expect(lireEntree(e)).toEqual(e)
  return [...sensAppris({ journal, mots, questions, ...plus })]
}
const du = (type: TypeQuestion) => questions.find((q) => q.type === type && q.lien === cleLire(MOT))!
const lecon = lecons.find((l) => l.id === 'n4-1')!
const surLecon = (resultat: 'termine' | 'connu' | 'a_apprendre', t = T0, id = lecon.id) => entree(cleLecon(id), resultat, t, { typeBloc: 'nouveaux' })
const tries = (l: string[]) => [...l].sort()

describe('cartes', () => {
  it('compte une carte réussie en révision, en leçon, au tri ou à l’oreille', () => {
    expect(appris([])).toEqual([])
    expect(appris([entree(cleLire(MOT), 'su', T0)])).toEqual([MOT])
    expect(appris([entree(cleLire(MOT), 'su', T0, { typeBloc: 'nouveaux' })])).toEqual([MOT])
    expect(appris([entree(cleLire(MOT), 'connu', T0)])).toEqual([MOT])
    expect(appris([entree(cleEcoute(MOT), 'su', T0)])).toEqual([MOT])
  })
  it('garde une réussite malgré une erreur ensuite, quel que soit l’ordre des lignes', () => {
    const l = [entree(cleLire(MOT), 'su', T0), entree(cleLire(MOT), 'rate', T0 + JOUR), entree(cleEcoute(MOT), 'rate', T0 + 2 * JOUR)]
    expect(appris(l)).toEqual([MOT])
    expect(appris([...l].reverse())).toEqual([MOT])
  })
  it('ne compte ni une faute, ni un mot à apprendre, ni une note que la personne se donnait', () => {
    for (const r of ['rate', 'a_apprendre', 'difficile'] as const) expect(appris([entree(cleLire(MOT), r, T0)])).toEqual([])
  })
  it('ne compte pas la lecture écrite, même juste quand le sens est raté', () => {
    expect(appris([entree(cleSaisie(MOT), 'juste', T0)])).toEqual([])
    expect(appris([entree(cleLire(MOT), 'rate', T0), entree(cleSaisie(MOT), 'juste', T0)])).toEqual([])
  })
  it('ignore les règles, les signalements, les fins de bloc et les mots retirés du catalogue', () => {
    expect(appris([
      entree(cleGrammaire('wa-desu'), 'su', T0), entree('', 'termine', T0), entree(cleLire('retiré|retiré'), 'su', T0),
      entree(ecrireSignalement({ cle: cleLire(MOT), choisi: 'réservation', choix: ['réservation'] }), 'signale', T0),
      entree(cleQuestion(du('contexte').id), 'signale', T0),
    ])).toEqual([])
  })
})

describe('questions', () => {
  const repondre = (q: Question, juste: boolean, typeBloc: 'questions' | 'test' | 'ecoute' = 'questions') =>
    effets(typeBloc, q, juste).map((x) => entree(x.element, x.resultat, T0, { typeBloc }))
  it.each(['contexte', 'paraphrase', 'usage'] as const)('compte le mot visé par un exercice de sens : %s', (type) => {
    const q = questions.find((x) => x.type === type && x.lien)!
    expect(appris(repondre(q, true))).toEqual([q.lien!.slice(4)])
    expect(appris(repondre(q, false))).toEqual([])
  })
  it.each(['lecture_kanji', 'orthographe'] as const)('ne compte pas un exercice de forme : %s', (type) => {
    expect(appris(repondre(questions.find((x) => x.type === type && x.lien)!, true))).toEqual([])
  })
  it('compte aussi le test de niveau et l’examen blanc', () => {
    for (const q of [questions.find((x) => x.test && x.type === 'contexte' && x.lien)!, questions.find((x) => x.examen && x.type === 'usage')!]) {
      expect(appris(repondre(q, true, 'test'))).toEqual([q.lien!.slice(4)])
    }
  })
  it('ne compte pas les mots accessoires : ni ceux de la phrase, ni ceux d’une règle ou d’un dialogue', () => {
    expect(du('contexte').phrase).toContain('レストラン')
    expect(appris(repondre(du('contexte'), true))).toEqual([MOT])
    for (const type of ['forme', 'ordre', 'texte_trous', 'ecoute_reponse', 'ecoute_dictee', 'lecture_courte'] as const) {
      expect(appris(repondre(questions.find((x) => x.type === type)!, true, 'ecoute'))).toEqual([])
    }
  })
  it('ignore une question inconnue', () => expect(appris([entree('q:disparue', 'juste', T0)])).toEqual([]))
})

describe('leçons de kanji et niveau du test', () => {
  it('valide les mots d’une leçon finie ou déjà sue, si les leçons sont fournies', () => {
    for (const r of ['termine', 'connu'] as const) {
      expect(tries(appris([surLecon(r)], { lecons }))).toEqual(tries(motsDe(lecon)))
      expect(appris([surLecon(r)])).toEqual([])
    }
  })
  it('valide aussi, dans une leçon sautée, les mots qui avaient déjà une carte', () => {
    const [deja] = motsDe(lecon)
    const lignes = marquerSues([lecon], new Map([[cleLire(deja), {} as never]]), entree('', 'termine', T0).bloc)
    const journal = [entree(cleLire(deja), 'rate', T0 - JOUR), ...lignes.map((x) => entree(x.element, x.resultat, T0, x))]
    expect(tries(appris(journal, { lecons }))).toEqual(tries(motsDe(lecon)))
    // Sans les leçons, rien ne dit que ces mots ont été demandés un par un.
    expect(appris(journal)).toEqual([])
  })
  it('suit l’état de la leçon : remise à faire, elle ne compte plus, sauf si elle a été finie', () => {
    expect(appris([surLecon('a_apprendre')], { lecons })).toEqual([])
    expect(appris([surLecon('connu'), surLecon('a_apprendre', T0 + JOUR)], { lecons })).toEqual([])
    expect(appris([surLecon('termine'), surLecon('a_apprendre', T0 + JOUR)], { lecons })).toHaveLength(motsDe(lecon).length)
  })
  it('ne compte pas une leçon de grammaire', () => {
    expect(appris([entree(cleLecon('g5-1'), 'termine', T0, { typeBloc: 'grammaire' })], { lecons })).toEqual([])
  })
  it('compte tous les mots du niveau montré par le test, le N4 comprenant le N5', () => {
    const ids = (garder: (m: Mot) => boolean) => mots.filter(garder).map((m) => m.id)
    expect(appris([], { acquis: 5 })).toEqual(ids((m) => m.niveau === 5))
    expect(appris([], { acquis: 4 })).toEqual(ids((m) => m.niveau >= 4))
  })
})

describe('calcul', () => {
  it('ne modifie pas le journal et voit une ligne ajoutée au même tableau', () => {
    const journal = [entree(cleLire(MOT), 'rate', T0)]
    Object.freeze(journal[0])
    expect(appris(journal)).toEqual([])
    const copie = structuredClone(journal)
    sensAppris({ journal: Object.freeze(journal) as Entree[], mots, questions, lecons })
    expect(journal).toEqual(copie)
    const vivant = [...journal]
    expect(appris(vivant)).toEqual([])
    vivant.push(entree(cleLire(MOT), 'su', T0 + JOUR))
    expect(appris(vivant)).toEqual([MOT])
  })
})
