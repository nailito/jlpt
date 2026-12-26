export type Niveau = 5 | 4 | 3

/** Le test a montré que ce niveau est acquis. Le N4 comprend le N5. */
export const dejaAcquis = (niveau: Niveau, acquis: 5 | 4 | undefined) => acquis !== undefined && niveau >= acquis
