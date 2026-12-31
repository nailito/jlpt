import type { Contexte, Element } from './blocs'
import { cleGrammaire, cleLire, comparer, melangeFixe } from './cartes'
import { jourDe } from './jours'
import { dejaAcquis, type Niveau } from './niveaux'
import { pluriel } from './pluriel'
import type { Entree, Question, Resultat, TypeBloc, TypeQuestion } from './types'

export const cleQuestion = (id: string) => `q:${id}`
export const estQuestion = (cle: string) => cle.startsWith('q:')
/** Une phrase écrite en révision : « q:rappel:hodo-nai » ou « q:produire:hodo-nai ». La règle garde sa note à part. */
export type Ecrit = 'rappel' | 'produire'
export const cleEcrit = (phrase: Ecrit, regle: string) => `q:${phrase}:${regle}`
export const estEcrit = (cle: string) => /^q:(rappel|produire):/.test(cle)
/** Une lecture tapée au clavier : « q:saisie:朝|あさ ». Elle seule prouve qu'on sait lire le mot. La carte et la question gardent leur note à part. */
export const cleSaisie = (idMot: string) => `q:saisie:${idMot}`
export const estSaisie = (cle: string) => cle.startsWith('q:saisie:')
/** Fin d'une épreuve d'examen blanc (voir examen.ts). */
export const estExamen = (cle: string) => cle.startsWith('examen:')
export const idQuestion = (cle: string) => cle.slice(2)

export type Cause = 'mot' | 'kanji' | 'grammaire' | 'comprehension' | 'ecoute'
export const CAUSES: Cause[] = ['mot', 'kanji', 'grammaire', 'comprehension', 'ecoute']
const CAUSE: Record<TypeQuestion, Cause> = {
  contexte: 'mot', paraphrase: 'mot', usage: 'mot', lecture_kanji: 'kanji', orthographe: 'kanji',
  forme: 'grammaire', ordre: 'grammaire', texte_trous: 'grammaire',
  lecture: 'comprehension', lecture_courte: 'comprehension', lecture_moyenne: 'comprehension', lecture_longue: 'comprehension', lecture_info: 'comprehension',
  ecoute: 'ecoute', ecoute_tache: 'ecoute', ecoute_points: 'ecoute', ecoute_generale: 'ecoute', ecoute_expression: 'ecoute', ecoute_reponse: 'ecoute', ecoute_dictee: 'ecoute',
}
export const causeDe = (q: Question) => CAUSE[q.type]
const aEcouter = (q: Question) => causeDe(q) === 'ecoute'

export type Competence = 'vocabulaire' | 'grammaire' | 'lecture' | 'ecoute'
export const COMPETENCES: Competence[] = ['vocabulaire', 'grammaire', 'lecture', 'ecoute']
const COMPETENCE: Record<Cause, Competence> = { mot: 'vocabulaire', kanji: 'vocabulaire', grammaire: 'grammaire', comprehension: 'lecture', ecoute: 'ecoute' }
export const competenceDe = (q: Question) => COMPETENCE[causeDe(q)]

/** Un bloc a surtout un type, complété par le suivant. */
const DU_PREMIER_TYPE = 5
const PAR_BLOC = 8
const MINIMUM = 5
/** Questions d'un bloc sur des mots ou des règles d'un niveau acquis, donc jamais triés. */
const CONTROLES = 2
/** Réponses de contrôle regardées pour confirmer un niveau acquis, et nombre à partir duquel elles comptent. */
const CONTROLES_REGARDES = 10
const CONTROLES_MIN = 6
const DERNIERES = 20
/** Questions d'une série d'erreurs. Un texte ou un dialogue prend plus de temps. */
export const SERIE: Record<Cause, number> = { mot: 8, kanji: 8, grammaire: 8, comprehension: 3, ecoute: 5 }
/** Types à lire ou à écouter : leur bloc, et le nombre de textes ou de dialogues pour tenir en trois minutes. */
const TEXTES: Partial<Record<TypeQuestion, { bloc: 'lecture' | 'ecoute'; nombre: number }>> = {
  lecture_courte: { bloc: 'lecture', nombre: 2 }, lecture_moyenne: { bloc: 'lecture', nombre: 1 },
  lecture_longue: { bloc: 'lecture', nombre: 1 }, lecture_info: { bloc: 'lecture', nombre: 1 },
  texte_trous: { bloc: 'lecture', nombre: 1 },
  ecoute_tache: { bloc: 'ecoute', nombre: 2 }, ecoute_points: { bloc: 'ecoute', nombre: 2 }, ecoute_generale: { bloc: 'ecoute', nombre: 2 },
  ecoute_expression: { bloc: 'ecoute', nombre: 5 }, ecoute_reponse: { bloc: 'ecoute', nombre: 5 }, ecoute_dictee: { bloc: 'ecoute', nombre: 5 },
}
/** Une dictée entraîne l'oreille, mais n'est pas à l'examen : elle ne dit pas si une partie est prête. */
const aLExamen = (q: Question) => q.type !== 'ecoute_dictee'
/** Réponses regardées pour dire si une partie est prête, et parts de réussite demandées. */
export const REPONSES_PRET = 40
const SEUIL_FRAGILE = 0.5
export const SEUIL_PRET = 0.7
/** Dernières réponses regardées pour passer des textes N5 aux textes N4. */
const REPONSES_N5 = 10
/** Avant ce délai, on se souvient de la réponse : la question ne mesure plus rien. */
const OUBLI = 30 * 86_400_000
/** Part de bonnes réponses à partir de laquelle un niveau est solide. */
const SEUIL_SOLIDE = 2 / 3
/** Jours différents de réussite avant qu'une faute quitte le carnet. */
const REUSSITES = 2

type Historique = Map<string, Entree[]>
const cache = new WeakMap<Entree[], Historique>()

/** Réponses par question, de la plus ancienne à la plus récente. */
export function historique(journal: Entree[]): Historique {
  const connu = cache.get(journal)
  if (connu) return connu
  const h: Historique = new Map()
  for (const e of journal.filter((x) => estQuestion(x.element)).sort(comparer)) {
    const id = idQuestion(e.element)
    if (h.has(id)) h.get(id)!.push(e)
    else h.set(id, [e])
  }
  cache.set(journal, h)
  return h
}

/** Tout le test de niveau, à la suite. */
export const ADRESSE_TEST = '#/bloc/test'

/** Forme d'un test, à chaque niveau : 4 questions de vocabulaire et kanji, 3 de grammaire, 2 de lecture et 3 d'écoute. */
const TEST: [TypeQuestion, number][] = [['lecture_kanji', 1], ['orthographe', 1], ['contexte', 1], ['paraphrase', 1], ['forme', 2], ['ordre', 1], ['lecture', 2], ['ecoute', 3]]

/** L'appareil qui a commencé le test décide du tirage : les autres le suivent après synchronisation. */
export function graineTest(journal: Entree[], appareil: string, repartirDe = ''): string {
  const premiere = journal.filter((e) => e.typeBloc === 'test').sort(comparer)[0]
  return `${repartirDe}${premiere?.appareil ?? appareil}`
}

/** Tire un test dans la réserve. Les questions déjà posées gardent leur place, les autres dépendent de la graine. */
function tirerTest(questions: Question[], journal: Entree[], graine?: string): Question[] {
  const rangs = new Map<string, number>()
  for (const e of journal.filter((x) => x.typeBloc === 'test' && estQuestion(x.element)).sort(comparer)) {
    if (!rangs.has(idQuestion(e.element))) rangs.set(idQuestion(e.element), rangs.size)
  }
  const rang = (q: Question) => rangs.get(q.id) ?? rangs.size
  const melange = melangeFixe(graine)
  const reserve = questions.filter((q) => q.test).sort((a, b) => rang(a) - rang(b) || melange(a.id, b.id))
  return [5, 4, 3].flatMap((niveau) => TEST.flatMap(([type, nombre]) => reserve.filter((q) => q.niveau === niveau && q.type === type).slice(0, nombre)))
}

export interface LigneTest { niveau: Niveau; competence: Competence; justes: number; faites: number; total: number }

const finie = (l: LigneTest) => l.total > 0 && l.faites === l.total
const solide = (l: LigneTest) => l.justes / l.total >= SEUIL_SOLIDE

/** Seule la première réponse compte. */
function lignesTest(test: Question[], journal: Entree[]): LigneTest[] {
  const reponses = historique(journal)
  return ([5, 4, 3] as const).flatMap((niveau) => COMPETENCES.map((competence) => {
    const l = test.filter((q) => q.niveau === niveau && competenceDe(q) === competence)
    const premieres = l.map((q) => reponses.get(q.id)?.find((e) => e.typeBloc === 'test')).filter((e) => e !== undefined)
    return { niveau, competence, justes: premieres.filter((e) => e.resultat === 'juste').length, faites: premieres.length, total: l.length }
  }))
}

/**
 * Niveaux posés dans une partie du test. Pour le N5 : le N5. Pour le N4 : N5 et N4. Pour le N3 : le N4 d'abord,
 * puis le N3 s'il est solide, le N5 sinon. Un N3 déjà commencé se finit.
 */
function niveauxPoses(lignes: LigneTest[], competence: Competence, vise: Niveau): Niveau[] {
  if (vise > 3) return vise === 5 ? [5] : [5, 4]
  const ligne = (niveau: Niveau) => lignes.find((l) => l.niveau === niveau && l.competence === competence)!
  return finie(ligne(4)) && !solide(ligne(4)) && !ligne(3).faites ? [5, 4] : [4, 3]
}

/** Questions du test sans réponse, dans l'ordre : elles dépendent des réponses déjà données. Celles d'écoute attendent la fin d'une pause (`audio` faux). */
export function questionsTest({ questions, journal, audio, niveauVise, graineTest }: Contexte): Question[] {
  const reponses = historique(journal)
  const test = tirerTest(questions, journal, graineTest)
  const lignes = lignesTest(test, journal)
  const reste = test.filter((q) => niveauxPoses(lignes, competenceDe(q), niveauVise).includes(q.niveau)
    && (audio || !aEcouter(q)) && !reponses.get(q.id)?.some((e) => e.typeBloc === 'test'))
  // Le premier niveau en entier : c'est lui qui décide de la suite.
  const premier = niveauVise === 3 ? 4 : 5
  const suite = reste.filter((q) => q.niveau !== premier)
  return [...reste.filter((q) => q.niveau === premier), ...COMPETENCES.flatMap((c) => suite.filter((q) => competenceDe(q) === c))]
}

/** Une pause de l'écoute retarde des questions : elle ne finit pas le test. */
export const testFini = (c: Contexte) => questionsTest({ ...c, audio: true }).length === 0

/** Ce qui reste du test, écoute en pause comprise, et comment le dire. */
export function resteTest(c: Contexte): { nb: number; commence: boolean; texte: string } {
  const nb = questionsTest({ ...c, audio: true }).length
  const commence = c.journal.some((e) => e.typeBloc === 'test')
  return { nb, commence, texte: commence ? pluriel(nb, 'question restante', 'questions restantes') : pluriel(nb, 'question', 'questions') }
}

/** Résultat du test par niveau et par compétence. Une partie hors du test reste affichée si elle avait été finie. */
export function resultatTest(questions: Question[], journal: Entree[], vise: Niveau): LigneTest[] {
  const lignes = lignesTest(tirerTest(questions, journal), journal)
  return lignes.filter((l) => finie(l) || niveauxPoses(lignes, l.competence, vise).includes(l.niveau))
}

/** Plus haut niveau solide, en partant du plus bas sans en sauter. Null tant que la compétence n'est pas finie. */
export function niveauSolide(lignes: LigneTest[], competence: Competence): 5 | 4 | 3 | 'aucun' | null {
  const l = lignes.filter((x) => x.competence === competence && x.total > 0)
  if (!l.length || l.some((x) => x.faites < x.total)) return null
  let res: 5 | 4 | 3 | 'aucun' = 'aucun'
  for (const x of l) {
    if (x.justes / x.total < SEUIL_SOLIDE) break
    res = x.niveau
  }
  return res
}

/** Niveau estimé par le test : le vocabulaire et la grammaire doivent tenir tous les deux. Null tant qu'ils ne sont pas finis. */
export function estimerNiveau(lignes: LigneTest[]): Niveau | 'aucun' | null {
  const v = niveauSolide(lignes, 'vocabulaire'), g = niveauSolide(lignes, 'grammaire')
  if (v === null || g === null) return null
  return v === 'aucun' || g === 'aucun' ? 'aucun' : Math.max(v, g) as Niveau
}

/**
 * Résultat d'une compétence au test : son niveau solide d'abord, puis sa part de bonnes réponses.
 * Sans résultat complet, elle ne passe pas pour faible.
 */
export function noteTest(lignes: LigneTest[], competence: Competence): number {
  const niveau = niveauSolide(lignes, competence)
  if (niveau === null) return Infinity
  const l = lignes.filter((x) => x.competence === competence)
  const somme = (cle: 'justes' | 'total') => l.reduce((n, x) => n + x[cle], 0)
  return (niveau === 'aucun' ? 0 : 6 - niveau) + somme('justes') / somme('total') / 2
}

/** Part de réussite des dernières questions de contrôle d'un niveau : celles sur un mot ou une règle jamais travaillés. Null s'il y en a trop peu. */
function reussiteControles(niveau: Niveau, { questions, journal, mots, grammaire }: Pick<Contexte, 'questions' | 'journal' | 'mots' | 'grammaire'>): number | null {
  const cles = new Set([...mots.filter((m) => m.niveau === niveau).map((m) => cleLire(m.id)), ...grammaire.filter((g) => g.niveau === niveau).map((g) => cleGrammaire(g.id))])
  const liens = new Map(questions.filter((q) => q.lien && cles.has(q.lien)).map((q) => [cleQuestion(q.id), q.lien!]))
  const debut = new Map<string, string>()
  for (const e of journal) if (cles.has(e.element) && !(debut.get(e.element)! <= e.date)) debut.set(e.element, e.date)
  const l = journal.filter((e) => {
    // Une question laissée vide dans un examen (durée nulle) ne dit rien.
    const lien = e.typeBloc === 'questions' && e.duree > 0 ? liens.get(e.element) : undefined
    // Une faute marque la carte à la même date : elle reste un contrôle.
    return lien !== undefined && !(debut.get(lien)! < e.date)
  }).sort(comparer).slice(-CONTROLES_REGARDES)
  return l.length < CONTROLES_MIN ? null : l.filter((e) => e.resultat === 'juste').length / l.length
}

/** Niveau dont on saute le tri : estimé par le test, au-dessous du niveau visé, et pas démenti par les questions de contrôle. */
export function niveauAcquis(c: Pick<Contexte, 'questions' | 'journal' | 'mots' | 'grammaire' | 'niveauVise'>): 5 | 4 | undefined {
  const estime = estimerNiveau(resultatTest(c.questions, c.journal, c.niveauVise))
  if (estime === null || estime === 'aucun') return undefined
  let acquis: 5 | 4 | undefined
  for (const n of [5, 4] as const) {
    if (n < estime || n <= c.niveauVise || (reussiteControles(n, c) ?? 1) < SEUIL_SOLIDE) break
    acquis = n
  }
  return acquis
}

/** Types à travailler : jamais vus d'abord, puis du plus faible au plus fort sur les dernières réponses. */
function classerTypes(possibles: Question[], questions: Question[], reponses: Historique): TypeQuestion[] {
  const parType = new Map<TypeQuestion, Entree[]>()
  for (const q of questions) {
    const r = reponses.get(q.id)
    if (r) parType.set(q.type, [...(parType.get(q.type) ?? []), ...r])
  }
  const taux = (t: TypeQuestion) => {
    const r = parType.get(t)?.sort(comparer).slice(-DERNIERES)
    return r ? r.filter((e) => e.resultat === 'juste').length / r.length : -1
  }
  return [...new Set(possibles.map((q) => q.type))].map((t) => ({ t, taux: taux(t) })).sort((a, b) => a.taux - b.taux).map((x) => x.t)
}

/** Questions du bloc suivant : un type jamais vu, sinon le plus faible. Vide s'il n'y en a pas assez. */
export function choisirQuestions({ questions, journal, cartes, maintenant, mots, grammaire, acquis, graine }: Contexte): Question[] {
  const melange = melangeFixe(graine)
  const reponses = historique(journal)
  const aujourdhui = jourDe(maintenant)
  const derniere = (q: Question) => reponses.get(q.id)?.at(-1)?.date ?? ''
  const parAnciennete = (a: Question, b: Question) => (derniere(a) < derniere(b) ? -1 : derniere(a) > derniere(b) ? 1 : melange(a.id, b.id))
  const posables = questions.filter((q) => {
    if (q.test || q.examen || !q.lien || TEXTES[q.type]) return false
    const d = derniere(q)
    return !d || jourDe(new Date(d)) !== aujourdhui
  })
  const possibles = posables.filter((q) => {
    const etat = cartes.get(q.lien!)?.etat
    // Seulement ce qui a déjà été travaillé, et pas juste après la leçon.
    return etat && etat !== 'a_apprendre' && etat !== 'apprise'
  })

  const types = classerTypes(possibles, questions, reponses)
  const choisies: Question[] = []
  const liens = new Set<string>()
  types.forEach((t, rang) => {
    const file = possibles.filter((q) => q.type === t).sort(parAnciennete)
    for (const q of file) {
      if (choisies.length >= (rang === 0 && types.length > 1 ? DU_PREMIER_TYPE : PAR_BLOC)) break
      // Une question peut donner la réponse d'une autre sur le même mot.
      if (liens.has(q.lien!)) continue
      liens.add(q.lien!)
      choisies.push(q)
    }
  })
  if (choisies.length < MINIMUM) return []

  // Le niveau est celui du mot ou de la règle : une question peut être d'un autre niveau.
  const sautes = new Set([
    ...mots.filter((m) => dejaAcquis(m.niveau, acquis)).map((m) => cleLire(m.id)),
    ...grammaire.filter((g) => dejaAcquis(g.niveau, acquis)).map((g) => cleGrammaire(g.id)),
  ])
  const controles: Question[] = []
  for (const q of posables.filter((x) => sautes.has(x.lien!) && !cartes.has(x.lien!)).sort(parAnciennete)) {
    if (controles.length >= CONTROLES) break
    if (controles.some((x) => x.lien === q.lien)) continue
    controles.push(q)
  }
  return [...choisies.slice(0, PAR_BLOC - controles.length), ...controles]
}

/** Les textes ou dialogues N5 sont réussis par le test de niveau, ou par les dix dernières réponses au N5 ou au N4 (7 justes). */
function textesN5Reussis(bloc: 'lecture' | 'ecoute', questions: Question[], journal: Entree[]): boolean {
  const test = resultatTest(questions, journal, 4).find((l) => l.niveau === 5 && l.competence === bloc)
  if (test && test.total > 0 && test.faites === test.total && test.justes / test.total >= SEUIL_SOLIDE) return true
  const reponses = historique(journal)
  return [5, 4].some((niveau) => {
    const r = questions
      .filter((q) => !q.test && aLExamen(q) && q.niveau === niveau && TEXTES[q.type]?.bloc === bloc)
      .flatMap((q) => reponses.get(q.id) ?? []).sort(comparer).slice(-REPONSES_N5)
    return r.length === REPONSES_N5 && r.filter((e) => e.resultat === 'juste').length / REPONSES_N5 >= SEUIL_PRET
  })
}

/** Textes ou dialogues du bloc suivant, d'un seul type et avec toutes leurs questions restantes. */
export function choisirTextes(bloc: 'lecture' | 'ecoute', c: Contexte): Question[] {
  const { questions, journal, maintenant, audio, niveauVise, graine } = c
  const melange = melangeFixe(graine)
  if (bloc === 'ecoute' && !audio) return []
  // Le test de niveau d'abord, au moins pour cette partie.
  if (questionsTest(c).some((q) => competenceDe(q) === bloc)) return []
  // Au niveau visé. En visant le N4, on commence par le N5 tant qu'il n'est pas réussi, et les textes N3 s'ouvrent quand la partie est prête.
  const n3 = niveauVise === 3 || niveauVise === 4 && suisJePret(questions, journal, 4).parties.some((p) => p.competence === bloc && p.etat === 'pret')
  const auNiveau = (q: Question) => q.niveau === niveauVise || (n3 && q.niveau === 3)
  const reponses = historique(journal)
  const aujourdhui = jourDe(maintenant)
  const derniere = (q: Question) => reponses.get(q.id)?.at(-1)?.date ?? ''
  const posables = questions.filter((q) => !q.test && !q.examen && TEXTES[q.type]?.bloc === bloc && (!derniere(q) || jourDe(new Date(derniere(q))) !== aujourdhui))
  const n5 = niveauVise === 4 && !textesN5Reussis(bloc, questions, journal) ? posables.filter((q) => q.niveau === 5) : []
  const possibles = n5.length ? n5 : posables.filter(auNiveau)

  const parId = new Map(questions.map((q) => [q.id, q]))
  const precedente = journal.filter((e) => e.typeBloc === bloc && estQuestion(e.element)).sort(comparer).at(-1)
  const typePrecedent = precedente && parId.get(idQuestion(precedente.element))?.type
  const types = classerTypes(possibles, questions, reponses)
  const type = types.find((t) => t !== typePrecedent) ?? types[0]
  if (!type) return []

  const groupes = new Map<string, Question[]>()
  for (const q of possibles) if (q.type === type) groupes.set(q.groupe ?? q.id, [...(groupes.get(q.groupe ?? q.id) ?? []), q])
  const plusAncienne = (l: Question[]) => l.map(derniere).sort()[0]
  return [...groupes].map(([nom, l]) => ({ nom, l, date: plusAncienne(l) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : melange(a.nom, b.nom)))
    .slice(0, TEXTES[type]!.nombre).flatMap((g) => g.l)
}

export type EtatPartie = 'trop_tot' | 'fragile' | 'pret'
/** Du moins au plus avancé. */
export const ETATS: EtatPartie[] = ['trop_tot', 'fragile', 'pret']
export interface Partie {
  competence: Competence
  etat: EtatPartie
  reponses: number
  justes: number
  /** Juste ou non, de la plus ancienne à la plus récente. */
  suite: boolean[]
}

/** Estimation par partie de l'examen, sur les dernières réponses au niveau visé. L'état global est celui de la partie la plus faible. */
export function suisJePret(questions: Question[], journal: Entree[], niveau: 5 | 4 | 3): { parties: Partie[]; global: EtatPartie } {
  const reponses = historique(journal)
  const parties = COMPETENCES.map((competence): Partie => {
    const r = questions
      .filter((q) => q.niveau === niveau && aLExamen(q) && competenceDe(q) === competence)
      .flatMap((q) => (reponses.get(q.id) ?? []).filter((e, i, l) => i === 0 || Date.parse(e.date) - Date.parse(l[i - 1].date) >= OUBLI))
      .sort(comparer).slice(-REPONSES_PRET)
    const suite = r.map((e) => e.resultat === 'juste')
    const justes = suite.filter(Boolean).length
    const taux = justes / REPONSES_PRET
    return { competence, reponses: r.length, justes, suite, etat: r.length < REPONSES_PRET || taux < SEUIL_FRAGILE ? 'trop_tot' : taux < SEUIL_PRET ? 'fragile' : 'pret' }
  })
  return { parties, global: ETATS[Math.min(...parties.map((p) => ETATS.indexOf(p.etat)))] }
}

/** Lignes du journal pour une réponse. */
export function effets(type: TypeBloc, q: Question, juste: boolean): { element: string; resultat: Resultat }[] {
  if (type === 'grammaire') return [{ element: q.lien!, resultat: juste ? 'su' : 'rate' }]
  const reponse = { element: cleQuestion(q.id), resultat: juste ? 'juste' : 'faux' } as const
  // Une réussite peut être due au hasard : elle ne touche pas la carte.
  return juste || !q.lien ? [reponse] : [reponse, { element: q.lien, resultat: 'rate' }]
}

export interface Erreur { question: Question; cause: Cause; reussites: number; refaiteAujourdhui: boolean }

/** Carnet d'erreurs, la faute la plus ancienne d'abord. */
export function erreurs(questions: Question[], journal: Entree[], maintenant: Date): Erreur[] {
  const reponses = historique(journal)
  const res: (Erreur & { depuis: string })[] = []
  for (const question of questions) {
    const r = reponses.get(question.id)
    const faute = r?.findLastIndex((e) => e.resultat === 'faux') ?? -1
    if (!r || faute < 0) continue
    const jours = new Set(r.slice(faute + 1).map((e) => jourDe(new Date(e.date))))
    if (jours.size < REUSSITES) res.push({ question, cause: causeDe(question), reussites: jours.size, refaiteAujourdhui: jours.has(jourDe(maintenant)), depuis: r[faute].date })
  }
  return res.sort((a, b) => (a.depuis < b.depuis ? -1 : 1)).map(({ depuis: _, ...e }) => e)
}

export const aRevoir = (liste: Erreur[]) => liste.filter((e) => !e.refaiteAujourdhui).length

export function texteCarnet(liste: Erreur[]): string {
  const nb = aRevoir(liste)
  return nb ? `${nb} à revoir` : liste.length ? 'Terminé pour aujourd’hui' : 'Rien à revoir'
}

/** Série sur une seule cause. Refaire deux fois une faute le même jour ne la ferait pas sortir du carnet. */
export function composerSerie(cause: Cause, { questions, journal, maintenant, audio }: Contexte): Element[] {
  return erreurs(questions, journal, maintenant)
    .filter((e) => e.cause === cause && !e.refaiteAujourdhui && (audio || !aEcouter(e.question)))
    .slice(0, SERIE[cause])
    .map((e) => ({ genre: 'qcm', cle: cleQuestion(e.question.id) }))
}
