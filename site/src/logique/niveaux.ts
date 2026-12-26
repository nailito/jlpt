import type { Reglages } from './types'

export type Niveau = 5 | 4 | 3

/** Niveau que la personne dit maîtriser. Le N4 comprend le N5. */
export const niveauAcquis = (r: Reglages): 5 | 4 | undefined => (r.acquis === 'N4' ? 4 : r.acquis === 'N5' ? 5 : undefined)

export const declareAcquis = (niveau: Niveau, acquis: 5 | 4 | undefined) => acquis !== undefined && niveau >= acquis

/** Le test de niveau porte sur le niveau visé et celui d'avant. */
export const niveauxTest = (vise: 4 | 3): Niveau[] => (vise === 4 ? [5, 4] : [4, 3])

/** Réglage à garder quand un niveau déclaré acquis est à revoir. */
export const acquisInferieur = (a: 5 | 4): 'N5' | undefined => (a === 4 ? 'N5' : undefined)
