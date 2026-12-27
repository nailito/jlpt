import { comparer, empreinte, melangeFixe, type Carte } from './cartes'
import { EPREUVES, NOMS_EPREUVES, type Epreuve } from './epreuves'
import { estLivret, LIVRETS, MINUTES, QUESTIONS_LIVRETS, titreLivret, type NomLivret } from './livrets'
import type { Niveau } from './niveaux'
import { cleQuestion, competenceDe, estExamen, estQuestion, historique, idQuestion } from './questions'
import type { Entree, Question, Resultat, TypeBloc, TypeQuestion } from './types'

interface PlanEpreuve { minutes: number; exercices: [TypeQuestion, number][] }

/**
 * Les épreuves du vrai examen, avec leurs durées officielles. Le nombre compte des questions, ou des textes avec toutes leurs questions.
 * N3 : livret officiel de 2018. N5 et N4 : allégés, comme l'examen depuis décembre 2020.
 * verifier.py contrôle que la réserve suit ce plan.
 */
export const PLAN: Record<Niveau, Record<Epreuve, PlanEpreuve>> = {
  5: {
    vocabulaire: { minutes: 20, exercices: [['lecture_kanji', 7], ['orthographe', 5], ['contexte', 6], ['paraphrase', 3]] },
    grammaire: { minutes: 40, exercices: [['forme', 9], ['ordre', 4], ['texte_trous', 1], ['lecture_courte', 2], ['lecture_moyenne', 1], ['lecture_info', 1]] },
    ecoute: { minutes: 30, exercices: [['ecoute_tache', 7], ['ecoute_points', 6], ['ecoute_expression', 5], ['ecoute_reponse', 6]] },
  },
  4: {
    vocabulaire: { minutes: 25, exercices: [['lecture_kanji', 7], ['orthographe', 5], ['contexte', 8], ['paraphrase', 4], ['usage', 4]] },
    grammaire: { minutes: 55, exercices: [['forme', 13], ['ordre', 4], ['texte_trous', 1], ['lecture_courte', 3], ['lecture_moyenne', 1], ['lecture_info', 1]] },
    ecoute: { minutes: 35, exercices: [['ecoute_tache', 8], ['ecoute_points', 7], ['ecoute_expression', 5], ['ecoute_reponse', 8]] },
  },
  3: {
    vocabulaire: { minutes: 30, exercices: [['lecture_kanji', 8], ['orthographe', 6], ['contexte', 11], ['paraphrase', 5], ['usage', 5]] },
    grammaire: { minutes: 70, exercices: [['forme', 13], ['ordre', 5], ['texte_trous', 1], ['lecture_courte', 4], ['lecture_moyenne', 2], ['lecture_longue', 1], ['lecture_info', 1]] },
    ecoute: { minutes: 40, exercices: [['ecoute_tache', 6], ['ecoute_points', 6], ['ecoute_generale', 3], ['ecoute_expression', 4], ['ecoute_reponse', 9]] },
  },
}
/** Une épreuve est un bloc du journal, dans un des types existants : la base en ligne n'en accepte pas d'autre. */
const BLOC: Record<Epreuve, TypeBloc> = { vocabulaire: 'questions', grammaire: 'lecture', ecoute: 'ecoute' }

export type Tirage = Record<Epreuve, string[]>
const groupeDe = (q: Question) => q.groupe ?? q.id

/** Tire un examen : la réserve jamais vue d'abord, puis le reste jamais vu, puis ce qui a été vu il y a le plus longtemps. */
export function tirerExamen(questions: Question[], journal: Entree[], niveau: Niveau, id: string): Tirage {
  const { reponses, douteuses } = historique(journal)
  const melange = melangeFixe(id)
  const parType = new Map<TypeQuestion, Map<string, Question[]>>()
  for (const q of questions) {
    if (q.niveau !== niveau || q.test) continue
    const groupes = parType.get(q.type) ?? new Map<string, Question[]>()
    parType.set(q.type, groupes)
    groupes.set(groupeDe(q), [...(groupes.get(groupeDe(q)) ?? []), q])
  }
  const candidats = (type: TypeQuestion) => [...(parType.get(type) ?? [])]
    .filter(([, l]) => !l.some((q) => douteuses.has(q.id)))
    .map(([nom, l]) => {
      const vue = l.map((q) => reponses.get(q.id)?.at(-1)?.date ?? '').sort().at(-1)!
      return { nom, l, rang: vue ? 2 : l[0].examen ? 0 : 1, vue }
    })
    .sort((a, b) => a.rang - b.rang || (a.vue < b.vue ? -1 : a.vue > b.vue ? 1 : melange(a.nom, b.nom)))

  const exercices = EPREUVES.flatMap((e) => PLAN[niveau][e].exercices)
  const choisis = new Map<TypeQuestion, Question[]>()
  const liens = new Set<string>()
  // Les exercices au plus petit choix d'abord : une question de kanji sur le même mot ne doit pas leur prendre une question réservée.
  for (const [type, nombre] of [...exercices].sort((a, b) => (parType.get(a[0])?.size ?? 0) - (parType.get(b[0])?.size ?? 0))) {
    const l = candidats(type)
    // Une question peut donner la réponse d'une autre sur le même mot ou la même règle.
    const libre = (x: (typeof l)[number]) => x.l.length > 1 || !x.l[0].lien || !liens.has(x.l[0].lien)
    const pris: typeof l = []
    for (const x of l) {
      if (pris.length >= nombre) break
      if (!libre(x)) continue
      pris.push(x)
      for (const q of x.l) if (q.lien) liens.add(q.lien)
    }
    for (const x of l) if (pris.length < nombre && !pris.includes(x)) pris.push(x)
    choisis.set(type, pris.flatMap((x) => x.l))
  }
  return Object.fromEntries(EPREUVES.map((e) => [e, PLAN[niveau][e].exercices.flatMap(([t]) => (choisis.get(t) ?? []).map((q) => q.id))])) as Tirage
}

/** Un examen commencé sur cet appareil. Il reste après la fin, pour montrer les réponses choisies dans la correction. */
export interface ExamenEnCours {
  id: string
  niveau: Niveau
  /** Livret officiel, à la place d'un tirage. */
  livret?: NomLivret
  tirage: Tirage
  /** Un bloc du journal par épreuve. */
  blocs: Record<Epreuve, string>
  rendues: Epreuve[]
  /** Heure limite de l'épreuve ouverte, en millisecondes. Elle court même si la page est fermée. Null entre deux épreuves. */
  fin: number | null
  /** Livret : heure du début du son, en millisecondes. Il ne s'arrête pas quand on quitte la page. */
  son?: number
  /** Page ouverte. À l'écoute, hors livret : nombre de questions dont le son est déjà parti. */
  position: number
  /** Rang du choix dans « choix », par question. Livret : numéro choisi, à partir de 1. */
  reponses: Record<string, number>
  /** Remise à zéro du compte au départ : une nouvelle annule l'examen. */
  graine?: string
}

const uuid = () => crypto.randomUUID()

export function creerExamen(questions: Question[], journal: Entree[], niveau: Niveau, graine?: string, livret?: NomLivret): ExamenEnCours {
  const id = uuid()
  const tirage = livret ? Object.fromEntries(EPREUVES.map((e) => [e, LIVRETS[livret][e].map((q) => q.id)])) as Tirage : tirerExamen(questions, journal, niveau, id)
  return { id, niveau, ...(livret && { livret }), tirage, blocs: { vocabulaire: uuid(), grammaire: uuid(), ecoute: uuid() }, rendues: [], fin: null, position: 0, reponses: {}, graine }
}

/** Durée officielle d'une épreuve, en minutes. */
export const minutesDe = (x: { niveau: Niveau; livret?: NomLivret }, e: Epreuve) => (x.livret ? MINUTES[x.niveau][e] : PLAN[x.niveau][e].minutes)
export const epreuveSuivante = (x: ExamenEnCours) => EPREUVES.find((e) => !x.rendues.includes(e)) ?? null
export const ouvrirEpreuve = (x: ExamenEnCours, maintenant: number): ExamenEnCours =>
  ({ ...x, position: 0, fin: maintenant + minutesDe(x, epreuveSuivante(x)!) * 60_000 })
/** Le son d'un livret dure plus ou moins que l'épreuve : une minute de plus pour finir la feuille. */
export const lancerLeSon = (secondes: number, maintenant: number) => ({ son: maintenant, fin: maintenant + secondes * 1000 + 60_000 })
export const estFinie = (x: ExamenEnCours, maintenant: number) => x.fin !== null && maintenant >= x.fin

/** Temps restant, arrondi à la seconde supérieure : 0:00 veut dire fini. */
export function chrono(fin: number, maintenant: number): string {
  const s = Math.max(0, Math.ceil((fin - maintenant) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Une minute entamée compte : jamais « 0 min » avant la fin. */
export const minutesRestantes = (fin: number, maintenant: number) => Math.max(0, Math.ceil((fin - maintenant) / 60_000))
export const titreExamen = (x: { niveau: Niveau; livret?: NomLivret }) => (x.livret ? titreLivret(x.livret) : `Examen blanc N${x.niveau}`)

/** Ligne de l'accueil quand un examen attend. */
export function rappelExamen(x: ExamenEnCours | null, maintenant: number): string | null {
  const e = x && epreuveSuivante(x)
  if (!x || !e) return null
  if (estFinie(x, maintenant)) return 'Temps écoulé : voir l’examen'
  if (x.fin !== null) return `Examen en cours : ${NOMS_EPREUVES[e]}, ${minutesRestantes(x.fin, maintenant)} min`
  const reste = EPREUVES.length - x.rendues.length
  return `${titreExamen(x)} : il reste ${reste} ${reste > 1 ? 'épreuves' : 'épreuve'}`
}

/** Pourquoi la copie est partie toute seule. */
export function avisTempsEcoule(x: ExamenEnCours, e: Epreuve): string {
  const faites = x.tirage[e].filter((id) => x.reponses[id] !== undefined).length
  return `Le temps est écoulé. Ta copie ${e === 'ecoute' ? 'd’' : 'de '}${NOMS_EPREUVES[e]} a été rendue avec ${faites} ${faites > 1 ? 'réponses' : 'réponse'} sur ${x.tirage[e].length}.`
}

/** Une page par question, ou par texte avec toutes ses questions. */
export function pages(ids: string[], parId: Map<string, Question>): Question[][] {
  const res: Question[][] = []
  for (const id of ids) {
    const q = parId.get(id)
    if (!q) continue
    if (q.groupe && res.at(-1)?.[0].groupe === q.groupe) res.at(-1)!.push(q)
    else res.push([q])
  }
  return res
}

/** Texte commun aux questions d'une page : le trou de la première question reprend son numéro. */
export const texteCommun = (l: Question[]) => (l[0].type === 'texte_trous' ? l[0].texte!.replace('（　）', '〔1〕') : l[0].texte)

/** Rangs des choix à l'écran, dans un ordre fixe pour cet examen. Les choix entendus gardent l'ordre du son. */
export const ordreChoix = (q: Question, examen: string) =>
  q.ordre ?? q.choix.map((_, i) => i).sort((a, b) => empreinte(`${examen}${q.id}${a}`) - empreinte(`${examen}${q.id}${b}`))

export const cleExamen = (x: { niveau: number; id: string; livret?: NomLivret }, e: Epreuve) => `examen:${x.niveau}:${x.id}:${e}${x.livret ? `:${x.livret}` : ''}`

type Ligne = Pick<Entree, 'bloc' | 'typeBloc' | 'element' | 'duree'> & { resultat: Resultat }

/** Lignes du journal quand une copie est rendue. Sans réponse : une faute de durée nulle. `bonne` : la réponse juste, dans « reponses ». */
export function rendreCopie(x: ExamenEnCours, e: Epreuve, parId: Map<string, Question>, cartes: Map<string, Carte>, maintenant: number, bonne: (id: string) => number = () => 0): Ligne[] {
  const commun = { bloc: x.blocs[e], typeBloc: BLOC[e] }
  const questions = x.tirage[e].flatMap((id) => parId.get(id) ?? QUESTIONS_LIVRETS.get(id) ?? [])
  const total = minutesDe(x, e) * 60_000
  const passe = Math.min(total, Math.max(0, total - ((x.fin ?? maintenant) - maintenant)))
  const duree = Math.max(1, Math.round(passe / Math.max(1, questions.length)))
  const lignes: Ligne[] = []
  const ratees = new Set<string>()
  for (const q of questions) {
    const choix = x.reponses[q.id]
    lignes.push({ ...commun, element: cleQuestion(q.id), resultat: choix === bonne(q.id) ? 'juste' : 'faux', duree: choix === undefined ? 0 : duree })
    // Une question laissée vide, souvent faute de temps, ne dit rien du mot.
    if (choix && q.lien) ratees.add(q.lien)
  }
  for (const lien of ratees) {
    const etat = cartes.get(lien)?.etat
    // Un mot jamais travaillé passe par sa leçon avant d'être révisé.
    if (etat !== 'a_apprendre') lignes.push({ ...commun, element: lien, resultat: etat ? 'rate' : 'a_apprendre', duree })
  }
  return [...lignes, { ...commun, element: cleExamen(x, e), resultat: 'termine', duree: 0 }]
}

export interface Copie { epreuve: Epreuve; reponses: { question: Question; juste: boolean; vide: boolean }[] }
export interface ResultatExamen { id: string; niveau: Niveau; livret?: NomLivret; date: string; copies: Copie[] }

/** Examens rendus, le plus récent d'abord. Tout vient du journal : ils se retrouvent sur les autres appareils. */
export function resultatsExamens(questions: Question[], journal: Entree[]): ResultatExamen[] {
  const parId = new Map([...questions.map((q) => [q.id, q] as const), ...QUESTIONS_LIVRETS])
  const { douteuses } = historique(journal)
  const examens = new Map<string, ResultatExamen>()
  const blocs = new Map<string, Copie>()
  for (const e of journal.filter((x) => estExamen(x.element) && x.resultat === 'termine').sort(comparer)) {
    const [, niveau, id, epreuve, livret] = e.element.split(':')
    if (!['5', '4', '3'].includes(niveau) || !EPREUVES.includes(epreuve as Epreuve)) continue
    const x = examens.get(id) ?? { id, niveau: Number(niveau) as Niveau, ...(estLivret(livret) && { livret }), date: e.date, copies: [] }
    examens.set(id, x)
    if (x.copies.some((c) => c.epreuve === epreuve)) continue
    const copie: Copie = { epreuve: epreuve as Epreuve, reponses: [] }
    x.date = e.date
    x.copies.push(copie)
    blocs.set(e.bloc, copie)
  }
  if (!examens.size) return []
  for (const e of journal) {
    const copie = estQuestion(e.element) && e.resultat !== 'signale' ? blocs.get(e.bloc) : undefined
    const question = copie && parId.get(idQuestion(e.element))
    if (!question || douteuses.has(question.id) || copie.reponses.some((r) => r.question === question)) continue
    copie.reponses.push({ question, juste: e.resultat === 'juste', vide: e.resultat === 'faux' && e.duree === 0 })
  }
  const place = new Map([...parId.values()].map((q, i) => [q, i]))
  for (const x of examens.values()) {
    x.copies.sort((a, b) => EPREUVES.indexOf(a.epreuve) - EPREUVES.indexOf(b.epreuve))
    for (const c of x.copies) {
      // Le journal n'est pas toujours relu dans l'ordre : on suit celui de l'épreuve, puis celui des questions du site.
      const types = PLAN[x.niveau][c.epreuve].exercices.map(([t]) => t)
      c.reponses.sort((a, b) => types.indexOf(a.question.type) - types.indexOf(b.question.type) || place.get(a.question)! - place.get(b.question)!)
    }
  }
  return [...examens.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}

export interface NotePartie { nom: 'langue' | 'lecture' | 'langue_lecture' | 'ecoute'; justes: number; total: number; points: number; sur: 60 | 120; minimum: number }
/** Notes de réussite officielles. */
const REUSSITE: Record<Niveau, number> = { 5: 80, 4: 90, 3: 95 }

/**
 * Note estimée sur 180. Le vrai examen pèse chaque question selon sa difficulté : ici elles comptent toutes pareil.
 * Null tant que les trois copies ne sont pas rendues.
 */
export function noter(x: ResultatExamen): { notes: NotePartie[]; total: number; reussite: number; recu: boolean } | null {
  if (x.copies.length < EPREUVES.length) return null
  const reponses = x.copies.flatMap((c) => c.reponses)
  const note = (nom: NotePartie['nom'], sur: 60 | 120, minimum: number, garde: (q: Question) => boolean): NotePartie => {
    const l = reponses.filter((r) => garde(r.question))
    const justes = l.filter((r) => r.juste).length
    return { nom, justes, total: l.length, points: l.length ? Math.round((sur * justes) / l.length) : 0, sur, minimum }
  }
  const partie = (...l: string[]) => (q: Question) => l.includes(competenceDe(q))
  const notes = x.niveau === 3
    ? [note('langue', 60, 19, partie('vocabulaire', 'grammaire')), note('lecture', 60, 19, partie('lecture')), note('ecoute', 60, 19, partie('ecoute'))]
    : [note('langue_lecture', 120, 38, partie('vocabulaire', 'grammaire', 'lecture')), note('ecoute', 60, 19, partie('ecoute'))]
  const total = notes.reduce((n, p) => n + p.points, 0)
  return { notes, total, reussite: REUSSITE[x.niveau], recu: total >= REUSSITE[x.niveau] && notes.every((p) => p.points >= p.minimum) }
}

/** Temps de l'écoute, en secondes : lire les choix avant le son, puis répondre. */
export const AVANT: Partial<Record<TypeQuestion, number>> = { ecoute_tache: 5, ecoute_points: 12 }
export const avantLeSon = (q: Question) => AVANT[q.type] ?? 2
export const apresLeSon = (q: Question) => (q.type === 'ecoute_expression' || q.type === 'ecoute_reponse' ? 7 : 10)
