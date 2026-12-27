export interface Rect { left: number; top: number; width: number; height: number }
export type Placement =
  | { position: 'centre' }
  | { position: 'dessus' | 'dessous'; left: number; top: number; pointe: number | null; maxHauteur: number | null }

const MARGE = 16
const ECART = 16
/** En dessous, une bulle rétrécie ne se lit plus. */
const MINIMUM = 120
/** La flèche reste à l'écart des coins arrondis. */
const COIN = 24

const borner = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))

/** `vue` est la partie visible de la page, dans le même repère que la cible. */
export function placerBulle(cible: Rect | null, bulle: { width: number; height: number }, vue: Rect): Placement {
  if (!cible) return { position: 'centre' }
  const haut = vue.top + MARGE, bas = vue.top + vue.height - MARGE
  const milieu = cible.left + cible.width / 2
  const fin = cible.top + cible.height
  const left = borner(milieu - bulle.width / 2, vue.left + MARGE, vue.left + vue.width - MARGE - bulle.width)
  const hauteur = Math.min(bulle.height, bas - haut)
  const reduite = (h: number) => (h < bulle.height ? h : null)
  const pointe = cible.left < left + bulle.width && cible.left + cible.width > left ? borner(milieu - left, COIN, bulle.width - COIN) : null

  const dessus = (top: number, fleche: boolean, maxHauteur: number | null): Placement =>
    ({ position: 'dessus', left, top, pointe: fleche ? pointe : null, maxHauteur })
  const dessous = (top: number, fleche: boolean, maxHauteur: number | null): Placement =>
    ({ position: 'dessous', left, top, pointe: fleche ? pointe : null, maxHauteur })

  // Cible hors de l'écran : la bulle attend au bord, du côté où la cible est partie.
  if (cible.top >= vue.top + vue.height) return dessus(bas - hauteur, false, reduite(hauteur))
  if (fin <= vue.top) return dessous(haut, false, reduite(hauteur))

  const placeDessous = bas - (fin + ECART), placeDessus = cible.top - ECART - haut
  if (bulle.height <= placeDessous) return dessous(fin + ECART, true, null)
  if (bulle.height <= placeDessus) return dessus(cible.top - ECART - bulle.height, true, null)

  // Pas assez de place : la bulle défile sur elle-même, sans flèche, pour laisser la cible libre.
  if (Math.max(placeDessous, placeDessus) >= MINIMUM) {
    return placeDessous >= placeDessus ? dessous(fin + ECART, false, placeDessous) : dessus(haut, false, placeDessus)
  }

  // La cible remplit l'écran : la bulle se range à l'opposé de son milieu.
  const h = Math.min(bulle.height, vue.height * 0.45)
  return cible.top + cible.height / 2 < vue.top + vue.height / 2
    ? dessous(bas - h, false, reduite(h))
    : dessus(haut, false, reduite(h))
}
