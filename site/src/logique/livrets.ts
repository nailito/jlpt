import type { Epreuve } from './epreuves'
import type { Niveau } from './niveaux'
import type { Question, TypeQuestion } from './types'

/**
 * Les livrets d'exemple officiels. Leur contenu n'est pas dans le site : contenu/livrets.py le prépare sur le Mac,
 * et chacun l'ajoute dans l'espace privé de son compte. Ici, seulement les durées et le nombre de questions.
 */
export const NOMS_LIVRETS = ['2018-n3', '2012-n3', '2018-n4', '2012-n4', '2018-n5', '2012-n5'] as const
export type NomLivret = (typeof NOMS_LIVRETS)[number]
export const estLivret = (v: unknown): v is NomLivret => NOMS_LIVRETS.includes(v as NomLivret)
export const niveauLivret = (nom: NomLivret) => Number(nom.at(-1)) as Niveau
export const titreLivret = (nom: NomLivret) => `Livret officiel N${niveauLivret(nom)}, ${nom.slice(0, 4)}`

export const MINUTES: Record<Niveau, Record<Epreuve, number>> = {
  5: { vocabulaire: 25, grammaire: 50, ecoute: 30 },
  4: { vocabulaire: 30, grammaire: 60, ecoute: 35 },
  3: { vocabulaire: 30, grammaire: 70, ecoute: 40 },
}
const TYPES: Record<Niveau, Record<Epreuve, TypeQuestion[]>> = {
  5: {
    vocabulaire: ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase'],
    grammaire: ['forme', 'ordre', 'texte_trous', 'lecture_courte', 'lecture_moyenne', 'lecture_info'],
    ecoute: ['ecoute_tache', 'ecoute_points', 'ecoute_expression', 'ecoute_reponse'],
  },
  4: {
    vocabulaire: ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase', 'usage'],
    grammaire: ['forme', 'ordre', 'texte_trous', 'lecture_courte', 'lecture_moyenne', 'lecture_info'],
    ecoute: ['ecoute_tache', 'ecoute_points', 'ecoute_expression', 'ecoute_reponse'],
  },
  3: {
    vocabulaire: ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase', 'usage'],
    grammaire: ['forme', 'ordre', 'texte_trous', 'lecture_courte', 'lecture_moyenne', 'lecture_longue', 'lecture_info'],
    ecoute: ['ecoute_tache', 'ecoute_points', 'ecoute_generale', 'ecoute_expression', 'ecoute_reponse'],
  },
}
const NOMBRES: Record<NomLivret, Record<Epreuve, number[]>> = {
  '2012-n5': { vocabulaire: [10, 8, 10, 5], grammaire: [16, 5, 5, 3, 2, 1], ecoute: [7, 6, 5, 6] },
  '2018-n5': { vocabulaire: [12, 8, 10, 5], grammaire: [16, 5, 5, 3, 2, 1], ecoute: [7, 6, 5, 6] },
  '2012-n4': { vocabulaire: [9, 6, 9, 5, 5], grammaire: [15, 5, 5, 4, 4, 2], ecoute: [8, 7, 5, 8] },
  '2018-n4': { vocabulaire: [9, 6, 10, 5, 5], grammaire: [15, 5, 5, 4, 4, 2], ecoute: [8, 7, 5, 8] },
  '2012-n3': { vocabulaire: [8, 6, 9, 5, 5], grammaire: [13, 5, 5, 4, 6, 4, 2], ecoute: [6, 6, 3, 4, 8] },
  '2018-n3': { vocabulaire: [8, 6, 11, 5, 5], grammaire: [13, 5, 5, 4, 6, 4, 2], ecoute: [6, 6, 3, 4, 9] },
}

/** Une question de livret : son sujet est une image, seuls son type et sa place comptent. */
export interface QuestionLivret extends Question {
  /** Exercice et numéro, comme dans le livret : les numéros se suivent à l'écrit et repartent de 1 à chaque exercice à l'écoute. */
  exercice: number
  numero: number
}
const LETTRES: Record<Epreuve, string> = { vocabulaire: 'v', grammaire: 'g', ecoute: 'e' }

function questionsDe(nom: NomLivret, e: Epreuve): QuestionLivret[] {
  const niveau = niveauLivret(nom)
  let total = 0
  return NOMBRES[nom][e].flatMap((n, i) => Array.from({ length: n }, (_, j) => {
    total++
    const type = TYPES[niveau][e][i]
    const choix = type === 'ecoute_expression' || type === 'ecoute_reponse' ? 3 : 4
    return {
      id: `livret-${nom}-${LETTRES[e]}${total}`, type, niveau, exercice: i + 1, numero: e === 'ecoute' ? j + 1 : total,
      phrase: '', choix: Array.from({ length: choix }, (_, k) => String(k + 1)), raisons: [], explication: '',
    }
  }))
}
export const LIVRETS = Object.fromEntries(NOMS_LIVRETS.map((nom) => [nom, {
  vocabulaire: questionsDe(nom, 'vocabulaire'), grammaire: questionsDe(nom, 'grammaire'), ecoute: questionsDe(nom, 'ecoute'),
}])) as Record<NomLivret, Record<Epreuve, QuestionLivret[]>>
export const QUESTIONS_LIVRETS = new Map(Object.values(LIVRETS).flatMap((l) => Object.values(l).flat()).map((q) => [q.id, q]))

export interface PageLivret {
  image: number
  /** Première et dernière question de la page, ou rien pour un texte ou une consigne. */
  questions: [number, number] | []
  /** Questions qui portent sur ce texte, imprimées sur la page voisine. */
  avec?: [number, number]
}
interface Contenu { pages: PageLivret[]; reponses: number[] }
interface ContenuSon extends Contenu {
  son: number
  duree: number
  /** Début et fin de chaque question, en secondes. */
  temps: [number, number][]
  /** Voix et phrases de chaque question. */
  dialogues: [string, string][][]
}
export interface Paquet {
  nom: NomLivret
  epreuves: { vocabulaire: Contenu; grammaire: Contenu; ecoute: ContenuSon }
  fichiers: Blob[]
}

/** Lit un fichier .livret : « JLPT », la taille de l'en-tête, l'en-tête JSON, puis les images et le son bout à bout. */
export async function ouvrirPaquet(b: Blob): Promise<Paquet> {
  const refus = new Error('Ce fichier n’est pas un livret préparé pour ce site.')
  if (b.size < 8 || await b.slice(0, 4).text() !== 'JLPT') throw refus
  const taille = new DataView(await b.slice(4, 8).arrayBuffer()).getUint32(0)
  let t: { format?: unknown; version?: unknown; nom?: unknown; epreuves: Paquet['epreuves']; fichiers: [string, number][] }
  try { t = JSON.parse(await b.slice(8, 8 + taille).text()) } catch { throw refus }
  if (t.format !== 'jlpt-livret' || t.version !== 1 || !estLivret(t.nom)) throw refus
  let place = 8 + taille
  const fichiers = t.fichiers.map(([type, n]) => b.slice(place, (place += n), type))
  const attendus = LIVRETS[t.nom]
  const complet = (['vocabulaire', 'grammaire', 'ecoute'] as const).every((e) => {
    const c = t.epreuves[e]
    return c.reponses.length === attendus[e].length && c.pages.every((p) => p.image < fichiers.length)
  })
  if (place !== b.size || !complet || t.epreuves.ecoute.temps.length !== attendus.ecoute.length) throw new Error('Ce livret est incomplet. Prépare-le à nouveau.')
  return { nom: t.nom, epreuves: t.epreuves, fichiers }
}

/** Bonne réponse d'une question, de 1 à 4. */
export function bonneReponse(p: Paquet, id: string): number {
  const e = (['vocabulaire', 'grammaire', 'ecoute'] as const).find((x) => LIVRETS[p.nom][x].some((q) => q.id === id))!
  return p.epreuves[e].reponses[LIVRETS[p.nom][e].findIndex((q) => q.id === id)]
}

/** Page où est imprimée la question de ce rang (à partir de 1). */
export const pageDe = (pages: PageLivret[], rang: number) =>
  Math.max(0, pages.findIndex((p) => p.questions.length > 0 && p.questions[0]! <= rang && rang <= p.questions[1]!))

/** Page du texte quand il est imprimé à part de ses questions. -1 s'il n'y en a pas. */
export const pageDuTexte = (pages: PageLivret[], rang: number) => pages.findIndex((p) => !p.questions.length && p.avec && p.avec[0] <= rang && rang <= p.avec[1])

/** Page à montrer à ce moment du son. La consigne d'un exercice s'affiche à la fin du précédent. */
export function pageAuMoment(c: ContenuSon, secondes: number): number {
  const rang = c.temps.filter(([debut]) => debut <= secondes).length
  if (!rang) return 0
  const page = pageDe(c.pages, rang)
  const suivante = c.pages[page + 1]
  const derniere = c.pages[page].questions[1] === rang
  // Après la dernière question d'un exercice, 12 secondes au plus pour répondre.
  const exerciceFini = rang < c.temps.length && c.temps[rang][0] - c.temps[rang - 1][1] > 30
  return suivante && derniere && exerciceFini && secondes >= c.temps[rang - 1][1] + 12 ? page + 1 : page
}
