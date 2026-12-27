import { pluriel, useApplication, useProgression } from './contexte'

export function EtatCompte({ detail = false }: { detail?: boolean }) {
  const { synchro } = useApplication()
  const { aEnvoyer } = useProgression()
  // Les réglages décrivent déjà un compte non configuré ou un autre compte.
  if (synchro.etat === 'non_configure' || synchro.etat === 'admin' || (synchro.etat === 'deconnecte' && !aEnvoyer)) return null
  if (detail && synchro.etat === 'autre_compte') return null
  if (!detail && (synchro.etat === 'en_cours' || (synchro.etat === 'ok' && !aEnvoyer))) return null
  const attente = aEnvoyer > 0 ? `${pluriel(aEnvoyer, 'réponse', 'réponses')} à envoyer` : ''
  const texte = {
    en_cours: 'Synchronisation…',
    ok: attente || 'Synchronisé',
    deconnecte: `Non connecté au compte. ${attente}.`,
    autre_compte: 'Cet appareil contient la progression d’un autre compte. Voir les réglages.',
    erreur: `Pas de synchronisation pour l’instant.${attente ? ` ${attente}.` : ''}`,
  }[synchro.etat]
  return <p role="status" data-role="synchro" data-etat={synchro.etat}>{texte}</p>
}
