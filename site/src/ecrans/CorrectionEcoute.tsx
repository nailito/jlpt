import { separerSens } from '../logique/correction-mot'
import { phrasesCles } from '../logique/explication'
import type { Question } from '../logique/types'
import { AutresReponses, Partie, TaReponse } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'

/** « F2 » : Femme 2, quand plusieurs femmes parlent. */
export const nomVoix = (voix: string) => `${{ N: 'Voix', F: 'Femme', M: 'Homme' }[voix[0]]}${voix[1] ? ` ${voix[1]}` : ''}`

interface Proprietes { question: Question; choisi: string | null; /** La question est déjà écrite au-dessus. */ seule?: boolean; questionFr?: string }

/** Un dialogue : les deux réponses, ce qu'on demandait, puis la phrase qu'il fallait entendre et ce qu'elle change. */
export function CorrectionEcoute({ question: q, choisi, seule, questionFr }: Proprietes) {
  const { sens, suite } = separerSens(q.pourquoi!)
  const cles = phrasesCles(q)
  return (
    <div className="details-correction correction-en-parties">
      <TaReponse question={q} choisi={choisi} />
      <Partie titre="La bonne réponse">
        <p><span lang="ja" className="choix-ja"><Japonais>{q.choix[0]}</Japonais></span> : <Texte>{sens!}</Texte></p>
      </Partie>
      <Partie titre="La question">
        {!seule && <p lang="ja" className="phrase-expliquee"><Japonais>{q.phrase}</Japonais></p>}
        {questionFr && <p><Texte>{questionFr}</Texte></p>}
      </Partie>
      <Partie titre={cles.length > 1 ? 'Les phrases clés' : 'La phrase clé'}>
        {cles.map(({ voix, jp, fr }) => (
          <div key={jp} className="phrase-cle">
            <p className="traduction">{nomVoix(voix)}</p>
            <p lang="ja" className="phrase-expliquee"><Japonais>{jp}</Japonais></p>
            <p><Texte>{fr}</Texte></p>
          </div>
        ))}
      </Partie>
      <Partie titre="Pourquoi"><p><Texte>{suite}</Texte></p></Partie>
      {choisi !== q.choix[0] && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}
