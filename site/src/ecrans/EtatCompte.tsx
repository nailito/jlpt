import { pluriel, useApplication, useProgression } from './contexte'

export function EtatCompte() {
  const { synchro } = useApplication()
  const { aEnvoyer } = useProgression()
  const attente = aEnvoyer > 0 ? `${pluriel(aEnvoyer, 'réponse', 'réponses')} à envoyer` : ''
  const texte = {
    non_configure: 'Progression gardée sur cet appareil.',
    en_cours: 'Synchronisation…',
    ok: attente || 'Synchronisé',
    deconnecte: `Non connecté au compte.${attente ? ` ${attente}.` : ''}`,
    autre_compte: 'Cet appareil contient la progression d’un autre compte. Voir les réglages.',
    erreur: `Pas de synchronisation pour l’instant.${attente ? ` ${attente}.` : ''}`,
  }[synchro.etat]
  return <p role="status" data-role="synchro" data-etat={synchro.etat}>{texte}</p>
}
