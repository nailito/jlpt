import type { Element } from './blocs'
import { estEcoute } from './cartes'
import { estQuestion, idQuestion } from './questions'
import type { Question } from './types'

/** « Je ne peux pas écouter » : les exercices d'écoute attendent. Rien n'est noté, ils reviennent tels quels. */
export const DUREE_PAUSE = 15 * 60_000

/** Fin de la pause gardée sur l'appareil. Null si elle est passée, illisible, ou trop loin parce que l'heure de l'appareil a changé. */
export function lirePause(texte: string | null, maintenant: number): number | null {
  const fin = Number(texte)
  return fin > maintenant && fin <= maintenant + DUREE_PAUSE ? fin : null
}

/** Se fait à l'oreille : un dialogue, ou un mot entendu. */
export const seFaitALOreille = (e: Element, questions: Map<string, Question>): boolean =>
  estQuestion(e.cle) ? !!questions.get(idQuestion(e.cle))?.audio : e.genre === 'question' && estEcoute(e.cle)

/** La suite d'un exercice sans l'écoute, à partir de la question en cours. */
export const sansEcoute = (file: Element[], position: number, questions: Map<string, Question>): Element[] =>
  file.filter((e, i) => i < position || !seFaitALOreille(e, questions))
