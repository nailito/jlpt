import type { Entree, Mot, PointGrammaire, Question, Resultat, TypeBloc } from '../src/logique/types'

let n = 0
export const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
export const JOUR = 86_400_000
export const T0 = new Date(2027, 0, 11, 12, 0, 0).getTime()

export function entree(element: string, resultat: Resultat, t: number, plus: Partial<Entree> = {}): Entree {
  const typeBloc: TypeBloc = resultat === 'connu' || resultat === 'a_apprendre' ? 'tri' : 'revisions'
  return { id: uuid(), appareil: 'mac', date: new Date(t).toISOString(), bloc: uuid(), typeBloc, element, resultat, duree: 5000, ...plus }
}

export const mots = (nb: number, niveau: 5 | 4 | 3 = 5): Mot[] =>
  Array.from({ length: nb }, (_, i) => ({ id: `m${niveau}-${i}|m`, ecriture: `m${niveau}-${i}`, lecture: 'm', niveau, sens: ['x'], kanji: [] }))

export const point = (id: string, niveau: 5 | 4 | 3 = 5): PointGrammaire => ({ id, titre: id, niveau, sens: 'x', formation: 'x', explication: 'x' })
export const question = (id: string, plus: Partial<Question> = {}): Question =>
  ({ id, type: 'contexte', niveau: 4, phrase: 'x', choix: ['a', 'b', 'c', 'd'], raisons: ['x', 'x', 'x'], explication: 'x', ...plus })
