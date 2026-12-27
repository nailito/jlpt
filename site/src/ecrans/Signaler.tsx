import { useState } from 'react'
import { ecrireSignalement, type Signalement } from '../logique/signalement'
import { useApplication } from './contexte'

/** Montre une question pour en discuter. Elle reste dans les exercices et compte comme les autres. */
export function Signaler({ fiche, ...quoi }: Signalement & { fiche?: boolean }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const [etat, setEtat] = useState<'' | 'fait' | 'erreur'>('')
  const signaler = async () => {
    try {
      await progression.ajouter({ bloc: crypto.randomUUID(), typeBloc: 'questions', element: ecrireSignalement(quoi), resultat: 'signale', duree: 0 })
      setEtat('fait')
      void synchroniserMaintenant()
    } catch { setEtat('erreur') }
  }
  if (etat === 'fait') return <p role="status">Signalée ✓ Elle reste dans tes exercices.</p>
  return (
    <>
      <button type="button" data-role="signaler" onClick={() => void signaler()}>Signaler cette {fiche ? 'fiche' : 'question'}</button>
      {etat === 'erreur' && <p role="alert">Le signalement n’a pas été enregistré. Réessaie.</p>}
    </>
  )
}
