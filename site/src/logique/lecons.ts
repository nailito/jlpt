import { nombreSeances } from './parcours/catalogue'
import { melanger } from './blocs'
import { cleLire, type Carte } from './cartes'
import { lecturesDuMot } from './lectures-mot'
import { dejaAcquis, lectureDonnee, viseEnLecon, type Niveau } from './niveaux'
import { fauxSens, finKana, motsSynonymes, parenteMots, sensCourt, seConfondent } from './proches'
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
  for (const id of faites) {
    res.set(id, 'faite')
    // Deux appareils hors ligne peuvent finir chacun une séance différente.
    // La première séance sert de point d’entrée pour ne compter le chapitre qu’une fois.
    if (!id.endsWith('/1')) continue
    const chapitre = id.slice(0, -2)
    const n = nombreSeances(chapitre)
    if (n && Array.from({ length: n }, (_, i) => chapitre + '/' + (i + 1)).every(cle => faites.has(cle))) {
      res.set(chapitre, 'faite')
    }
  }
  return res
}

/** D'abord une leçon ratée à un test ou réactivée, sinon la première pas encore faite après la dernière faite, sinon la première qui reste. Les niveaux acquis passent en dernier. Null quand tout est fait. */
export function prochaineLecon<T extends { id: string; niveau: 5 | 4 | 3 }>(lecons: T[], journal: Entree[], acquis?: 5 | 4): T | null {
  const etats = etatsLecons(journal)
  const rangs = new Map(lecons.map((l, i) => [l.id, i]))
  let derniere = -1, date = ''
  for (const e of journal) {
    if (!estLecon(e.element)) continue
    const id = e.element.slice(6).split('/')[0]
    if (!etats.has(id)) continue
    const rang = rangs.get(id)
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

/** Mini-quiz sur les mots de la leçon. Les mauvais choix sont du même thème, puis des leçons voisines, jamais d'un niveau plus difficile. */
export function composerQuiz(l: Lecon, lecons: Lecon[], motsParId: Map<string, Mot>, vise: Niveau, hasard?: () => number): QuestionLecon[] {
  const lire = (x: Lecon) => motsDe(x).map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  const rang = lecons.findIndex((x) => x.id === l.id)
  const voisines = lecons.map((x, i) => ({ x, d: Math.abs(i - rang) })).filter(({ x }) => x.niveau >= l.niveau).sort((a, b) => a.d - b.d).map(({ x }) => x)
  const reserve = [...new Set(voisines.flatMap(lire))]
  const tous = [...motsParId.values()]

  const question = (mot: Mot, type: QuestionLecon['type']): QuestionLecon | null => {
    if (type === 'sens') {
      const faux = fauxSens(mot, tous, hasard)
      return faux.length < 3 ? null : { type, mot, choix: [sensCourt(mot), ...faux] }
    }
    // Tout ce qui pourrait aussi être une bonne réponse est écarté.
    const jumeaux = tous.filter((m) => m.ecriture === mot.ecriture)
    const lectures = new Set(jumeaux.flatMap(lecturesDuMot))
    const fin = finKana(mot.ecriture)
    const valeur = type === 'lecture' ? (m: Mot) => m.lecture : (m: Mot) => m.ecriture
    // La terminaison en kana trahirait la réponse : on garde la même quand il y a assez de mots.
    const forme = (m: Mot) => (finKana(m.ecriture) === fin ? 2 : m.ecriture.length === mot.ecriture.length ? 1 : 0)
    const possibles = reserve
      .filter((m) => m.ecriture !== mot.ecriture && !lectures.has(m.lecture) && !motsSynonymes(m, mot) && !jumeaux.some((j) => seConfondent(j, m)))
      .map((m) => ({ m, f: forme(m), note: parenteMots(mot, m) })).sort((a, b) => b.f - a.f || b.note - a.note)
    const choix = [...new Set(possibles.map(({ m }) => valeur(m)))].filter((v) => v !== valeur(mot)).slice(0, 3)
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
