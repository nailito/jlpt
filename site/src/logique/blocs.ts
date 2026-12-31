import { baseDe, cleGrammaire, cleLire, comparer, estEcoute, estGrammaire, melangeFixe, type Carte } from './cartes'
import { jourDe } from './jours'
import { dejaAcquis, type Niveau } from './niveaux'
import { choisirQuestions, choisirTextes, cleEcrit, cleQuestion, estEcrit, estSaisie, questionsTest, type Ecrit } from './questions'
import type { Epreuve } from './epreuves'
import type { EtatLecture } from './lecture'
import type { Entree, Mot, PointGrammaire, Question, TypeBloc } from './types'

const JOUR = 86_400_000
const DUREE_BLOC = 180_000
export const SEUIL_REVISIONS = 10
export const SEUIL_PAUSE = 60
export const MOTS_PAR_LECON = 4
const PHRASES_PAR_LECON = 4
/** Au-delà, trier davantage n'aide plus : il y a assez de mots d'avance. */
const RESERVE_A_APPRENDRE = 40
const RESERVE_GRAMMAIRE = 5
/** Temps ajouté par question : la durée enregistrée s'arrête à la réponse, avant la correction. */
const CORRECTION = 3_000
/** Règles proposées dans un bloc de tri : elles sont plus longues à lire que des mots. */
const GRAMMAIRE_PAR_TRI = 10
/** Une carte ratée revient à la fin du bloc, deux fois au plus. */
const RETOURS_MAX = 2
/** Au-delà d'une minute, on considère que l'écran a été laissé ouvert. */
const DUREE_MAX = 60_000
/** Un texte ou un dialogue demande plus de temps. */
export const dureeMax = (type: TypeBloc) => (['test', 'questions', 'lecture', 'ecoute'].includes(type) ? 5 * DUREE_MAX : DUREE_MAX)

const TAILLES = { revisions: { depart: 10, min: 5, max: 25 }, tri: { depart: 20, min: 10, max: 30 } }

export interface Contexte {
  maintenant: Date
  mots: Mot[]
  grammaire: PointGrammaire[]
  questions: Question[]
  cartes: Map<string, Carte>
  journal: Entree[]
  /** Faux pendant une pause de l’écoute (voir pauseEcoute.ts). */
  son: boolean
  /** Faux pendant une pause de l’écoute (voir pauseEcoute.ts). */
  audio: boolean
  /** Niveau visé dans les réglages : il choisit les textes et les dialogues. */
  niveauVise: Niveau
  /** Niveau acquis d'après le test, avec ceux d'avant (voir niveauAcquis). */
  acquis?: 5 | 4
  /** Date de la dernière remise à zéro : elle change l'ordre des mots, des questions, des textes et des dialogues. */
  graine?: string
  /** Décide des questions du test de niveau (voir graineTest). */
  graineTest?: string
  /** Présent quand le contexte est réduit à une épreuve (voir epreuves.ts). */
  epreuve?: Epreuve
  /** Pour chaque mot dont on demande la lecture : comment la demander (voir lecture.ts). */
  lectures?: Map<string, EtatLecture>
}

/** « rappel » : la phrase à écrire, au lieu de reconnaître la règle. Voir phraseAEcrire. */
export type Element = { genre: 'voir' | 'question' | 'tri' | 'qcm'; cle: string; rappel?: Ecrit }

/** Une carte prévue plus tard dans la journée compte déjà, sauf si son délai est de moins d'un jour. */
function estDue(c: Carte, maintenant: Date): boolean {
  if (c.due === null) return false
  if (c.due <= maintenant.getTime()) return true
  return c.intervalle >= 1 && jourDe(new Date(c.due)) <= jourDe(maintenant)
}

/** Cartes à réviser, la plus en retard d'abord, une seule par mot ou point de grammaire. */
export function cartesDues({ cartes, maintenant, son, mots, grammaire }: Contexte): Carte[] {
  const connus = new Set([...mots.map((m) => cleLire(m.id)), ...grammaire.map((g) => cleGrammaire(g.id))])
  const dues = [...cartes.values()]
    .filter((c) => connus.has(baseDe(c.cle)) && (son || !estEcoute(c.cle)) && estDue(c, maintenant))
    .sort((a, b) => a.due! - b.due! || (a.cle < b.cle ? -1 : 1))
  const pris = new Set<string>()
  return dues.filter((c) => !pris.has(baseDe(c.cle)) && pris.add(baseDe(c.cle)))
}

/** N5, N4 puis N3, et ensuite dans un ordre mélangé mais identique partout : la liste d'origine regroupe les mots qui se ressemblent. */
const ordre = (graine?: string) => {
  const melange = melangeFixe(graine)
  return (a: Mot, b: Mot) => b.niveau - a.niveau || melange(a.id, b.id)
}

export const motsAApprendre = ({ mots, cartes, graine }: Contexte) => mots.filter((m) => cartes.get(cleLire(m.id))?.etat === 'a_apprendre').sort(ordre(graine))
export const motsATrier = ({ mots, cartes, acquis, graine }: Contexte) => mots.filter((m) => !dejaAcquis(m.niveau, acquis) && !cartes.has(cleLire(m.id))).sort(ordre(graine))

/** Phrases à trou d'un point de grammaire. */
export const phrasesDe = (cle: string, questions: Question[]) =>
  questions.filter((q) => q.type === 'forme' && q.lien === cle && !q.test && !q.examen)
/** Dans l'ordre du fichier : une fiche peut s'appuyer sur les précédentes. */
const avecPhrases = ({ grammaire, questions }: Contexte, garder: (g: PointGrammaire) => boolean) => {
  const liens = new Set(questions.filter((q) => q.type === 'forme' && !q.test && !q.examen).map((q) => q.lien))
  return grammaire.filter((g) => garder(g) && liens.has(cleGrammaire(g.id)))
}
export const grammaireAApprendre = (c: Contexte) => avecPhrases(c, (g) => c.cartes.get(cleGrammaire(g.id))?.etat === 'a_apprendre')
/** Une règle se trie avec une phrase à trou : sans phrase, elle n'est pas proposée. */
export const grammaireATrier = (c: Contexte) => avecPhrases(c, (g) => !dejaAcquis(g.niveau, c.acquis) && !c.cartes.has(cleGrammaire(g.id)))

/** Le bloc suivant, ou null s'il n'y a rien à faire maintenant. */
export function choisirBloc(c: Contexte): TypeBloc | null {
  const dues = cartesDues(c).length
  if (dues >= SEUIL_REVISIONS) return 'revisions'
  let dernier: Entree | null = null
  for (const e of c.journal) if (!dernier || e.date > dernier.date) dernier = e
  const testEnCours = questionsTest(c).length > 0
  // Le test passe d'abord, un bloc sur deux pour ne pas enchaîner ses parties.
  if (testEnCours && dernier?.typeBloc !== 'test') return 'test'

  const reserve = motsAApprendre(c).length
  const reserveGrammaire = grammaireAApprendre(c).length
  const possibles: TypeBloc[] = []
  if (dues > 0) possibles.push('revisions')
  if (reserve > 0) possibles.push('nouveaux')
  if (reserveGrammaire > 0) possibles.push('grammaire')
  if (choisirQuestions(c).length > 0) possibles.push('questions')
  for (const t of ['lecture', 'ecoute'] as const) if (choisirTextes(t, c).length > 0) possibles.push(t)
  // En écoute, les mots arrivent seuls, une fois leur lecture acquise : rien à apprendre ni à trier.
  if (c.epreuve !== 'ecoute' && ((reserve < RESERVE_A_APPRENDRE && motsATrier(c).length > 0) || (reserveGrammaire < RESERVE_GRAMMAIRE && grammaireATrier(c).length > 0))) possibles.push('tri')
  if (possibles.length === 0 && testEnCours) return 'test'
  if (possibles.length === 0) return null

  const limite = c.maintenant.getTime() - 7 * JOUR
  const faits: Record<TypeBloc, Set<string>> = { revisions: new Set(), nouveaux: new Set(), tri: new Set(), grammaire: new Set(), questions: new Set(), lecture: new Set(), ecoute: new Set(), test: new Set() }
  for (const e of c.journal) if (Date.parse(e.date) >= limite) faits[e.typeBloc].add(e.bloc)
  const autres = possibles.filter((t) => t !== dernier?.typeBloc)
  return (autres.length ? autres : possibles).reduce((a, b) => (faits[b].size < faits[a].size ? b : a))
}

/** Nombre d'éléments pour tenir en trois minutes, d'après les 50 dernières réponses du même type. */
export function tailleBloc(type: 'revisions' | 'tri', journal: Entree[]): number {
  const { depart, min, max } = TAILLES[type]
  const durees = journal
    .filter((e) => e.typeBloc === type && e.resultat !== 'termine' && !estEcrit(e.element) && !estSaisie(e.element))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 50)
    .map((e) => Math.min(e.duree, DUREE_MAX))
  if (durees.length < 20) return depart
  const moyenne = Math.max(1, durees.reduce((a, b) => a + b, 0) / durees.length) + CORRECTION
  return Math.min(max, Math.max(min, Math.round(DUREE_BLOC / moyenne)))
}

export function melanger<T>(liste: T[], hasard: () => number = Math.random): T[] {
  const r = [...liste]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

export const alternerRappels = (niveau?: Niveau) => niveau === 5 || niveau === 4

/**
 * La phrase à écrire pour une règle due, ou undefined pour un QCM.
 * Une règle apprise en leçon et jamais révisée : son rappel. Aux niveaux N5 et N4, une phrase écrite ratée laisse la place à l'autre
 * à une révision d'un autre jour, jusqu'à une réussite écrite. Les QCM faits entre-temps n'y changent rien.
 */
function phraseAEcrire({ cle, etat }: Carte, { grammaire, maintenant }: Contexte, ecrits: Map<string, Entree>): Ecrit | undefined {
  if (!estGrammaire(cle)) return
  if (etat === 'apprise') return 'rappel'
  const regle = cle.slice(5), dernier = ecrits.get(regle)
  if (dernier?.resultat !== 'faux' || !alternerRappels(grammaire.find((g) => g.id === regle)?.niveau)) return
  if (jourDe(new Date(dernier.date)) >= jourDe(maintenant)) return
  return dernier.element === cleEcrit('rappel', regle) ? 'produire' : 'rappel'
}

/** La dernière phrase écrite de chaque règle. */
const derniersEcrits = (journal: Entree[]) =>
  new Map(journal.filter((e) => e.typeBloc === 'revisions' && estEcrit(e.element) && e.resultat !== 'termine').sort(comparer).map((e) => [e.element.split(':')[2], e]))

const enQcm = (q: Question): Element => ({ genre: 'qcm', cle: cleQuestion(q.id) })

export function composerBloc(type: TypeBloc, c: Contexte, hasard?: () => number): Element[] {
  if (type === 'tri') {
    const points = grammaireAApprendre(c).length < RESERVE_GRAMMAIRE ? grammaireATrier(c).slice(0, GRAMMAIRE_PAR_TRI).map((g) => cleGrammaire(g.id)) : []
    const mots = motsAApprendre(c).length < RESERVE_A_APPRENDRE ? motsATrier(c).map((m) => cleLire(m.id)) : []
    return [...points, ...mots].slice(0, tailleBloc('tri', c.journal)).map((cle) => ({ genre: 'tri', cle }))
  }
  if (type === 'test') return questionsTest(c).map(enQcm)
  if (type === 'questions') return choisirQuestions(c).map(enQcm)
  if (type === 'lecture' || type === 'ecoute') return choisirTextes(type, c).map(enQcm)
  if (type === 'revisions') {
    // Une carte « apprise » n'est due que le lendemain de la leçon : le rappel n'a jamais lieu le jour même.
    const ecrits = derniersEcrits(c.journal)
    return cartesDues(c).slice(0, tailleBloc('revisions', c.journal)).map((x) => {
      const rappel = phraseAEcrire(x, c, ecrits)
      return { genre: 'question', cle: x.cle, ...(rappel && { rappel }) }
    })
  }
  // Nouveautés en pause quand trop de cartes attendent.
  if (cartesDues(c).length > SEUIL_PAUSE) return []
  if (type === 'grammaire') {
    const point = grammaireAApprendre(c)[0]
    if (!point) return []
    const cle = cleGrammaire(point.id)
    return [{ genre: 'voir', cle }, ...melanger(phrasesDe(cle, c.questions), hasard).slice(0, PHRASES_PAR_LECON).map(enQcm)]
  }
  const cles = motsAApprendre(c).slice(0, MOTS_PAR_LECON).map((m) => cleLire(m.id))
  const tour1 = melanger(cles, hasard)
  const tour2 = melanger(cles, hasard)
  // Le même mot ne doit pas être demandé deux fois de suite.
  if (tour2.length > 1 && tour2[0] === tour1[tour1.length - 1]) tour2.push(tour2.shift()!)
  return [...cles.map((cle) => ({ genre: 'voir' as const, cle })), ...[...tour1, ...tour2].map((cle) => ({ genre: 'question' as const, cle }))]
}

/** File du bloc après une réponse : une carte ou une phrase de leçon ratée est redemandée à la fin. */
export function apresReponse(file: Element[], position: number, rate: boolean): Element[] {
  const e = file[position]
  if (!rate || (e.genre !== 'question' && e.genre !== 'qcm')) return file
  const restantes = file.slice(position + 1).filter((x) => x.cle === e.cle).length
  const dejaPosees = file.slice(0, position + 1).filter((x) => x.genre === e.genre && x.cle === e.cle).length
  // La correction vient de montrer la phrase : la redemande se fait en QCM.
  const { rappel: _, ...redemande } = e
  return restantes === 0 && dejaPosees <= RETOURS_MAX ? [...file, redemande] : file
}

/** Date de la prochaine carte à venir, pour l'écran vide. */
export function prochaineDate({ cartes, son, maintenant }: Contexte): number | null {
  let min: number | null = null
  for (const c of cartes.values()) {
    if (c.due !== null && c.due > maintenant.getTime() && (son || !estEcoute(c.cle)) && (min === null || c.due < min)) min = c.due
  }
  return min
}
