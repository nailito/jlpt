import { melanger } from './blocs'
import { cleLire, type Carte } from './cartes'
import { dejaAcquis, lectureDonnee, viseEnLecon, type Niveau } from './niveaux'
import type { Entree, Mot } from './types'

export interface KanjiLecon { kanji: string; sens: string; on: string[]; kun: string[]; mots: string[] }
export interface Lecon { id: string; niveau: 5 | 4 | 3; titre: string; kanji: KanjiLecon[] }

export const cleLecon = (id: string) => `lecon:${id}`
export const estLecon = (cle: string) => cle.startsWith('lecon:')

export type EtatLecon = 'faite' | 'sue'

/** Leçons finies ou déclarées déjà sues. Une leçon finie le reste. */
export function etatsLecons(journal: Entree[]): Map<string, EtatLecon> {
  const faites = new Set<string>()
  const dernier = new Map<string, Entree>()
  for (const e of journal) {
    if (!estLecon(e.element)) continue
    const id = e.element.slice(6)
    if (e.resultat === 'termine') faites.add(id)
    else if (!dernier.has(id) || e.date > dernier.get(id)!.date) dernier.set(id, e)
  }
  const res = new Map<string, EtatLecon>()
  for (const [id, e] of dernier) if (e.resultat === 'connu') res.set(id, 'sue')
  for (const id of faites) res.set(id, 'faite')
  return res
}

/** D'abord une leçon ratée à un test ou réactivée, sinon la première pas encore faite après la dernière faite, sinon la première qui reste. Les niveaux acquis passent en dernier. Null quand tout est fait. */
export function prochaineLecon<T extends { id: string; niveau: 5 | 4 | 3 }>(lecons: T[], journal: Entree[], acquis?: 5 | 4): T | null {
  const etats = etatsLecons(journal)
  const rangs = new Map(lecons.map((l, i) => [l.id, i]))
  let derniere = -1, date = ''
  for (const e of journal) {
    if (!estLecon(e.element) || !etats.has(e.element.slice(6))) continue
    const rang = rangs.get(e.element.slice(6))
    // Une leçon de l'autre sorte (kanji ou grammaire) ne compte pas ici.
    if (rang === undefined) continue
    // Tout un niveau peut être déclaré su au même moment : on part alors de sa dernière leçon.
    if (e.date > date || (e.date === date && rang > derniere)) { date = e.date; derniere = rang }
  }
  const reste = (l: T) => !etats.has(l.id)
  const utile = (l: T) => reste(l) && !dejaAcquis(l.niveau, acquis)
  const ratees = new Set(journal.filter((e) => estLecon(e.element) && e.resultat === 'a_apprendre').map((e) => e.element.slice(6)))
  return lecons.find((l) => reste(l) && ratees.has(l.id)) ?? lecons.slice(derniere + 1).find(utile) ?? lecons.find(utile) ?? lecons.find(reste) ?? null
}

/** Les mots de la leçon, une fois chacun : 健康 sert à 健 et à 康. */
export const motsDe = (l: Lecon) => [...new Set(l.kanji.flatMap((k) => k.mots))]

type Reponse = Omit<Entree, 'id' | 'appareil' | 'date'>

/** Déclare des leçons déjà sues. Leurs mots jamais vus deviennent « connus » : ils seront vérifiés une fois, comme après un tri. */
export function marquerSues(lecons: Lecon[], cartes: Map<string, Carte>, bloc: string): Reponse[] {
  const base = { bloc, typeBloc: 'nouveaux', resultat: 'connu', duree: 0 } as const
  const mots = new Set(lecons.flatMap(motsDe).map(cleLire).filter((cle) => !cartes.has(cle)))
  return [...lecons.map((l) => cleLecon(l.id)), ...mots].map((element) => ({ ...base, element }))
}

export type CarteFlash = { genre: 'kanji'; kanji: KanjiLecon } | { genre: 'mot'; mot: Mot }

/** Les kanji d'abord, puis les mots mélangés. */
export function composerCartes(l: Lecon, motsParId: Map<string, Mot>, hasard?: () => number): CarteFlash[] {
  const mots = motsDe(l).map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  return [...melanger(l.kanji, hasard).map((kanji) => ({ genre: 'kanji' as const, kanji })), ...melanger(mots, hasard).map((mot) => ({ genre: 'mot' as const, mot }))]
}

export interface QuestionLecon {
  type: 'sens' | 'lecture' | 'ecriture'
  mot: Mot
  /** Le premier choix est le bon : l'écran les mélange. */
  choix: string[]
}

const QUESTIONS_MAX = 8
export const finKana = (e: string) => e.match(/[ぁ-ゖ]*$/)![0]
export const sensCourt = (m: Mot) => m.sens.slice(0, 2).join(', ')

/** Mots trop courants pour rapprocher deux sens. */
const VIDES = new Set(['être', 'avoir', 'faire', 'dans', 'avec', 'pour', 'quelqu', 'quelque', 'chose', 'cette', 'tout', 'tous', 'plus', 'même'])

const NUS = new WeakMap<Pick<Mot, 'sens'>, string[]>()

/** Ce que deux choix ne doivent pas avoir en commun : « grande sœur » et « sœur aînée », « quatre » et « quatre (4) ». */
export function sensNus(m: Pick<Mot, 'sens'>): string[] {
  const connus = NUS.get(m)
  if (connus) return connus
  const nus = m.sens.flatMap((s) => s.replace(/\s*\([^)]*\)/g, '').toLowerCase().split(', ')).map((s) => s.trim())
  const mots = nus.flatMap((s) => s.split(/[^a-zà-ÿœ]+/)).filter((x) => x.length > 3 && !VIDES.has(x))
  const res = [...new Set([...nus, ...mots])].filter(Boolean)
  NUS.set(m, res)
  return res
}

/** Mini-quiz sur les mots de la leçon. Les mauvais choix viennent des leçons voisines du même niveau. */
export function composerQuiz(l: Lecon, lecons: Lecon[], motsParId: Map<string, Mot>, vise: Niveau, hasard?: () => number): QuestionLecon[] {
  const lire = (x: Lecon) => motsDe(x).map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  const rang = lecons.findIndex((x) => x.id === l.id)
  // Les plus proches d'abord : les mauvais choix sont des mots vus à peu près au même moment.
  const voisines = lecons.map((x, i) => ({ x, d: Math.abs(i - rang) })).filter(({ x }) => x.niveau === l.niveau).sort((a, b) => a.d - b.d).map(({ x }) => x)
  const reserve = voisines.flatMap(lire)
  const tous = [...motsParId.values()]

  const question = (mot: Mot, type: QuestionLecon['type']): QuestionLecon | null => {
    // Tout ce qui pourrait aussi être une bonne réponse est écarté.
    const lectures = new Set(tous.filter((m) => m.ecriture === mot.ecriture).map((m) => m.lecture))
    const sens = new Set(tous.filter((m) => m.ecriture === mot.ecriture).flatMap(sensNus))
    const fin = finKana(mot.ecriture)
    const possibles = reserve.filter((m) => m.ecriture !== mot.ecriture && !lectures.has(m.lecture) && !sensNus(m).some((s) => sens.has(s)))
    const memeForme = possibles.filter((m) => finKana(m.ecriture) === fin)
    const valeur = { sens: sensCourt, lecture: (m: Mot) => m.lecture, ecriture: (m: Mot) => m.ecriture }[type]
    // La terminaison en kana trahirait la réponse : on garde la même quand il y a assez de mots.
    const source = type === 'sens' ? possibles : [...memeForme, ...possibles.filter((m) => m.ecriture.length === mot.ecriture.length), ...possibles]
    // Deux mauvais choix de même sens se trahiraient l'un l'autre.
    const vus = new Set<string>()
    const distincts = type !== 'sens' ? source : melanger(source.filter((m) => {
      const nus = sensNus(m)
      if (nus.some((s) => vus.has(s))) return false
      nus.forEach((s) => vus.add(s))
      return true
    }).slice(0, 9), hasard)
    const choix = [...new Set(distincts.map(valeur))].filter((v) => v !== valeur(mot)).slice(0, 3)
    return choix.length < 3 ? null : { type, mot, choix: [valeur(mot), ...choix] }
  }

  const TYPES = ['lecture', 'sens', 'ecriture'] as const
  const avecKanji = lire(l)
  const toutes = melanger(avecKanji, hasard).flatMap((m, i) => (lectureDonnee(m, viseEnLecon(vise, l.niveau))
    ? [{ k: 0, q: question(m, 'sens') }]
    : [0, 1].map((k) => ({ k, q: question(m, TYPES[(i + k) % 3]) }))))
  // Un premier tour sur tous les mots, puis un second avec un autre type de question.
  return [...toutes.filter((x) => x.k === 0), ...toutes.filter((x) => x.k === 1)].map((x) => x.q).filter((q) => q !== null).slice(0, QUESTIONS_MAX)
}
