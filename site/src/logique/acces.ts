import type { Entree, Reglages } from './types'

/** Ce que le site montre avant l'accueil. */
export type Acces = 'attente' | 'connexion' | 'autre_compte' | 'panne' | 'onboarding' | 'site'
type EtatCompte = 'non_configure' | 'en_cours' | 'ok' | 'deconnecte' | 'autre_compte' | 'erreur'

/** Rien n'a encore été fait ni réglé. Une remise à zéro garde les réglages : elle ne compte pas. */
export const estNeuf = ({ journal, reglages }: { journal: Entree[]; reglages: Reglages }) => journal.length === 0 && Date.parse(reglages.modifieLe) === 0

/** Avant la première synchronisation. `lie` : l'appareil appartient déjà à un compte, il s'ouvre donc aussi sans réseau. */
export const accesInitial = (configure: boolean, lie: boolean, neuf: boolean): Acces => (!configure || (lie && !neuf) ? 'site' : 'attente')

export function choisirAcces(precedent: Acces, etat: EtatCompte, neuf: boolean): Acces {
  if (etat === 'non_configure') return 'site'
  // Un formulaire commencé ne doit pas disparaître pendant une synchronisation.
  if (etat === 'en_cours') return precedent
  if (etat === 'deconnecte') return 'connexion'
  if (etat === 'autre_compte') return 'autre_compte'
  // L'onboarding se termine lui-même : ses réglages sont enregistrés avant son dernier écran.
  if (precedent === 'onboarding') return 'onboarding'
  if (!neuf) return 'site'
  // Sans réponse du serveur, rien ne dit que le compte est neuf : ses vrais réglages seraient remplacés.
  return etat === 'ok' ? 'onboarding' : 'panne'
}
