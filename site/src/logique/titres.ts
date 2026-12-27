const TITRES: Record<string, string | null> = {
  aujourdhui: null, lecons: 'Leçons', progres: 'Progrès', reglages: 'Réglages', erreurs: 'Erreurs', examen: 'Examen blanc',
}

/** Null : le nom du site suffit. Absent : la page donne elle-même son nom. */
export const titreDe = (page: string): string | null | undefined => TITRES[page]
export const titreOnglet = (nom: string | null) => (nom ? `${nom} · JLPT` : 'JLPT')
