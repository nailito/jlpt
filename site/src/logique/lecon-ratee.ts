import { cleGrammaire, comparer } from './cartes'
import { jourDe } from './jours'
import { cleLecon, etatsLecons, prochaineLecon } from './lecons'
import type { LeconGrammaire } from './lecons-grammaire'
import { nombreSeances } from './parcours/catalogue'
import type { Entree } from './types'

/** Une réussite deux jours différents efface les erreurs d'avant, comme dans le carnet d'erreurs. */
const REUSSITES = 2

const ratee = (e: Entree) => e.resultat === 'rate' || e.resultat === 'a_apprendre'

/** Erreurs qui comptent encore sur une règle : une par exercice au plus, car une question ratée y revient à la fin. */
function compterErreurs(entrees: Entree[]): number {
  const blocs = new Set<string>(), jours = new Set<string>()
  for (const e of entrees) {
    if (ratee(e)) { blocs.add(e.bloc); jours.clear() }
    else if (jours.add(jourDe(new Date(e.date))).size >= REUSSITES) blocs.clear()
  }
  return blocs.size
}

/**
 * La leçon à mettre en avant après une erreur, la plus facile d'abord, avec ses règles ratées.
 * Jamais faite : une erreur suffit. Déjà faite ou déjà sue : deux, car une seule peut être une étourderie.
 * Finir la leçon, ou réussir son test, efface les erreurs d'avant. Les exercices de la leçon ne comptent pas.
 */
export function leconRatee(lecons: LeconGrammaire[], journal: Entree[]): { lecon: LeconGrammaire; regles: string[] } | null {
  const etats = etatsLecons(journal)
  const parElement = new Map<string, Entree[]>()
  for (const e of journal) {
    const garde = e.element.startsWith('lecon:g') ? e.resultat === 'termine' || e.resultat === 'connu' : e.element.startsWith('gram:') && e.typeBloc !== 'grammaire'
    if (!garde) continue
    if (parElement.has(e.element)) parElement.get(e.element)!.push(e)
    else parElement.set(e.element, [e])
  }
  for (const lecon of lecons) {
    const propres = parElement.get(cleLecon(lecon.id)) ?? []
    // Les séances finies sur plusieurs appareils peuvent compléter le chapitre sans entrée propre : la dernière compte.
    const fins = propres.length || !etats.has(lecon.id) ? propres
      : Array.from({ length: nombreSeances(lecon.id) }, (_, i) => parElement.get(cleLecon(lecon.id + '/' + (i + 1))) ?? []).flat()
    const depuis = fins.reduce((d, e) => (e.date > d ? e.date : d), '')
    const seuil = etats.has(lecon.id) ? 2 : 1
    const regles = lecon.regles.filter((r) => compterErreurs((parElement.get(cleGrammaire(r)) ?? []).filter((e) => e.date > depuis).sort(comparer)) >= seuil)
    if (regles.length) return { lecon, regles }
  }
  return null
}

export const prochaineGrammaire = (lecons: LeconGrammaire[], journal: Entree[], acquis?: 5 | 4): LeconGrammaire | null =>
  leconRatee(lecons, journal)?.lecon ?? prochaineLecon(lecons, journal, acquis)

/** Règles ratées dans un exercice, dans l'ordre des leçons. */
export function reglesDuBloc(lecons: LeconGrammaire[], journal: Entree[], bloc: string): { lecon: LeconGrammaire; regle: string }[] {
  const ratees = new Set(journal.filter((e) => e.bloc === bloc && ratee(e)).map((e) => e.element))
  return lecons.flatMap((lecon) => lecon.regles.filter((r) => ratees.has(cleGrammaire(r))).map((regle) => ({ lecon, regle })))
}
