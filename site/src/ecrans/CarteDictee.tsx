import { useState } from 'react'
import { dicteeJuste, melangerDictee } from '../logique/dictee'
import type { Question } from '../logique/types'
import { CONSIGNES } from './CarteQuestion'
import { Composer } from './Composer'
import { Correction } from './Correction'
import { Dialogue } from './Dialogue'
import { PasDEcoute } from './PauseEcoute'
import { useDelai, useTouches } from './reponse'
import { Signaler } from './Signaler'

interface Proprietes {
  question: Question
  /** Enregistre la réponse. Faux si l'enregistrement a échoué. */
  valider: (juste: boolean) => Promise<boolean>
  continuer: () => void
  /** Met l'écoute en pause. */
  passerEcoute: () => void
}

/** On écoute autant de fois qu'on veut, on recompose la phrase, et le site compare. */
export function CarteDictee({ question: q, valider, continuer, passerEcoute }: Proprietes) {
  const [morceaux] = useState(() => melangerDictee(q))
  const [poses, setPoses] = useState<number[]>([])
  const [verdict, setVerdict] = useState<'juste' | 'faux' | 'passe' | null>(null)
  const [lance, setLance] = useState(false)
  const corrige = verdict !== null
  const juste = verdict === 'juste'
  const pret = useDelai(corrige)
  const reponse = poses.map((i) => morceaux[i])

  const repondre = async (passe: boolean) => {
    if (corrige || !pret()) return
    const bon = !passe && dicteeJuste(q, reponse)
    if (await valider(bon)) setVerdict(passe ? 'passe' : bon ? 'juste' : 'faux')
  }
  const suite = () => { if (pret()) continuer() }
  const pose = poses.length > 0
  useTouches(corrige ? { continuer: suite } : { passer: () => void repondre(true), ...(pose && { continuer: () => void repondre(false) }) })
  // La phrase finit par 。 ou ？, qui n'est sur aucun morceau.
  const choisi = verdict === 'passe' ? null : juste ? q.choix[0] : reponse.join('')

  return (
    <>
      <div data-role="question" data-question={q.type}>
        <p data-role="consigne">{CONSIGNES[q.type]}</p>
        <Dialogue nom={q.audio!} test={false} corrige={corrige} lancer={() => setLance(true)} passer={continuer} />
      </div>
      <div className="dictee">
        <Composer place={q.morceaux} morceaux={morceaux} poses={poses} poser={setPoses} etat={juste ? 'juste' : verdict === 'faux' ? 'faux' : undefined} fige={corrige} attente={!lance} />
      </div>
      <div data-role="reponses">
        <button type="button" data-role={corrige || pose ? 'action-principale' : 'ne-sait-pas'} onClick={corrige ? suite : () => void repondre(!pose)}>
          {corrige ? 'Continuer' : pose ? 'Vérifier' : 'Je ne sais pas'}
        </button>
        {corrige && <span role="status" data-verdict={juste ? 'juste' : 'faux'}>{{ juste: 'Juste', faux: 'Faux', passe: 'À apprendre' }[verdict]}</span>}
      </div>
      {!corrige && <PasDEcoute passer={() => { if (pret()) passerEcoute() }} />}
      {corrige && (
        <>
          <section data-role="correction" data-resultat={juste ? 'juste' : 'faux'} aria-label="Correction">
            <Correction question={q} choisi={choisi} />
          </section>
          <Signaler cle={q.id} choisi={choisi ?? ''} choix={q.choix} />
        </>
      )}
    </>
  )
}
