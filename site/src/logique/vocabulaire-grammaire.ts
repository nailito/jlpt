// Import nommé : le reste du fichier (révisions, phrases à écrire) n'est pas lu ici.
import { lecons } from '../donnees/lexique-grammaire.json'
import { etatsLecons } from './lecons'
import type { LeconGrammaire } from './lecons-grammaire'
import { lecturesDuMot } from './lectures-mot'
import type { Place } from './reprise'
import type { Entree, Mot } from './types'

const motsParLecon: Record<string, { dialogue: string[][]; exemples: string[][] }> = lecons

/** Les sens sans leur nuance : « je » et « moi (formel) » disent la même chose que « je » et « moi ». */
const sensNus = (m: Mot) => [...new Set(m.sens.map((s) => s.replace(/\s*\(.*?\)/g, '').trim()))].sort().join('|')

/** Le même mot sous une autre lecture, sans rien de neuf à comprendre : 明日 se lit あした ou あす.
 *  開く n'en est pas un : ひらく veut aussi dire « ouvrir ». 一日 non plus : ついたち est « le premier du mois ». */
const memeMot = (a: Mot, b: Mot) =>
  a.ecriture === b.ecriture && (lecturesDuMot(a).includes(b.lecture) || lecturesDuMot(b).includes(a.lecture)) && sensNus(a) === sensNus(b)

/**
 * Les mots du dialogue puis des exemples d'une leçon guidée N5 ou N4 dont le sens n'est pas encore appris, dans l'ordre où on les rencontre.
 * Les mots plus avancés que le chapitre n'y sont pas. Au N3, rien n'est demandé avant la leçon. « appris » : voir sensAppris.
 */
export function motsAvantLecon(lecon: Pick<LeconGrammaire, 'id' | 'niveau'>, mots: Mot[], appris: ReadonlySet<string>): Mot[] {
  if (lecon.niveau === 3 || !Object.hasOwn(motsParLecon, lecon.id)) return []
  const parId = new Map(mots.map((m) => [m.id, m]))
  const parEcriture = new Map<string, Mot[]>()
  for (const m of mots) parEcriture.set(m.ecriture, [...(parEcriture.get(m.ecriture) ?? []), m])
  const { dialogue, exemples } = motsParLecon[lecon.id]
  const res = new Map<string, Mot>()
  for (const id of [...dialogue, ...exemples].flat()) {
    const mot = parId.get(id)
    if (!mot || mot.niveau < lecon.niveau) continue
    // Appris ou déjà choisi, lui ou son jumeau.
    if (parEcriture.get(mot.ecriture)!.some((m) => (m.id === id || memeMot(m, mot)) && (appris.has(m.id) || res.has(m.id)))) continue
    res.set(id, mot)
  }
  return [...res.values()]
}

/**
 * Un chapitre déjà entamé reste ouvert : une place gardée, une séance finie ici ou sur un autre appareil, le chapitre fini ou passé par son test.
 * Un test raté ne l'entame pas : il reste à faire, avec ses mots. « places » et « journal » : depuis la dernière remise à zéro.
 */
export function chapitreCommence(id: string, journal: Entree[], places: Record<string, Place>): boolean {
  // g5-1 et sa séance g5-1/2, jamais g5-10.
  const duChapitre = (cle: string) => cle === id || cle.startsWith(`${id}/`)
  return Object.keys(places).some(duChapitre) || [...etatsLecons(journal).keys()].some(duChapitre)
}
