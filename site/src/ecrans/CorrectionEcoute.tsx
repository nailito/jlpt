import { separerSens } from '../logique/correction-mot'
import { phrasesCles, type Traduction } from '../logique/explication'
import type { Question } from '../logique/types'
import { AutresPhrases, AutresReponses, Partie, PhraseDite, TaReponse } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'

/** « F2 » : Femme 2, quand plusieurs femmes parlent. */
export const nomVoix = (voix: string) => `${{ N: 'Voix', F: 'Femme', M: 'Homme' }[voix[0]]}${voix[1] ? ` ${voix[1]}` : ''}`

interface Proprietes { question: Question; choisi: string | null; /** La question est déjà écrite au-dessus. */ seule?: boolean; questionFr?: string }

/** Un dialogue ou un texte à lire : les deux réponses, ce qu'on demandait, puis la phrase qu'il fallait trouver et ce qu'elle change. */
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
            {voix && <p className="traduction">{nomVoix(voix)}</p>}
            {/* Une ligne de tableau : ses cases à la suite. */}
            <p lang="ja" className="phrase-expliquee"><Japonais>{jp.replaceAll('｜', '　')}</Japonais></p>
            <p><Texte>{fr}</Texte></p>
          </div>
        ))}
        {q.texte && <p className="traduction">{cles.length > 1 ? 'Elles sont surlignées' : 'Elle est surlignée'} dans le texte.</p>}
      </Partie>
      <Partie titre="Pourquoi"><p><Texte>{suite}</Texte></p></Partie>
      {choisi !== q.choix[0] && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}

/** Une réplique ou une situation, puis trois phrases entendues. Le même ordre, mais chaque choix est une phrase entière, traduite avec le dialogue. */
export function CorrectionReponse({ question: q, choisi, seule, fr }: Proprietes & { fr?: Traduction | null }) {
  const [bonne, ...autres] = q.choix.map((jp, i) => ({ jp, traduction: fr?.choix?.[i], suite: q.raisons[i - 1] }))
  const prise = autres.find((c) => c.jp === choisi)
  return (
    <div className="details-correction correction-en-parties">
      {prise && <PhraseDite titre="Ta réponse" {...prise} />}
      <PhraseDite titre="La bonne réponse" {...bonne} />
      <Partie titre={q.situation ? 'La situation' : 'La phrase entendue'}>
        {!seule && <p lang="ja" className="phrase-expliquee"><Japonais>{q.phrase}</Japonais></p>}
        <p><Texte>{fr?.question ?? ''}</Texte></p>
      </Partie>
      <Partie titre="Pourquoi"><p><Texte>{q.explication}</Texte></p></Partie>
      {choisi !== bonne.jp && <AutresPhrases phrases={autres.filter((c) => c !== prise)} />}
    </div>
  )
}
