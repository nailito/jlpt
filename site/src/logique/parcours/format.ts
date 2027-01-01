import { normaliserConstruction } from '../production.ts'
import { graphies } from './graphies.ts'

/** Les crochets délimitent les réponses, la barre sépare les variantes admises.
    Dans les textes, *mot* est mis en avant, ~mot~ prend la seconde couleur et ｛行|い｝ porte sa lecture. */
export type RegleJournee = string
export interface Retour { titre?: string; notes: string[] }
interface Base {
  /** Ce qu'on demande : la phrase française, ou la question posée. */
  demande: string
  pourquoi: string
  phrase: string
  traduction?: string
  consigne?: string
  titre?: string
  /** Correction selon la réponse. Sans elle, « pourquoi » suffit. */
  retour?: (rep: string[]) => Retour
}

export type QuestionJournee = Base & (
  | { type: 'ecrire'; consigne: string; reponses: string[] }
  | { type: 'trous'; choix: string[][] }
  | { type: 'construire'; mots: string[]; variantes: string[] }
  /** Une réponse enregistrée est un rang dans « choix ». « ordre » ne change que l'affichage : ajouter un choix à la fin garde les réponses lisibles. */
  | { type: 'choix'; choix: string[]; juste: number; preuve?: number; ordre?: number[] }
  | { type: 'pointer'; cible: string; juste: number; correction: string }
)

export type Plus = Pick<Base, 'consigne' | 'titre' | 'retour'>
const particules = ['に', 'を', 'へ', 'で']
export function trous(demande: string, phrase: string, pourquoi: string, options: string[] | string[][] = particules, plus: Plus = {}): QuestionJournee {
  const choix = options.every(x => typeof x === 'string') ? champs(phrase).map(() => options) : options as string[][]
  return { type: 'trous', demande, phrase, pourquoi, choix, consigne: 'Choisis une particule pour chaque case.', ...plus }
}
/** Une seule forme entière entre crochets. Sa graphie sert aussi à la phrase enregistrée. */
export function ecrire(demande: string, phrase: string, consigne: string, kana: string, pourquoi: string,
  erreurs: Record<string, string> = {}, variantes: string[] = []): QuestionJournee {
  const reponses = graphies([champs(phrase)[0][0], kana, ...variantes], normaliserVerbe)
  return { type: 'ecrire', demande, phrase, consigne, reponses, pourquoi, ...selon(pourquoi, erreurs) }
}

// Accepter les kana étroits, en katakana ou tapés en lettres latines. Ne pas confondre deux kanji homophones.
export const normaliserVerbe = normaliserConstruction

export function construire(demande: string, mots: string, phrase: string, pourquoi: string, variantes: string[] = [], plus: Plus = {}): QuestionJournee {
  return { type: 'construire', demande, mots: mots.split(' '), phrase, variantes, pourquoi, ...plus }
}
export function choix(demande: string, choix: string[], juste: number, pourquoi: string, phrase = '', traduction?: string, plus: Plus & { preuve?: number; ordre?: number[] } = {}): QuestionJournee {
  return { type: 'choix', demande, choix, juste, pourquoi, phrase, traduction, ...plus }
}
export function pointer(demande: string, traduction: string, phrase: string, cible: string, juste: number, correction: string, pourquoi: string, plus: Plus = {}): QuestionJournee {
  return { type: 'pointer', demande, traduction, phrase, cible, juste, correction, pourquoi, ...plus }
}
export function ecoute(demande: string, options: string[], juste: number, preuve: number, pourquoi: string) {
  return choix(demande, options, juste, pourquoi, '', undefined, { preuve })
}

/** Des morceaux ne servent pas dans la phrase : la consigne doit le dire. */
export const aIntrus = (q: Extract<QuestionJournee, { type: 'construire' }>) => q.mots.join('').length > q.phrase.length - 1

export function champs(phrase: string) {
  return Array.from(phrase.matchAll(/\[([^\]]+)\]/g), m => m[1].split('/'))
}

export interface ExerciceJournee {
  nom: string
  regle: RegleJournee | null
  question: QuestionJournee
  reprise?: QuestionJournee
}
export const exercice = (nom: string, regle: RegleJournee | null, question: QuestionJournee, reprise?: QuestionJournee): ExerciceJournee =>
  ({ nom, regle, question, reprise })

export interface Exemple { onglet: string; jp: string; fr: string; explication: string }

export interface PageRegle {
  titre: string
  texte: string
  exemples: Exemple[]
  exercices: ExerciceJournee[]
  /** Petit schéma de transformation facultatif, un groupe par étape. */
  schema?: string[]
}
export interface MiniTest { titre: string; exercices: ExerciceJournee[] }
export interface Pilote {
  id: string
  introduction: string
  objectif: string
  etapes: [string, string, string, string]
  pages: (PageRegle | MiniTest)[]
  dialogue: { titre: string; consigne: string; onglets: string[] }
  comprehension: ExerciceJournee[]
  fin: MiniTest
  /** Nombre de constructions finales qui réalisent l’objectif. */
  nbObjectifs: number
  lexique: Record<string, [string, string]>
  couleurs: [string[], string[]]
}

/** Ajouter les productions en fin de mini-test conserve les identifiants des réponses déjà enregistrées. */
export function completerMiniTests(p: Pilote, exercices: ExerciceJournee[], lexique: Pilote['lexique'] = {}): Pilote {
  const pages = [...p.pages]
  for (const ex of exercices) {
    const i = pages.findLastIndex(x => !('texte' in x) && x.exercices.some(e => e.regle === ex.regle))
    if (i < 0) throw Error('Mini-test absent : ' + p.id + ', ' + ex.regle)
    pages[i] = { ...pages[i], exercices: [...pages[i].exercices, ex] }
  }
  // Les mots déjà expliqués dans ce chapitre gardent leur sens et leur lecture.
  return { ...p, pages, lexique: { ...lexique, ...p.lexique } }
}

/** Les clés peuvent viser le choix en entier ou une réponse dans une case précise. */
export function selon(pourquoi: string, erreurs: Record<string, string>) {
  return { retour: (rep: string[]) => {
    const notes = rep.map((r, i) => erreurs[i + ':' + r] ?? (Object.hasOwn(erreurs, r) ? erreurs[r] : '')).filter(Boolean)
    return { notes: [...new Set(notes), pourquoi] }
  } }
}

export function estJuste(q: QuestionJournee, saisie: string[]) {
  if (q.type === 'ecrire') return saisie.length === 1 && q.reponses.includes(normaliserVerbe(saisie[0]))
  if (q.type === 'trous') return champs(q.phrase).every((options, i) => options.includes(saisie[i]))
  if (q.type === 'construire') return [q.phrase, ...q.variantes].includes(saisie.join('') + '。')
  return saisie[0] === String(q.juste)
}

/** En cas de bonne réponse, réécouter la formulation choisie. */
export function solution(q: QuestionJournee, saisie: string[] = []) {
  if (q.type === 'pointer') return q.correction
  if (q.type === 'construire' && estJuste(q, saisie)) return saisie.join('') + '。'
  let i = 0
  return q.phrase.replace(/\[([^\]]+)\]/g, (_, choix: string) => {
    const valeurs = choix.split('/'), mot = saisie[i++]
    const retenu = valeurs.includes(mot) ? mot : valeurs[0]
    return retenu === 'Rien' ? '、' : retenu
  })
}

export type Reponses = Record<string, string[]>
export interface SessionJournee { page: number; rang: number; reponses: Reponses }

/** Où ranger une réponse donnée après la première. Seul le premier essai d'une vraie variante peut compter comme une réussite :
    ensuite, la correction a été lue. « r » : la variante. « v » : une autre question tirée à l'écran. « c » : une question déjà corrigée. */
export function cleNouvelEssai(ex: Pick<ExerciceJournee, 'reprise'> & { id: string }, reponses: Reponses, variante = false) {
  if (variante) return ex.id + 'v'
  return ex.id + (ex.reprise && !Object.hasOwn(reponses, ex.id + 'r') ? 'r' : 'c')
}

/** La première réponse et la reprise ont des clés distinctes dans la place locale. */
export function suivi(series: Record<number, ExerciceJournee[]>, bilan: number) {
  const exercices = Object.entries(series).flatMap(([page, liste]) =>
    liste.map((ex, i) => ({ ...ex, page: Number(page), id: page + '.' + i })))

  function resultats(reponses: Reponses) {
    return exercices.map(ex => {
      const bon = (suffixe: string, q = ex.question) => {
        const rep = reponses[ex.id + suffixe]
        return !!rep && estJuste(q, rep)
      }
      const juste = bon('')
      const acquis = juste || (ex.reprise ? bon('r', ex.reprise) : bon('v'))
      // Les places d'avant rangeaient aussi sous « r » la même question refaite.
      const corrige = !acquis && (bon('c', ex.reprise) || (!ex.reprise && bon('r')))
      return { ...ex, juste, acquis, corrige }
    })
  }

  /** Seuls les mini-tests et les exercices avec une variante reposent la question en fin de série. */
  function fileJournee(page: number, reponses: Reponses) {
    const origine = resultats(reponses).filter(x => x.page === page)
    return [...origine, ...origine.filter(x => x.reprise && reponses[x.id] && !x.juste)
      .map(x => ({ ...x, id: x.id + 'r', question: x.reprise! }))]
  }

  /** Première question sans réponse, ou la longueur de la file quand tout est fait.
      Les questions d’écoute s’enchaînent ainsi, variantes comprises : leurs corrigés, souvent tirés des mêmes répliques, n’apparaissent qu’à la fin. */
  function aRepondre(page: number, reponses: Reponses) {
    const file = fileJournee(page, reponses)
    const i = file.findIndex(x => !reponses[x.id])
    return i < 0 ? file.length : i
  }

  /** Sur la page en cours, une phrase changée depuis n'a plus les mêmes morceaux : sa réponse ne veut plus rien dire, on la repose. */
  function encoreLisibles(page: number, reponses: Reponses): Reponses {
    const perimees = exercices.filter(ex => ex.page === page).flatMap(ex => ([['', ex.question], ['r', ex.reprise ?? ex.question], ['c', ex.reprise ?? ex.question]] as const)
      .filter(([suffixe, q]) => q.type === 'construire' && reponses[ex.id + suffixe]?.some(m => !q.mots.includes(m))).map(([suffixe]) => ex.id + suffixe))
    return perimees.length ? Object.fromEntries(Object.entries(reponses).filter(([cle]) => !perimees.includes(cle))) : reponses
  }

  function reprendre(detail: unknown): SessionJournee {
    const s = detail as Partial<SessionJournee> | undefined
    const debut = { page: 2, rang: 0, reponses: {} }
    if (!s?.page || !Number.isInteger(s.page) || s.page < 2 || s.page >= bilan || !s.reponses
      || typeof s.reponses !== 'object' || !Object.values(s.reponses).every(r => Array.isArray(r) && r.every(v => typeof v === 'string'))) return debut
    const reponses = encoreLisibles(s.page, s.reponses)
    const max = aRepondre(s.page, reponses)
    const rang = Number.isInteger(s.rang) && s.rang! >= 0 ? Math.min(s.rang!, max) : 0
    return { page: s.page, rang, reponses }
  }
  return { exercices, resultats, fileJournee, aRepondre, reprendre }
}
