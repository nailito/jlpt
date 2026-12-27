/** Les écrans où recharger la page ne coupe rien. Partout ailleurs, la nouvelle version attend : exercice, test, examen, réglages, connexion. */
const TRANQUILLES = ['aujourdhui', 'lecons', 'progres', 'erreurs']

export interface EtatEcran {
  /** L'écran affiché, connexion et onboarding compris. */
  page: string | undefined
  /** Une question ou une fenêtre est ouverte par-dessus. */
  fenetre: boolean
  /** La personne est dans un champ. */
  saisie: boolean
}

export const peutRecharger = ({ page, fenetre, saisie }: EtatEcran) => !!page && TRANQUILLES.includes(page) && !fenetre && !saisie
