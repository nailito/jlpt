/** Ce que chaque entrée de l'historique du navigateur retient (history.state). */
export interface EtatNavigation {
  /** Propre à cet écran : sa hauteur de défilement est rangée sous cette clé. */
  cle: string
  /** Place dans l'historique, depuis l'ouverture du site. */
  rang: number
  /** Entrée ajoutée à la même adresse pour que retour prévienne l'écran au lieu de le quitter. */
  garde?: true
  /** Écrans d'où l'on vient, le plus ancien d'abord. */
  pile: { adresse: string; rang: number }[]
  /** Ce que l'écran doit retrouver : niveau choisi, partie ouverte. */
  vue?: Record<string, unknown>
}

const PILE_MAX = 50

export const adresseDe = (hash: string) => (hash.length > 2 ? hash : '#/aujourdhui')

export function lireEtat(x: unknown): EtatNavigation | null {
  const e = x as EtatNavigation | null | undefined
  return typeof e?.cle === 'string' && Number.isInteger(e.rang) && Array.isArray(e.pile)
    && e.pile.every((p) => typeof p?.adresse === 'string' && Number.isInteger(p.rang)) ? e : null
}

/** L'entrée d'un écran ouvert par un lien, depuis l'écran `avant` qui était à `adresse`. */
export const entreeSuivante = (avant: EtatNavigation, adresse: string, cle: string): EtatNavigation =>
  ({ cle, rang: avant.rang + 1, pile: [...avant.pile, { adresse, rang: avant.rang }].slice(-PILE_MAX) })

/** Nombre de pas jusqu'à l'écran précédent, ou null si le site s'est ouvert ici. */
export const pasPrecedent = ({ pile, rang }: EtatNavigation): number | null => (pile.length ? pile.at(-1)!.rang - rang : null)

/** Nombre de pas jusqu'à la dernière visite d'une adresse, ou null si on n'y est pas passé. */
export function pasVers({ pile, rang }: EtatNavigation, adresse: string): number | null {
  const p = pile.findLast((x) => x.adresse === adresse)
  return p ? p.rang - rang : null
}
