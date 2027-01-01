import { melanger, phrasesDe } from './blocs'
import { cleGrammaire, type Carte } from './cartes'
import { cleLecon } from './lecons'
import type { Entree, Question } from './types'

/** Les phrases en japonais portent leurs lectures : ｛漢字|かんじ｝ (voir Japonais dans Texte.tsx). */
export interface Replique { qui: 'F' | 'M'; jp: string; fr: string }

/** Au N3, sa correction : les répliques qui donnent la réponse, pourquoi elle est juste, et une raison par mauvais choix. */
export interface QuestionDialogue { demande: string; choix: string[]; repliques?: number[]; pourquoi?: string; raisons?: string[] }

export interface LeconGrammaire {
  id: string
  niveau: 5 | 4 | 3
  titre: string
  situation: string
  dialogue: Replique[]
  /** Fichier dans contenu/audio/, sans extension. */
  audio: string
  /** Sur le sens du dialogue. Le premier choix est le bon. */
  question: QuestionDialogue
  regles: string[]
  mots: string[]
  expressions: { jp: string; fr: string }[]
}

/** Une réponse écrite sans choix proposés. Plusieurs variantes peuvent être justes. */
export interface Production {
  consigne: string
  phrase: string
  /** En hiragana. */
  reponses: string[]
  /** N5 et N4 : les mêmes réponses avec leurs kanji et leurs lectures, parfois sous deux écritures. On répond alors dans la phrase, en kana ou en kanji. */
  ecritures?: string[]
  pourquoi: string
}

export interface Regle {
  /** Rang des répliques du dialogue qui montrent la règle. */
  repliques: number[]
  observer: { jp: string; role: string }[]
  nuance: string
  /** Aux niveaux N5 et N4, réservée aux révisions : elle remplace le rappel après un échec. Ailleurs, elle fait partie de la leçon. */
  produire: Production
  /** Situation réservée à la révision différée. */
  rappel: Production
  construire: { schema: string; jp: string; fr: string }[]
  quand: string
  piege: { faux: string; juste: string; pourquoi: string }
  /** Une situation, et la bonne phrase en premier parmi trois. « pourquoi » explique la bonne, « raisons » chaque mauvais choix. */
  dire: { situation: string; choix: string[]; pourquoi: string; raisons: string[] }
  /** Morceaux dans le bon ordre, les autres ordres justes, et comment trouver la place de chacun. */
  ordre: { morceaux: string[]; autres: string[][]; fr: string; pourquoi: string }
}

export interface ContenuGrammaire { lecons: LeconGrammaire[]; regles: Record<string, Regle> }

/** Les noms de formes employés dans les schémas, avec un verbe pour les reconnaître. */
const FORMES: [RegExp, string][] = [
  [/forme simple/i, 'Forme simple : sans です ni ます. ｛食|た｝べる、｛食|た｝べない、｛食|た｝べた'],
  [/forme du dictionnaire/i, 'Forme du dictionnaire : ｛食|た｝べる、｛行|い｝く'],
  [/en て/, 'Forme en て : ｛食|た｝べて、｛行|い｝って'],
  [/en た(?!ら)/, 'Forme en た : ｛食|た｝べた、｛行|い｝った'],
  [/en ない/, 'Forme en ない : ｛食|た｝べない、｛行|い｝かない'],
  [/en よう/, 'Forme en よう : ｛食|た｝べよう、｛行|い｝こう'],
  [/en ば/, 'Forme en ば : ｛食|た｝べれば、｛行|い｝けば'],
  [/sans ます/, 'Sans ます : ｛食|た｝べます devient ｛食|た｝べ'],
  [/う-verbe/, 'う-verbe : ｛行|い｝く、｛飲|の｝む'],
  [/る-verbe/, 'る-verbe : ｛食|た｝べる、｛見|み｝る'],
  [/adjectif en い/i, 'Adjectif en い : ｛高|たか｝い、｛寒|さむ｝い'],
  [/adjectif en な/i, 'Adjectif en な : ｛元気|げんき｝な、きれいな'],
]

export const formesExpliquees = (regle: Pick<Regle, 'construire'>): string[] =>
  FORMES.filter(([nom]) => regle.construire.some((c) => nom.test(c.schema))).map(([, aide]) => aide)

export const estLeconGrammaire = (id: string) => id.startsWith('g')

export type Exercice = { regle: string } & ({ type: 'dire' | 'ordre' } | { type: 'trou'; question: Question })

/** Choisir la bonne phrase, compléter, remettre en ordre, puis compléter encore : chaque tour passe par toutes les règles. */
export function composerExercices(l: LeconGrammaire, questions: Question[], hasard?: () => number): Exercice[] {
  const trous = new Map(l.regles.map((r) => [r, melanger(phrasesDe(cleGrammaire(r), questions), hasard)]))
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
