import { EffacerAppareil, exporter } from './Appareil'
import { useApplication } from './contexte'

/** Le compte est connecté, mais sa progression ne peut pas encore s'ouvrir sur cet appareil. */
export function Blocage({ raison }: { raison: 'autre_compte' | 'panne' }) {
  const { progression, synchro, synchroniserMaintenant, seDeconnecter } = useApplication()
  const occupe = synchro.etat === 'en_cours'
  return (
    <>
      {raison === 'autre_compte' ? (
        <>
          <h1>Appareil déjà utilisé</h1>
          <p role="alert">Cet appareil contient la progression d’un autre compte. Rien n’a été mélangé.</p>
          <p>Pour continuer avec ton compte, efface d’abord cette progression. Exporte-la avant si quelqu’un en a besoin.</p>
          <button type="button" onClick={() => exporter(progression)}>Exporter dans un fichier</button>
          <EffacerAppareil titre="Effacer cet appareil et continuer" apres={() => void synchroniserMaintenant()} />
        </>
      ) : (
        <>
          <h1>Pas de connexion</h1>
          <p role="alert">Ta progression n’a pas pu être chargée. Vérifie le réseau.</p>
          <button type="button" data-role="action-principale" disabled={occupe} onClick={() => void synchroniserMaintenant()}>{occupe ? 'Un instant…' : 'Réessayer'}</button>
        </>
      )}
      <button type="button" disabled={occupe} onClick={() => void seDeconnecter()}>Se déconnecter</button>
    </>
  )
}
