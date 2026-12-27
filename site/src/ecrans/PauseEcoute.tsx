import { adresseEpreuve, conseiller, NOMS_EPREUVES } from '../logique/epreuves'
import { useApplication, useContexteBloc } from './contexte'
import { remplacer, Sortie } from './navigation'
import { Fleche } from './Transitions'
import { heureDe } from './usePauseEcoute'

/** Sous un exercice d'écoute. Ce n'est pas une réponse : rien n'est noté. */
export const PasDEcoute = ({ passer }: { passer: () => void }) =>
  <button type="button" className="lien pas-ecoute" onClick={passer}>Pas d’écoute pendant 15 min</button>

/** Il ne reste que de l'écoute, et elle est en pause. Elle ne repart jamais seule : le son surprendrait. */
export function EcouteEnPause({ titre, retour, reprendre, encore }: { titre: string; retour: string; reprendre: () => void; encore: () => void }) {
  const { pauseEcoute: { fin } } = useApplication()
  const contexte = useContexteBloc()
  const autre = conseiller({ ...contexte, son: false, audio: false })?.epreuve
  return (
    <>
      <h1>{titre}</h1>
      <p role="status">{fin ? `Écoute en pause jusqu’à ${heureDe(fin)}.` : 'La pause est finie.'}</p>
      <div className="pause-ecoute">
        {fin && autre && <button type="button" data-role="action-principale" onClick={() => { remplacer(adresseEpreuve(autre)); encore() }}>{NOMS_EPREUVES[autre]} <Fleche /></button>}
        <button type="button" className={fin && autre ? 'secondaire' : undefined} data-role={fin && autre ? undefined : 'action-principale'} onClick={reprendre}>Reprendre l’écoute</button>
        <Sortie className="secondaire" vers={retour}>Retour</Sortie>
      </div>
    </>
  )
}
