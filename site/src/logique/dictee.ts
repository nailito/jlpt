import { melanger } from './blocs'
import type { Question } from './types'

/** Tous les morceaux à l'écran, avec ceux en trop, jamais déjà dans le bon ordre. */
export function melangerDictee({ morceaux = [], pieges = [] }: Question, hasard?: () => number): string[] {
  const tous = [...morceaux, ...pieges]
  for (let i = 0; i < 20; i++) {
    const m = melanger(tous, hasard)
    if (!m.join('').includes(morceaux.join(''))) return m
  }
  return tous.reverse()
}

/** Juste seulement si c'est la phrase entendue : un autre ordre correct n'est pas ce qui a été dit. */
export const dicteeJuste = ({ morceaux = [] }: Question, reponse: string[]) => reponse.join('') === morceaux.join('')
