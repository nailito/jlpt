/** Où une leçon a été laissée, sur cet appareil. */
export interface Place {
  etape: number
  date: string
  /** Bloc du journal : une leçon faite en deux fois ne compte qu'une fois. */
  bloc: string
  /** Place dans l'étape. Chaque étape a la sienne. */
  detail?: unknown
  /** Ordre des étapes au moment de la sauvegarde. Absent : le premier. */
  parcours?: number
}

/** Place dans une étape qui repose à la fin ce qui a été raté. */
export interface PlaceFile {
  file: string[]
  /** Prochain élément. Égal à la longueur de la file quand tout a une réponse. */
  rang: number
  /** Bonnes réponses du premier coup. */
  justes: number
}

const entier = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0
const estPlace = (x: unknown): x is Place => {
  const p = x as Place | null
  return typeof p === 'object' && p !== null && entier(p.etape) && typeof p.date === 'string' && typeof p.bloc === 'string'
}

export const PARCOURS_GRAMMAIRE = 2

/** Le premier parcours montrait les règles avant les mots. Qui était dans les règles repart des mots : aucune n'est sautée. */
export function migrerPlaceGrammaire(p: Place): Place {
  if (p.parcours === PARCOURS_GRAMMAIRE) return p
  const neuve = { ...p, parcours: PARCOURS_GRAMMAIRE }
  if (p.etape === 1) return { ...neuve, detail: undefined }
  return p.etape === 2 ? { ...neuve, etape: 1 } : neuve
}

/** `depuis` : dernière remise à zéro. Ce qui est plus ancien ne compte plus. */
export function lirePlaces(texte: string | null, depuis = ''): Record<string, Place> {
  let brut: unknown = null
  try { brut = JSON.parse(texte ?? 'null') } catch { /* Les leçons recommenceront au début. */ }
  if (typeof brut !== 'object' || brut === null) return {}
  return Object.fromEntries(Object.entries(brut).filter((e): e is [string, Place] => estPlace(e[1]) && e[1].date > depuis))
}

export function lirePlaceFile(x: unknown): PlaceFile | null {
  const p = x as PlaceFile | null | undefined
  return Array.isArray(p?.file) && p.file.length > 0 && p.file.every((c) => typeof c === 'string')
    && entier(p.rang) && p.rang <= p.file.length && entier(p.justes) ? p : null
}

/** Fiche où reprendre, ou la première si elle n'existe plus. */
export function lireRang(detail: unknown, nombre: number): number {
  const rang = (detail as { rang?: unknown } | null | undefined)?.rang
  return entier(rang) && rang < nombre ? rang : 0
}

/** Une carte ou une question ratée revient, deux fois au plus. */
const RETOURS_MAX = 2

/** La file après une réponse : ce qui est raté revient à la fin. */
export function fileApres<T>(file: T[], rang: number, rate: boolean): T[] {
  const vues = file.slice(0, rang + 1).filter((x) => x === file[rang]).length
  return rate && vues <= RETOURS_MAX ? [...file, file[rang]] : file
}

const NOMS: Record<string, string> = { decouvrir: 'kanji', ecrire: 'kanji', regles: 'règle', cartes: 'carte', mots: 'carte', quiz: 'question', exercices: 'exercice' }

/** « question 8 », ou rien quand l'étape se reprend à son début. */
export function repere(etape: string, detail: unknown): string {
  const rang = (detail as { rang?: unknown } | null | undefined)?.rang
  const file = lirePlaceFile(detail)
  if (!NOMS[etape] || !entier(rang) || rang === 0 || (file && rang >= file.file.length)) return ''
  return `${NOMS[etape]} ${rang + 1}`
}
