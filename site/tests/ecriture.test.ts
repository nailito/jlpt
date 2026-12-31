import { describe, expect, it } from 'vitest'
import type { Carte } from '../src/logique/cartes'
import { avancerAides, ecrire, ecrituresDe, etapesMots, motConnu } from '../src/logique/ecriture'
import type { Entree, Mot, Resultat, TypeBloc } from '../src/logique/types'
import { question } from './outils'

const mot = (ecriture: string, lecture: string, plus: Partial<Mot> = {}): Mot => ({ id: `${ecriture}|${lecture}`, ecriture, lecture, niveau: 5, sens: ['x'], kanji: [], ...plus })
const hier = mot('昨日', 'きのう'), manger = mot('食べる', 'たべる'), venir = mot('来る', 'くる')
const mots = [hier, manger, venir]
const parId = new Map(mots.map((m) => [m.id, m]))
const questions = [
  question('lire', { type: 'lecture_kanji', lien: 'mot:昨日|きのう' }),
  question('sens', { type: 'contexte', lien: 'mot:昨日|きのう' }),
]
let n = 0
const e = (jour: number, element: string, resultat: Resultat, typeBloc: TypeBloc = 'revisions', duree = 1000): Entree =>
  ({ id: String(++n), appareil: 'a', bloc: 'b', date: `2027-01-${String(jour).padStart(2, '0')}T12:00:00.000Z`, typeBloc, element, resultat, duree })
const etape = (journal: Entree[], plus = {}) => etapesMots({ journal, mots, questions, vise: 3, ...plus }).get(hier.id) ?? 1
const HIER = 'mot:昨日|きのう', SAISIE = 'q:saisie:昨日|きのう'

describe('étape d’un mot', () => {
  it('monte avec une lecture trouvée, puis une autre écrite un autre jour', () => {
    expect(etape([])).toBe(1)
    expect(etape([e(1, HIER, 'su')])).toBe(2)
    expect(etape([e(1, HIER, 'su'), e(1, 'q:lire', 'juste')])).toBe(2)
    // Deux jours de choix justes ne suffisent plus.
    expect(etape([e(1, HIER, 'su'), e(2, 'q:lire', 'juste')])).toBe(2)
    expect(etape([e(1, HIER, 'su'), e(2, HIER, 'su'), e(2, SAISIE, 'juste')])).toBe(3)
  })
  it('redescend à 2 après une erreur, et il faut de nouveau deux jours', () => {
    const l = [e(1, HIER, 'su'), e(2, HIER, 'su'), e(3, HIER, 'rate')]
    expect(etape(l)).toBe(2)
    expect(etape([...l, e(4, HIER, 'su')])).toBe(2)
    expect(etape([...l, e(4, HIER, 'su'), e(5, HIER, 'su'), e(5, SAISIE, 'juste')])).toBe(3)
    expect(etape([e(1, HIER, 'a_apprendre')])).toBe(1)
  })
  it('ne compte que les questions où la lecture est à trouver', () => {
    expect(etape([e(1, 'q:sens', 'juste'), e(2, 'q:sens', 'juste')])).toBe(1)
    expect(etape([e(1, `${HIER}#ecoute`, 'su'), e(2, `${HIER}#ecoute`, 'su')])).toBe(1)
    const su = [e(1, HIER, 'su'), e(2, HIER, 'su'), e(2, SAISIE, 'juste')]
    // Lecture écrite juste, puis sens raté : la carte est ratée, pas la lecture.
    expect(etape([...su, e(3, HIER, 'rate'), e(3, SAISIE, 'juste')])).toBe(3)
    // La faute sur le sens marque la carte, mais la lecture n'était pas demandée.
    expect(etape([...su, e(3, 'q:sens', 'faux', 'questions'), e(3, HIER, 'rate', 'questions')])).toBe(3)
    expect(etape([...su, e(3, 'q:lire', 'faux', 'questions'), e(3, HIER, 'rate', 'questions')])).toBe(2)
    expect(etape([...su, e(3, 'q:lire', 'faux', 'questions', 0), e(3, HIER, 'rate', 'questions', 0)])).toBe(3)
  })
  it('ne compte pas une carte où la lecture est donnée', () => {
    const dur = mot('昨日', 'きのう', { lireDes: 3 })
    const journal = [e(1, HIER, 'su'), e(2, HIER, 'su'), e(2, SAISIE, 'juste')]
    expect(etapesMots({ journal: journal.slice(0, 2), mots: [dur], questions, vise: 5 }).size).toBe(0)
    expect(etapesMots({ journal, mots: [dur], questions, vise: 3 }).get(dur.id)).toBe(3)
  })
  it('se contente des choix quand la lecture n’est jamais à écrire', () => {
    const dur = mot('昨日', 'きのう', { lireDes: 3 })
    expect(etapesMots({ journal: [e(1, 'q:lire', 'juste'), e(2, 'q:lire', 'juste')], mots: [dur], questions, vise: 5 }).get(dur.id)).toBe(3)
  })
  it('commence à 2 quand le test a montré le niveau', () => {
    expect(etape([], { acquis: 5 })).toBe(2)
    expect(etapesMots({ journal: [], mots: [mot('予約', 'よやく', { niveau: 4 })], questions, vise: 3, acquis: 5 }).size).toBe(0)
  })
})

describe('écriture', () => {
  const avec = (l: [string, 2 | 3][]) => ecrituresDe(new Map(l), parId)
  const phrase = '‹昨日|きのう›　（　）を　‹食|た›べました。'
  it('écrit en kana, puis avec la lecture', () => {
    expect(ecrire(phrase, avec([]), 'evolue')).toBe('きのう　（　）を　たべました。')
    expect(ecrire(phrase, avec([[hier.id, 2]]), 'evolue')).toBe('｛昨日|きのう｝　（　）を　たべました。')
  })
  it('enlève les espaces quand tout est en kanji, sauf dans le trou', () => {
    expect(ecrire(phrase, avec([[hier.id, 3], [manger.id, 2]]), 'evolue')).toBe('｛昨日|きのう｝（　）を｛食|た｝べました。')
  })
  it('ne change rien à l’examen', () => {
    expect(ecrire(phrase, avec([[hier.id, 3], [manger.id, 3]]), 'examen')).toBe('きのう　（　）を　たべました。')
  })
  it('montre un mot connu seul, sauf là où sa lecture reste utile', () => {
    const l = avec([[hier.id, 3], [manger.id, 2], [venir.id, 3]])
    expect(motConnu('昨日', 'きのう', l, 'evolue')).toBe(hier.id)
    expect(motConnu('来', 'き', l, 'evolue')).toBe(venir.id)
    expect(motConnu('食', 'た', l, 'evolue')).toBeNull()
    expect(motConnu('昨日', 'さくじつ', l, 'evolue')).toBeNull()
    expect(motConnu('昨日', 'きのう', l, 'lu')).toBeNull()
    expect(motConnu('昨日', 'きのう', l, 'examen')).toBeNull()
  })
})

it('un mot regardé revient le lendemain, jamais plus tard que prévu', () => {
  const carte = (due: number | null, etat: Carte['etat'] = 'en_revision'): Carte => ({ cle: HIER, etat, due, intervalle: 30, rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0 })
  const aides = new Map([[hier.id, '2027-01-10T12:00:00.000Z']])
  const due = (c?: Carte) => avancerAides(new Map(c ? [[HIER, c]] : []), aides).get(HIER)!.due!
  const demain = new Date(2027, 0, 11, 4).getTime()
  expect(due(carte(Date.parse('2027-03-01')))).toBe(demain)
  expect(due(carte(null, 'verifie'))).toBe(demain)
  expect(due()).toBe(demain)
  expect(due(carte(Date.parse('2027-01-10T13:00:00Z')))).toBe(Date.parse('2027-01-10T13:00:00Z'))
})
