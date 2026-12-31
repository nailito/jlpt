import { cartesDues, choisirBloc, SEUIL_PAUSE, type Contexte } from './blocs'
import { estEcoute, estGrammaire } from './cartes'
import { COMPETENCES, competenceDe, ETATS, estEcrit, estExamen, estQuestion, idQuestion, noteTest, resultatTest, suisJePret, testFini, type Competence } from './questions'
import type { Question } from './types'

/** Les trois épreuves du JLPT, dans l'ordre de l'examen. La lecture se passe avec la grammaire. */
export type Epreuve = 'vocabulaire' | 'grammaire' | 'ecoute'
export const EPREUVES: Epreuve[] = ['vocabulaire', 'grammaire', 'ecoute']
export const NOMS_EPREUVES: Record<Epreuve, string> = { vocabulaire: 'Vocabulaire et kanji', grammaire: 'Grammaire et lecture', ecoute: 'Écoute' }
const EPREUVE: Record<Competence, Epreuve> = { vocabulaire: 'vocabulaire', grammaire: 'grammaire', lecture: 'grammaire', ecoute: 'ecoute' }
const SEMAINE = 7 * 86_400_000

const epreuveCarte = (cle: string): Epreuve => (estGrammaire(cle) || cle.startsWith('lecon:g') ? 'grammaire' : estEcoute(cle) ? 'ecoute' : 'vocabulaire')
const epreuveQuestion = (q: Question) => EPREUVE[competenceDe(q)]

/** « partie » évite la confusion avec les séries d'erreurs, comme #/bloc/grammaire. */
export const adresseEpreuve = (e: Epreuve) => `#/bloc/partie/${e}`
export const epreuveDuHash = (hash: string) => EPREUVES.find((e) => hash === adresseEpreuve(e)) ?? null

/** Le même contexte, réduit à une épreuve : ses cartes, ses questions et ce qui y a déjà été fait. */
export function contexteEpreuve(epreuve: Epreuve, c: Contexte): Contexte {
  const questions = c.questions.filter((q) => epreuveQuestion(q) === epreuve)
  const ids = new Set(questions.map((q) => q.id))
  return {
    ...c, epreuve, questions,
    mots: epreuve === 'grammaire' ? [] : c.mots,
    grammaire: epreuve === 'grammaire' ? c.grammaire : [],
    cartes: new Map([...c.cartes].filter(([cle]) => epreuveCarte(cle) === epreuve)),
    journal: c.journal.filter((e) => e.element && (estEcrit(e.element) ? epreuve === 'grammaire' : estQuestion(e.element) ? ids.has(idQuestion(e.element)) : !estExamen(e.element) && epreuveCarte(e.element) === epreuve)),
  }
}

export type Raison = 'retard' | 'moins_avancee' | 'peu_travaillee'

/** Épreuve à faire en priorité : trop de révisions en attente, sinon la moins avancée, sinon la moins travaillée de la semaine, sinon la moins réussie au test de niveau. */
export function conseiller(c: Contexte, contextes = EPREUVES.map((e) => contexteEpreuve(e, c))): { epreuve: Epreuve; raison: Raison | null } | null {
  const etats = suisJePret(c.questions, c.journal, c.niveauVise).parties
  const limite = c.maintenant.getTime() - SEMAINE
  // Le test mesure, il n'entraîne pas : une fois fini, ses blocs ne comptent plus comme du travail sur une partie.
  const mesure = testFini(c)
  const lignes = mesure ? resultatTest(c.questions, c.journal, c.niveauVise) : []
  const possibles = contextes.filter((x) => choisirBloc(x) !== null).map((x) => ({
    epreuve: x.epreuve!,
    dues: cartesDues(x).length,
    etat: Math.min(...etats.filter((p) => EPREUVE[p.competence] === x.epreuve).map((p) => ETATS.indexOf(p.etat))),
    blocs: new Set(x.journal.filter((e) => Date.parse(e.date) >= limite && !(mesure && e.typeBloc === 'test')).map((e) => e.bloc)).size,
    test: Math.min(...COMPETENCES.filter((k) => EPREUVE[k] === x.epreuve).map((k) => noteTest(lignes, k))),
  }))
  if (!possibles.length) return null

  const retard = possibles.filter((p) => p.dues > SEUIL_PAUSE).sort((a, b) => b.dues - a.dues)[0]
  if (retard) return { epreuve: retard.epreuve, raison: 'retard' }
  const min = (l: typeof possibles, cle: 'etat' | 'blocs' | 'test') => l.filter((p) => p[cle] === Math.min(...l.map((x) => x[cle])))
  const faibles = min(possibles, 'etat')
  if (faibles.length === 1) return { epreuve: faibles[0].epreuve, raison: possibles.length > 1 ? 'moins_avancee' : null }
  const rares = min(faibles, 'blocs')
  const ratees = min(rares, 'test')
  return { epreuve: ratees[0].epreuve, raison: rares.length < faibles.length ? 'peu_travaillee' : ratees.length < rares.length ? 'moins_avancee' : null }
}
