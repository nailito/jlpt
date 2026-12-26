import { describe, expect, it } from 'vitest'
import { choisirBloc, composerBloc, dureeMax, type Contexte } from '../src/logique/blocs'
import type { Carte } from '../src/logique/cartes'
import { choisirTextes, cleQuestion, composerSerie, SERIE, suisJePret } from '../src/logique/questions'
import { lireEntree } from '../src/logique/entree'
import type { Entree, Question, TypeBloc, TypeQuestion } from '../src/logique/types'
import { entree, JOUR, question, T0 } from './outils'

const ctx = (c: Partial<Contexte>): Contexte =>
  ({ maintenant: new Date(T0), mots: [], grammaire: [], questions: [], journal: [], son: true, audio: true, niveauVise: 4, cartes: new Map<string, Carte>(), ...c })
const rep = (id: string, juste: boolean, t: number, typeBloc: TypeBloc = 'lecture', plus: Partial<Entree> = {}) => entree(cleQuestion(id), juste ? 'juste' : 'faux', t, { typeBloc, ...plus })
const texte = (type: TypeQuestion, nom: string, n: number) => Array.from({ length: n }, (_, i) => question(`${type}:${nom}:${i}`, { type, groupe: `${type}:${nom}` }))
const ids = (l: Question[]) => l.map((q) => q.id)
const types = (l: Question[]) => [...new Set(l.map((q) => q.type))]

describe('bloc de lecture', () => {
  const questions = [...'abc'].flatMap((n) => [...texte('lecture_moyenne', n, 3), ...texte('lecture_courte', n, 1)])
  const courts = questions.filter((q) => q.type === 'lecture_courte')
  const moyens = questions.filter((q) => q.type === 'lecture_moyenne')

  it('donne deux textes courts, ou un texte long avec toutes ses questions dans l’ordre', () => {
    expect(choisirTextes('lecture', ctx({ questions: courts }))).toHaveLength(2)
    const l = choisirTextes('lecture', ctx({ questions: moyens }))
    expect(l.map((q) => q.id.slice(-1))).toEqual(['0', '1', '2'])
    expect(new Set(l.map((q) => q.groupe)).size).toBe(1)
  })
  it('après un arrêt, finit le texte commencé sans reposer les questions du jour', () => {
    const premier = choisirTextes('lecture', ctx({ questions: moyens }))
    const journal = [rep(premier[0].id, true, T0 - 1000)]
    const possibles = choisirTextes('lecture', ctx({ questions: premier, journal }))
    expect(ids(possibles)).toEqual(ids(premier.slice(1)))
    expect(ids(choisirTextes('lecture', ctx({ questions: moyens, journal })))).not.toContain(premier[0].id)
  })
  it('garde le texte quand une de ses questions est signalée', () => {
    const journal = [entree('q:lecture_moyenne:a:1', 'signale', T0 - JOUR, { typeBloc: 'lecture' })]
    expect(ids(choisirTextes('lecture', ctx({ questions: texte('lecture_moyenne', 'a', 3), journal })))).toEqual(['lecture_moyenne:a:0', 'lecture_moyenne:a:2'])
  })
  it('commence par un type jamais vu, puis ne reprend pas le type du bloc précédent', () => {
    expect(types(choisirTextes('lecture', ctx({ questions, journal: [rep('lecture_moyenne:a:0', false, T0 - 3 * JOUR)] })))).toEqual(['lecture_courte'])
    const journal = [rep('lecture_courte:a:0', true, T0 - 3 * JOUR), rep('lecture_moyenne:a:0', false, T0 - 2 * JOUR)]
    expect(types(choisirTextes('lecture', ctx({ questions, journal })))).toEqual(['lecture_courte'])
    expect(types(choisirTextes('lecture', ctx({ questions: moyens, journal })))).toEqual(['lecture_moyenne'])
  })
  it('prend d’abord les textes jamais lus', () => {
    const journal = [rep('lecture_courte:a:0', true, T0 - 9 * JOUR), rep('lecture_courte:b:0', true, T0 - 5 * JOUR)]
    expect(ids(choisirTextes('lecture', ctx({ questions: courts, journal })))).toEqual(['lecture_courte:c:0', 'lecture_courte:a:0'])
  })
  it('attend la partie lecture du test de niveau, pas le reste', () => {
    const test = [question('test:l', { type: 'lecture', test: true }), question('test:e', { type: 'ecoute', test: true })]
    expect(choisirTextes('lecture', ctx({ questions: [...courts, ...test] }))).toEqual([])
    expect(choisirTextes('lecture', ctx({ questions: [...courts, ...test], journal: [rep('test:l', true, T0 - JOUR, 'test')] }))).toHaveLength(2)
  })
})

describe('bloc d’écoute', () => {
  const questions = [...Array.from({ length: 8 }, (_, i) => question(`r${i}`, { type: 'ecoute_reponse' })), ...Array.from({ length: 4 }, (_, i) => question(`t${i}`, { type: 'ecoute_tache' }))]
  it('donne deux dialogues ou cinq phrases courtes', () => {
    expect(choisirTextes('ecoute', ctx({ questions: questions.slice(0, 8) }))).toHaveLength(5)
    expect(choisirTextes('ecoute', ctx({ questions: questions.slice(8) }))).toHaveLength(2)
  })
  it('disparaît sans le son, séries d’erreurs comprises', () => {
    expect(choisirBloc(ctx({ questions }))).toBe('ecoute')
    expect(choisirBloc(ctx({ questions, audio: false }))).toBeNull()
    const journal = [rep('r0', false, T0 - JOUR, 'ecoute')]
    expect(composerSerie('ecoute', ctx({ questions, journal }))).toHaveLength(1)
    expect(composerSerie('ecoute', ctx({ questions, journal, audio: false }))).toEqual([])
  })
  it('ne reprend pas les questions sans carte liée dans un bloc Questions', () => {
    expect(composerBloc('questions', ctx({ questions }))).toEqual([])
  })
  it('laisse le temps de lire et d’écouter', () => expect([dureeMax('lecture'), dureeMax('ecoute')]).toEqual([300_000, 300_000]))
  it('fait des séries d’erreurs plus courtes quand il y a un texte', () => {
    const q = Array.from({ length: 9 }, (_, i) => question(`l${i}`, { type: 'lecture_courte' }))
    expect(composerSerie('comprehension', ctx({ questions: q, journal: q.map((x) => rep(x.id, false, T0 - JOUR)) }))).toHaveLength(SERIE.comprehension)
  })
  it('entre dans le journal', () => {
    for (const t of ['lecture', 'ecoute'] as const) expect(lireEntree(rep('a', true, T0, t))).not.toBeNull()
  })
})

describe('suis-je prêt ?', () => {
  const PARTIES: [TypeQuestion, string][] = [['usage', 'vocabulaire'], ['texte_trous', 'grammaire'], ['lecture_info', 'lecture'], ['ecoute_points', 'ecoute']]
  const questions = PARTIES.flatMap(([type]) => Array.from({ length: 50 }, (_, i) => question(`${type}-${i}`, { type })))
  const serie = (type: string, n: number, justes: number, t = T0) => Array.from({ length: n }, (_, i) => rep(`${type}-${i}`, i < justes, t + i))
  const etat = (journal: Entree[], partie: string, q = questions) => suisJePret(q, journal, 4).parties.find((p) => p.competence === partie)!

  it('suit les seuils sur 40 réponses', () => {
    expect(etat(serie('usage', 39, 39), 'vocabulaire')).toMatchObject({ etat: 'trop_tot', reponses: 39 })
    expect(etat(serie('usage', 40, 19), 'vocabulaire').etat).toBe('trop_tot')
    expect(etat(serie('usage', 40, 20), 'vocabulaire').etat).toBe('fragile')
    expect(etat(serie('usage', 40, 27), 'vocabulaire').etat).toBe('fragile')
    expect(etat(serie('usage', 40, 28), 'vocabulaire').etat).toBe('pret')
  })
  it('ne regarde que les 40 dernières réponses', () => {
    const journal = [...Array.from({ length: 10 }, (_, i) => rep(`usage-${40 + i}`, false, T0 - JOUR + i)), ...serie('usage', 40, 40)]
    expect(etat(journal, 'vocabulaire')).toMatchObject({ etat: 'pret', reponses: 40, justes: 40 })
  })
  it('l’état global est celui de la partie la plus faible', () => {
    const trois = ['usage', 'texte_trous', 'lecture_info'].flatMap((t) => serie(t, 40, 40))
    expect(suisJePret(questions, trois, 4).global).toBe('trop_tot')
    expect(suisJePret(questions, [...trois, ...serie('ecoute_points', 40, 25)], 4).global).toBe('fragile')
    expect(suisJePret(questions, [...trois, ...serie('ecoute_points', 40, 40)], 4).global).toBe('pret')
  })
  it('refaire les mêmes questions ne compte pas avant 30 jours', () => {
    const dix = serie('usage', 10, 0)
    const encore = (jours: number) => Array.from({ length: 10 }, (_, i) => rep(`usage-${i}`, true, T0 + jours * JOUR + i))
    expect(etat([...dix, ...encore(2), ...encore(4), ...encore(6)], 'vocabulaire')).toMatchObject({ reponses: 10, justes: 0 })
    expect(etat([...dix, ...encore(31)], 'vocabulaire')).toMatchObject({ reponses: 20, justes: 10 })
  })
  it('ignore les autres niveaux et les questions signalées', () => {
    const journal = [...serie('usage', 5, 5), entree('q:usage-0', 'signale', T0 + 99)]
    expect(etat(journal, 'vocabulaire').reponses).toBe(4)
    expect(suisJePret(questions, journal, 3).parties.map((p) => p.reponses)).toEqual([0, 0, 0, 0])
  })
})

describe('textes du N3', () => {
  const n3 = [question('longue', { type: 'lecture_longue', niveau: 3 }), question('courte3', { type: 'lecture_courte', niveau: 3 })]
  const generale = Array.from({ length: 4 }, (_, i) => question(`g${i}`, { type: 'ecoute_generale', niveau: 3 }))
  const n4 = Array.from({ length: 50 }, (_, i) => question(`courte4-${i}`, { type: 'lecture_courte' }))
  const questions = [...n4, ...n3, ...generale]
  const reussies = (nb: number) => n4.slice(0, 40).map((q, i) => rep(q.id, i < nb, T0 - 2 * JOUR + i))

  it('n’apparaissent pas en visant le N4', () => {
    expect(choisirTextes('lecture', ctx({ questions })).every((q) => q.niveau === 4)).toBe(true)
    expect(choisirTextes('lecture', ctx({ questions: n3 }))).toEqual([])
    expect(choisirTextes('ecoute', ctx({ questions }))).toEqual([])
    expect(choisirTextes('lecture', ctx({ questions, journal: reussies(27) })).every((q) => q.niveau === 4)).toBe(true)
  })
  it('s’ouvrent quand la partie est prête au N4, sans ouvrir l’autre', () => {
    const c = ctx({ questions, journal: reussies(28) })
    expect(ids(choisirTextes('lecture', c))).toEqual(['longue'])
    expect(choisirTextes('ecoute', c)).toEqual([])
  })
  it('sont les seuls en visant le N3', () => {
    const c = ctx({ questions, niveauVise: 3 })
    const vus = [...choisirTextes('lecture', c), ...choisirTextes('ecoute', c)]
    expect(vus.length).toBeGreaterThan(2)
    expect(vus.every((q) => q.niveau === 3)).toBe(true)
  })
  it('comptent seuls pour « Suis-je prêt ? » au N3', () => {
    const lecture = (n: 4 | 3) => suisJePret(questions, reussies(40), n).parties.find((p) => p.competence === 'lecture')!.reponses
    expect([lecture(4), lecture(3)]).toEqual([40, 0])
  })
})

describe('textes du N5', () => {
  const n5 = Array.from({ length: 12 }, (_, i) => question(`courte5-${i}`, { type: 'lecture_courte', niveau: 5 }))
  const n4 = Array.from({ length: 12 }, (_, i) => question(`courte4-${i}`, { type: 'lecture_courte' }))
  const questions = [...n5, ...n4]
  const niveaux = (journal: Entree[], q = questions, vise: 4 | 3 = 4) => [...new Set(choisirTextes('lecture', ctx({ questions: q, journal, niveauVise: vise })).map((x) => x.niveau))]
  const serie = (l: Question[], nb: number, justes: number) => l.slice(0, nb).map((q, i) => rep(q.id, i < justes, T0 - 2 * JOUR + i))

  it('passent avant ceux du N4, puis leur laissent la place avec 7 bonnes réponses sur les 10 dernières', () => {
    expect(niveaux([])).toEqual([5])
    expect(niveaux(serie(n5, 9, 9))).toEqual([5])
    expect(niveaux(serie(n5, 10, 6))).toEqual([5])
    expect(niveaux(serie(n5, 10, 7))).toEqual([4])
  })
  it('ne reviennent pas quand les textes N4 sont déjà réussis', () => expect(niveaux(serie(n4, 10, 7))).toEqual([4]))
  it('sont passés quand le test de niveau a montré que la partie est solide', () => {
    const test = [0, 1].map((i) => question(`test:${i}`, { type: 'lecture', niveau: 5, test: true }))
    const journal = (justes: number) => test.map((q, i) => rep(q.id, i < justes, T0 - JOUR + i, 'test'))
    expect(niveaux(journal(2), [...questions, ...test])).toEqual([4])
    expect(niveaux(journal(1), [...questions, ...test])).toEqual([5])
  })
  it('n’apparaissent pas en visant le N3', () => expect(niveaux([], questions, 3)).toEqual([]))
})
