import { estLecon, type QuestionLecon } from './lecons'
import type { Exercice } from './lecons-grammaire'
import type { Niveau } from './niveaux'
import { niveauSolide, type LigneTest } from './questions'
import type { Entree } from './types'

/** La suite du test de niveau quand il est bon : une ou deux questions par leçon. Tout juste, elle est « Déjà su ». À la première erreur, elle reste à faire. */

export const adressePlacement = (sorte: 'kanji' | 'grammaire', niveau: Niveau) => `#/lecon/placement/${sorte}/${niveau}`

/** Proposé seulement quand le test de niveau est bon : sinon, les leçons se font dans l'ordre. */
export function placementUtile(sorte: 'kanji' | 'grammaire', niveau: Niveau, lignes: LigneTest[]): boolean {
  const solide = niveauSolide(lignes, sorte === 'kanji' ? 'vocabulaire' : 'grammaire')
  return solide !== null && solide !== 'aucun' && niveau >= solide
}

/** Leçons du niveau ni faites, ni déjà passées par un test : le placement reprend où il s'est arrêté. */
export function leconsAPlacer<T extends { id: string; niveau: Niveau }>(lecons: T[], journal: Entree[], niveau: Niveau): T[] {
  const vues = new Set(journal.filter((e) => estLecon(e.element)).map((e) => e.element.slice(6)))
  return lecons.filter((l) => l.niveau === niveau && !vues.has(l.id))
}

/** Deux questions qui se ressemblent le moins possible : pas le même sujet, et si possible pas le même type. */
function deux<T extends { type: string }>(liste: T[], sujet: (x: T) => string): T[] {
  const [a, ...reste] = liste
  if (!a) return []
  const autres = reste.filter((x) => sujet(x) !== sujet(a))
  const b = autres.find((x) => x.type !== a.type) ?? autres[0] ?? reste[0]
  return b ? [a, b] : [a]
}

const kanjiDe = (q: QuestionLecon) => q.mot.ecriture.match(/[㐀-鿿]/g)?.join('') ?? q.mot.id
export const placerKanji = (quiz: QuestionLecon[]) => deux(quiz, kanjiDe)
/** Sans remise en ordre : trop longue pour une question rapide. */
export const placerGrammaire = (exercices: Exercice[]) => deux(exercices.filter((e) => e.type !== 'ordre'), (e) => e.regle)
