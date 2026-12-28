import { cleLire, estEcoute, type Carte } from './cartes'
import { debutDuLendemain, jourDe } from './jours'
import { avecLecture, dejaAcquis, lectureDonnee, type Niveau } from './niveaux'
import { cleQuestion } from './questions'
import type { Entree, Mot, Question } from './types'

/**
 * Comment écrire un mot, d'après les réponses. Personne ne se juge : seules comptent les questions où sa lecture est à trouver, sans aide.
 * 1, pas encore connu : きのう
 * 2, en cours, sa lecture a été trouvée une fois : 昨日 avec きのう au-dessus
 * 3, connu, trouvée deux jours différents depuis la dernière erreur : 昨日 seul
 */
export type EtapeEcriture = 1 | 2 | 3
const JOURS_CONNU = 2

/** Les mots à l'étape 2 ou 3. Les autres sont à l'étape 1. */
export function etapesMots({ journal, mots, questions, vise, acquis }: { journal: Entree[]; mots: Mot[]; questions: Question[]; vise: Niveau; acquis?: 5 | 4 }): Map<string, 2 | 3> {
  const testes = new Map(mots.filter((m) => /[㐀-鿿々]/.test(m.ecriture)).map((m) => [cleLire(m.id), m]))
  const lues = new Map(questions.filter((q) => q.type === 'lecture_kanji' && q.lien).map((q) => [cleQuestion(q.id), q.lien!]))
  const liens = new Map(questions.filter((q) => q.lien).map((q) => [cleQuestion(q.id), q.lien!]))
  // Une faute dans une question marque aussi la carte de son mot, à la même date : elle est jugée par la question, pas deux fois.
  const parQuestion = new Set(journal.filter((e) => e.resultat === 'faux').map((e) => `${e.date} ${liens.get(e.element)}`))

  const reponses = new Map<string, { date: string; juste: boolean }[]>()
  for (const e of journal) {
    let cle: string | undefined, juste: boolean
    if (e.resultat === 'juste' || e.resultat === 'faux') {
      cle = lues.get(e.element)
      juste = e.resultat === 'juste'
      // Laissée vide dans un examen : elle ne dit rien.
      if (!juste && e.duree === 0) continue
    } else {
      if (estEcoute(e.element) || !['su', 'connu', 'rate', 'a_apprendre'].includes(e.resultat) || parQuestion.has(`${e.date} ${e.element}`)) continue
      cle = e.element
      juste = e.resultat === 'su' || e.resultat === 'connu'
      const mot = testes.get(cle)
      if (mot && lectureDonnee(mot, vise)) continue
    }
    if (!cle || !testes.has(cle)) continue
    if (!reponses.has(cle)) reponses.set(cle, [])
    reponses.get(cle)!.push({ date: e.date, juste })
  }

  const res = new Map<string, 2 | 3>()
  for (const [cle, mot] of testes) {
    const l = reponses.get(cle)?.sort((a, b) => (a.date < b.date ? -1 : 1)) ?? []
    const jours = new Set(l.slice(l.findLastIndex((r) => !r.juste) + 1).map((r) => jourDe(new Date(r.date))))
    if (jours.size >= JOURS_CONNU) res.set(mot.id, 3)
    else if (l.some((r) => r.juste) || dejaAcquis(mot.niveau, acquis)) res.set(mot.id, 2)
  }
  return res
}

/** Ce qu'il faut savoir pour écrire un morceau de phrase : son étape, et le mot qui la donne. */
export type Ecritures = Map<string, { etape: 2 | 3; mot: string }>
export const cleMorceau = (kanji: string, lecture: string) => `${kanji}|${lecture}`
/** 来る se lit aussi き et こ : 来ます, 来ない. */
const AUTRES_LECTURES: Record<string, string[]> = { '来る|くる': ['来|き', '来|こ'] }

/** 食べる fait connaître 食 lu た, dans toutes ses formes et dans 食べ物. Un morceau commun à deux mots prend l'étape la plus avancée. */
export function ecrituresDe(etapes: Map<string, 2 | 3>, motsParId: Map<string, Mot>): Ecritures {
  const res: Ecritures = new Map()
  for (const [id, etape] of etapes) {
    const mot = motsParId.get(id)!
    const morceaux = [...avecLecture(mot).matchAll(/｛(.+?)\|(.+?)｝/g)].map((m) => cleMorceau(m[1], m[2]))
    for (const c of [...morceaux, ...(AUTRES_LECTURES[id] ?? [])]) if (!(res.get(c)?.etape === 3)) res.set(c, { etape, mot: id })
  }
  return res
}

/**
 * evolue : chaque mot suit son étape.
 * lu : la lecture reste toujours visible, là où on apprend le mot.
 * examen : comme au vrai examen, rien ne change selon la personne.
 */
export type ModeEcriture = 'evolue' | 'lu' | 'examen'

/** ‹昨日|きのう› est un mot écrit en kana à l'examen : きのう, ou ｛昨日|きのう｝ dès l'étape 2. Quand tous sont en kanji, les espaces entre les mots partent. */
export function ecrire(texte: string, ecritures: Ecritures, mode: ModeEcriture): string {
  if (!texte.includes('‹')) return texte
  let enKana = 0
  const res = texte.replace(/‹(.+?)\|(.+?)›/g, (_, kanji: string, lecture: string) => {
    if (mode !== 'examen' && ecritures.has(cleMorceau(kanji, lecture))) return `｛${kanji}|${lecture}｝`
    enKana++
    return lecture
  })
  return enKana ? res : res.replace(/（\u3000）|\u3000/g, (t) => (t.length > 1 ? t : ''))
}

/** Un choix de vocabulaire avec ses kanji à côté, quand il en a. */
export const choixAvecKanji = (q: Question, c: string) => q.avecKanji?.choix?.[q.choix.indexOf(c)] ?? c

/** Le mot à montrer seul, sans sa lecture, ou null. */
export const motConnu = (kanji: string, lecture: string, ecritures: Ecritures, mode: ModeEcriture): string | null => {
  const e = mode === 'evolue' ? ecritures.get(cleMorceau(kanji, lecture)) : undefined
  return e?.etape === 3 ? e.mot : null
}

/** Un mot dont on a regardé la lecture revient le lendemain, au plus tard. Son score ne change pas. `aides` : date du dernier appui, par mot. */
export function avancerAides(cartes: Map<string, Carte>, aides: Map<string, string>): Map<string, Carte> {
  if (!aides.size) return cartes
  const res = new Map(cartes)
  for (const [id, date] of aides) {
    const cle = cleLire(id), due = debutDuLendemain(new Date(date)).getTime()
    // Un mot su sans avoir jamais eu de carte : il en reçoit une à vérifier.
    const carte = cartes.get(cle) ?? { cle, etat: 'connu' as const, due: null, intervalle: 0, rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0 }
    if (carte.etat !== 'a_apprendre' && (carte.due === null || carte.due > due)) res.set(cle, { ...carte, due })
  }
  return res
}
