import { describe, expect, it } from 'vitest'
import { cartesDues, choisirBloc, composerBloc, type Contexte } from '../src/logique/blocs'
import { cleEcoute, cleGrammaire, cleLire, type Carte, type Etat } from '../src/logique/cartes'
import { conseiller, contexteEpreuve, EPREUVES, epreuveDuHash } from '../src/logique/epreuves'
import { causeDe, cleQuestion, idQuestion } from '../src/logique/questions'
import type { Entree, PointGrammaire, TypeBloc } from '../src/logique/types'
import { entree, JOUR, mots, question, T0 } from './outils'

const carte = (cle: string, etat: Etat = 'en_revision', due: number | null = T0 - 1000): Carte =>
  ({ cle, etat, due, intervalle: 5, rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0 })
const grammaire: PointGrammaire[] = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, titre: 'x', niveau: 5, sens: 'x', formation: 'x', explication: 'x' }))
const phrases = grammaire.map((p) => question(`f${p.id}`, { type: 'forme', lien: cleGrammaire(p.id) }))
const M = mots(100)
const ctx = ({ liste = [], ...c }: Partial<Contexte> & { liste?: Carte[] }): Contexte =>
  ({ maintenant: new Date(T0), mots: M, grammaire, questions: [], journal: [], son: true, audio: true, niveauVise: 4, ...c, cartes: new Map(liste.map((x) => [x.cle, x])) })
const test = [...'abc'].flatMap((x) => [
  question(`t:mot:${x}`, { test: true }), question(`t:gram:${x}`, { type: 'forme', test: true }),
  question(`t:lire:${x}`, { type: 'lecture', test: true }), question(`t:ecoute:${x}`, { type: 'ecoute', test: true }),
])
const dialogues = Array.from({ length: 8 }, (_, i) => question(`r${i}`, { type: 'ecoute_reponse' }))
const textes = Array.from({ length: 4 }, (_, i) => question(`l${i}`, { type: 'lecture_courte' }))
const rep = (id: string, t: number, typeBloc: TypeBloc, plus: Partial<Entree> = {}) => entree(cleQuestion(id), 'juste', t, { typeBloc, ...plus })

describe('trois épreuves', () => {
  it('range chaque carte à réviser dans une seule épreuve', () => {
    const cles = [cleLire(M[0].id), cleEcoute(M[0].id), cleGrammaire('p0')]
    const c = ctx({ liste: cles.map((x) => carte(x)) })
    expect(EPREUVES.map((e) => cartesDues(contexteEpreuve(e, c)).map((x) => x.cle))).toEqual([[cles[0]], [cles[2]], [cles[1]]])
  })
  it('coupe le test de niveau en trois', () => {
    const c = ctx({ questions: test })
    const causes = EPREUVES.map((e) => {
      const p = contexteEpreuve(e, c)
      expect(choisirBloc(p)).toBe('test')
      return [...new Set(composerBloc('test', p).map((x) => causeDe(test.find((q) => q.id === idQuestion(x.cle))!)))]
    })
    expect(causes).toEqual([['mot'], ['grammaire', 'comprehension'], ['ecoute']])
  })
  it('ne trie que des mots en vocabulaire, que des règles en grammaire, et rien en écoute', () => {
    const [v, g, e] = EPREUVES.map((x) => contexteEpreuve(x, ctx({ questions: phrases })))
    expect([v, g, e].map(choisirBloc)).toEqual(['tri', 'tri', null])
    expect(composerBloc('tri', v).every((x) => x.cle.startsWith('mot:'))).toBe(true)
    expect(composerBloc('tri', g).map((x) => x.cle)).toEqual(grammaire.slice(0, 10).map((p) => cleGrammaire(p.id)))
  })
  it('met les textes avec la grammaire et les dialogues dans l’écoute', () => {
    const c = ctx({ mots: [], grammaire: [], questions: [...dialogues, ...textes] })
    expect(EPREUVES.map((e) => choisirBloc(contexteEpreuve(e, c)))).toEqual([null, 'lecture', 'ecoute'])
  })
  it('alterne d’après ce qui a été fait dans l’épreuve, pas ailleurs', () => {
    const c = ctx({ questions: test, journal: [rep('t:mot:a', T0 - 2000, 'test'), rep('t:ecoute:a', T0 - 1000, 'test')] })
    // Le vocabulaire vient de faire du test : il passe au tri. La grammaire n'a encore rien fait.
    expect(choisirBloc(contexteEpreuve('vocabulaire', c))).toBe('tri')
    expect(choisirBloc(contexteEpreuve('grammaire', c))).toBe('test')
  })
  it('lit l’épreuve dans l’adresse, sans la confondre avec une série d’erreurs', () => {
    expect(EPREUVES.map((e) => epreuveDuHash(`#/bloc/partie/${e}`))).toEqual(EPREUVES)
    for (const h of ['#/bloc', '#/bloc/grammaire', '#/bloc/ecoute', '#/bloc/partie/x']) expect(epreuveDuHash(h)).toBeNull()
  })
})

describe('épreuve conseillée', () => {
  const questions = [...dialogues, ...textes]
  const vocab = (n: number, t: number) => Array.from({ length: n }, (_, i) => entree(cleLire(M[i].id), 'su', t))
  it('commence par la première, sans raison particulière', () => {
    expect(conseiller(ctx({ questions }))).toEqual({ epreuve: 'vocabulaire', raison: null })
  })
  it('conseille la moins travaillée des 7 derniers jours', () => {
    const journal = [...vocab(3, T0 - JOUR), rep('l0', T0 - JOUR, 'lecture'), rep('r0', T0 - 9 * JOUR, 'ecoute')]
    expect(conseiller(ctx({ questions, journal }))).toEqual({ epreuve: 'ecoute', raison: 'peu_travaillee' })
  })
  it('fait passer d’abord plus de 60 révisions en attente', () => {
    const liste = M.slice(0, 61).map((m) => carte(cleLire(m.id)))
    const journal = vocab(3, T0 - JOUR)
    expect(conseiller(ctx({ questions, journal, liste }))).toEqual({ epreuve: 'vocabulaire', raison: 'retard' })
    expect(conseiller(ctx({ questions, journal, liste: liste.slice(1) }))?.epreuve).not.toBe('vocabulaire')
  })
  it('conseille la moins avancée, même si elle est la plus travaillée', () => {
    const q = (type: 'contexte' | 'forme' | 'lecture_courte' | 'ecoute_reponse') => Array.from({ length: 45 }, (_, i) => question(`${type}${i}`, { type }))
    const tout = [...q('contexte'), ...q('forme'), ...q('lecture_courte'), ...q('ecoute_reponse')]
    // Tout est réussi il y a longtemps, sauf la lecture, ratée hier.
    const journal = tout.slice(0, 180).map((x) => x.type === 'lecture_courte'
      ? entree(cleQuestion(x.id), 'faux', T0 - JOUR, { typeBloc: 'lecture' })
      : rep(x.id, T0 - 20 * JOUR, 'questions'))
    expect(conseiller(ctx({ questions: tout, journal }))).toEqual({ epreuve: 'grammaire', raison: 'moins_avancee' })
  })
  describe('après le test de niveau', () => {
    const epreuve = { mot: 'vocabulaire', gram: 'grammaire', lire: 'grammaire', ecoute: 'ecoute' } as const
    /** Un test fini, où une seule partie est ratée. `blocs` : en combien de fois chaque partie a été faite. */
    const fini = (ratee: string, blocs: (id: string, i: number) => string = () => 'test') => test.map((q, i) =>
      entree(cleQuestion(q.id), q.id.split(':')[1] === ratee ? 'faux' : 'juste', T0 - JOUR + i, { typeBloc: 'test', bloc: blocs(q.id, i) }))
    const tout = [...questions, ...test]
    it.each(Object.entries(epreuve))('conseille la partie ratée : %s', (ratee, attendue) => {
      expect(conseiller(ctx({ questions: tout, journal: fini(ratee) }))).toEqual({ epreuve: attendue, raison: 'moins_avancee' })
    })
    it('ne dépend pas du nombre de fois où le test a été repris', () => {
      const journal = fini('mot', (id, i) => (id.startsWith('t:mot') ? `test${i}` : 'test'))
      expect(conseiller(ctx({ questions: tout, journal }))?.epreuve).toBe('vocabulaire')
    })
    it('passe à une autre partie une fois celle-ci travaillée', () => {
      const journal = [...fini('gram'), rep('l0', T0 - 1000, 'lecture', { bloc: 'apres' })]
      expect(conseiller(ctx({ questions: tout, journal }))?.epreuve).not.toBe('grammaire')
    })
    it('attend la fin du test pour juger', () => {
      const journal = fini('mot').filter((e) => e.element.includes('t:mot'))
      expect(conseiller(ctx({ questions: tout, journal }))).toEqual({ epreuve: 'grammaire', raison: 'peu_travaillee' })
    })
  })
  it('ne conseille jamais une épreuve où il n’y a rien à faire', () => {
    expect(conseiller(ctx({ mots: [], grammaire: [], questions: dialogues }))?.epreuve).toBe('ecoute')
    expect(conseiller(ctx({ mots: [], grammaire: [], questions: dialogues, audio: false, son: false }))).toBeNull()
  })
})
