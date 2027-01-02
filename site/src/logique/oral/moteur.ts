import { melanger } from '../blocs'
import type { EvaluationOrale } from './types'

/** Un test d'écoute, hors progression : rien n'est enregistré. Aucun résultat ne sort d'ici avant la dernière réponse. */
export interface PartieOrale {
  evaluation: EvaluationOrale
  /** Pour chaque question, l'ordre d'affichage de ses choix. Tiré une fois : il ne change plus, correction comprise. */
  ordres: number[][]
  /** Le dialogue est allé jusqu'au bout au moins une fois. */
  ecoute: boolean
  /** Le rang du choix dans les données, ou null pour « Je ne sais pas ». */
  reponses: (number | null)[]
}

export const fichierOral = (id: string) => 'lecon-oral-' + id

export const commencer = (evaluation: EvaluationOrale, hasard?: () => number): PartieOrale =>
  ({ evaluation, ordres: evaluation.questions.map(q => melanger(q.choix.map((_, i) => i), hasard)), ecoute: false, reponses: [] })

export const ecouter = (p: PartieOrale): PartieOrale => p.ecoute ? p : { ...p, ecoute: true }
export const finie = (p: PartieOrale) => p.reponses.length >= p.evaluation.questions.length

/** `rang` est la question affichée : un double envoi ne répond pas aussi à la suivante. */
export function repondre(p: PartieOrale, rang: number, choisi: number | null): PartieOrale {
  if (!p.ecoute || finie(p) || rang !== p.reponses.length) return p
  if (choisi !== null && p.evaluation.questions[rang].choix[choisi] === undefined) return p
  return { ...p, reponses: [...p.reponses, choisi] }
}

/** Null tant qu'il reste une question. « Je ne sais pas » compte comme une erreur. */
export function corriger(p: PartieOrale) {
  if (!finie(p)) return null
  const lignes = p.evaluation.questions.map((question, i) => ({ question, choisi: p.reponses[i], juste: p.reponses[i] === question.juste }))
  return {
    lignes,
    justes: lignes.filter(l => l.juste).length,
    /** Pour chaque réplique, les questions dont elle donne la réponse. */
    repliques: p.evaluation.repliques.map((replique, i) => ({ replique, questions: lignes.flatMap((l, n) => l.question.preuves.includes(i) ? [n] : []) })),
  }
}
