import type { Entree } from './types'

/** Ce qui était à l'écran quand une question a été signalée. Les mauvais choix des mots changent à chaque fois : on les garde. */
export interface Signalement {
  /** Numéro d'une question du site, ou « mot:朝|あさ », « lecture:朝|あさ », « dire:wa-desu », « ordre:wa-desu », « kanji:口 ». */
  cle: string
  /** Vide pour « Je ne sais pas ». Absent quand rien n'était demandé. */
  choisi?: string
  /** La bonne réponse d'abord. */
  choix?: string[]
}

const SEPARATEUR = '¦'
/** Limite d'une ligne du journal. */
const LONGUEUR_MAX = 200
/** ｛私|わたし｝ devient 私 : tout tient mieux. */
const sansLectures = (t: string) => t.replace(/｛(.+?)\|.+?｝/g, '$1')

/** « q:mot:朝|あさ¦あき¦あさ¦あき¦あお¦かさ » : la question, la réponse, puis les choix. */
export const ecrireSignalement = ({ cle, choisi, choix = [] }: Signalement): string =>
  `q:${[cle, ...(choisi === undefined ? [] : [choisi, ...choix].map(sansLectures))].join(SEPARATEUR)}`.slice(0, LONGUEUR_MAX)

export function lireSignalement(element: string): Signalement {
  // Les anciens signalements d'une carte gardaient sa clé, sans « q: ».
  const [cle, choisi, ...choix] = element.replace(/^q:/, '').split(SEPARATEUR)
  return choisi === undefined ? { cle } : { cle, choisi, choix }
}

/** Le plus récent d'abord, une seule fois chacun. */
export const clesSignalees = (signalements: Entree[]): string[] =>
  [...new Set([...signalements].sort((a, b) => (a.date < b.date ? 1 : -1)).map((e) => lireSignalement(e.element).cle))]
