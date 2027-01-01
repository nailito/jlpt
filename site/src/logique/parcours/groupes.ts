import n4 from './groupes-n4.ts'
import n5 from './groupes-n5.ts'

/** Plusieurs mots qui se comprennent ensemble. « avant » et « apres » : le texte qui doit toucher l’expression, sans ponctuation entre les deux. */
export type Groupe = [expression: string, lecture: string, sens: string, explication: string, avant?: string, apres?: string]
/** Par chapitre. */
export type Groupes = Record<string, Groupe[]>
export interface Element { mots: string[]; groupe?: Groupe }

export const groupes: Groupes = { ...n4, ...n5 }

const PONCTUATION = /[\p{P}\p{S}]/u
const serrer = (t = '') => t.replace(/\s/g, '')
const contexte = ([, , , , avant, apres]: Groupe) => serrer(avant).length + serrer(apres).length

/** Le groupe qui commence au mot i. Le plus long gagne, puis celui dont le contexte est le plus précis. */
function trouver(liste: Groupe[], mots: string[], i: number): Element | undefined {
  // Le contexte s’arrête à la ponctuation, même si elle est collée à un autre signe.
  const avant = mots.slice(0, i).join('').split(PONCTUATION).at(-1)!
  let choisi: Element | undefined
  for (let fin = i + 1; fin <= mots.length && !PONCTUATION.test(mots[fin - 1]); fin++) {
    const expression = mots.slice(i, fin).join(''), apres = mots.slice(fin).join('').split(PONCTUATION)[0]
    const groupe = expression ? liste.filter(g => serrer(g[0]) === expression && avant.endsWith(serrer(g[4])) && apres.startsWith(serrer(g[5])))
      .reduce<Groupe | undefined>((a, b) => a && contexte(a) >= contexte(b) ? a : b, undefined) : undefined
    // Chaque tour allonge l’expression : le dernier trouvé est le plus long.
    if (groupe) choisi = { mots: mots.slice(i, fin), groupe }
  }
  return choisi
}

/** Réunit les mots d’un segment déjà découpé par motsDe. Mis bout à bout, les éléments redonnent les mêmes mots dans le même ordre. */
export function grouper(id: string, mots: string[]): Element[] {
  const liste = Object.hasOwn(groupes, id) ? groupes[id] : []
  const nus = mots.map(serrer), elements: Element[] = []
  for (let i = 0; i < mots.length;) {
    const trouve = liste.length ? trouver(liste, nus, i) : undefined
    const n = trouve?.mots.length ?? 1
    elements.push({ mots: mots.slice(i, i + n), ...(trouve && { groupe: trouve.groupe }) })
    i += n
  }
  return elements
}
