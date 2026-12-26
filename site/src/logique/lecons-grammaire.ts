import { melanger, phrasesDe } from './blocs'
import { cleGrammaire, type Carte } from './cartes'
import { cleLecon } from './lecons'
import type { Entree, Question } from './types'

/** Les phrases en japonais portent leurs lectures : ｛漢字|かんじ｝ (voir Japonais dans Texte.tsx). */
export interface Replique { qui: 'F' | 'M'; jp: string; fr: string }

export interface LeconGrammaire {
  id: string
  niveau: 5 | 4 | 3
  titre: string
  situation: string
  dialogue: Replique[]
  /** Fichier dans contenu/audio/, sans extension. */
  audio: string
  /** Sur le sens du dialogue. Le premier choix est le bon. */
  question: { demande: string; choix: string[] }
  regles: string[]
  mots: string[]
}

export interface Regle {
  /** Rang des répliques du dialogue qui montrent la règle. */
  repliques: number[]
  construire: { schema: string; jp: string; fr: string }[]
  quand: string
  piege: { faux: string; juste: string; pourquoi: string }
  /** Une situation, et la bonne phrase en premier parmi trois. Une raison par mauvais choix. */
  dire: { situation: string; choix: string[]; raisons: string[] }
  /** Morceaux dans le bon ordre, et les autres ordres justes. */
  ordre: { morceaux: string[]; autres: string[][]; fr: string }
}

export interface ContenuGrammaire { lecons: LeconGrammaire[]; regles: Record<string, Regle> }

export const estLeconGrammaire = (id: string) => id.startsWith('g')

export type Exercice = { regle: string } & ({ type: 'dire' | 'ordre' } | { type: 'trou'; question: Question })

/** Choisir la bonne phrase, compléter, remettre en ordre, puis compléter encore : chaque tour passe par toutes les règles. */
export function composerExercices(l: LeconGrammaire, questions: Question[], journal: Entree[], hasard?: () => number): Exercice[] {
  const trous = new Map(l.regles.map((r) => [r, melanger(phrasesDe(cleGrammaire(r), questions, journal), hasard)]))
  const tour = (faire: (regle: string) => Exercice | null) => melanger(l.regles, hasard).map(faire).filter((e) => e !== null)
  const trou = (rang: number) => (regle: string): Exercice | null => {
    const question = trous.get(regle)![rang]
    return question ? { type: 'trou', regle, question } : null
  }
  return [...tour((regle) => ({ type: 'dire', regle })), ...tour(trou(0)), ...tour((regle) => ({ type: 'ordre', regle })), ...tour(trou(1))]
}

/** Un ordre est juste s'il donne la même phrase que l'un des ordres prévus. */
export const ordreJuste = ({ morceaux, autres }: Regle['ordre'], reponse: string[]) =>
  [morceaux, ...autres].some((o) => o.join('') === reponse.join(''))

/** Mélange les morceaux sans jamais donner une réponse juste. */
export function melangerMorceaux(ordre: Regle['ordre'], hasard?: () => number): string[] {
  for (let i = 0; i < 20; i++) {
    const m = melanger(ordre.morceaux, hasard)
    if (!ordreJuste(ordre, m)) return m
  }
  return [...ordre.morceaux].reverse()
}

/** Test de la leçon réussi : ses règles jamais vues seront vérifiées une fois, comme après un tri. */
export function marquerSueGrammaire(l: LeconGrammaire, cartes: Map<string, Carte>, bloc: string): Omit<Entree, 'id' | 'appareil' | 'date'>[] {
  return [cleLecon(l.id), ...l.regles.map(cleGrammaire).filter((cle) => !cartes.has(cle))]
    .map((element) => ({ bloc, typeBloc: 'grammaire', element, resultat: 'connu', duree: 0 }))
}
