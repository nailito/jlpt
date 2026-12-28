import { phraseEnOrdre } from '../logique/correction-mot'
import { lireExplication, morceauxEnOrdre } from '../logique/explication'
import type { Question } from '../logique/types'
import { LaRegle } from './CorrectionRegle'
import { Partie } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'

const RANGS = ['première', 'deuxième', 'troisième', 'quatrième']

/** La même structure que pour une règle : ce que la phrase veut dire, puis comment trouver la place de chaque morceau. */
export function CorrectionOrdre({ question: q, choisi, versLecon }: { question: Question; choisi: string | null; versLecon?: boolean }) {
  const morceaux = morceauxEnOrdre(q)
  const pris = morceaux.findIndex((m) => m.morceau === choisi && !m.etoile)
  return (
    <div className="details-correction correction-en-parties">
      {pris >= 0 && (
        <Partie titre="Ta réponse">
          <p><span lang="ja" className="choix-ja"><Japonais>{choisi!}</Japonais></span> : <Texte>{q.sensMorceaux![pris]}</Texte></p>
          <p>Ce morceau va en {RANGS[pris]} place. <span lang="ja">★</span> est la {RANGS[morceaux.findIndex((m) => m.etoile)]}.</p>
        </Partie>
      )}
      <Partie titre="La phrase">
        <p lang="ja" className="phrase-expliquee"><Japonais>{phraseEnOrdre(q)}</Japonais></p>
        <p><Texte>{lireExplication(q).traduction!}</Texte></p>
      </Partie>
      <Partie titre="Comment trouver l’ordre">
        <ol className="morceaux-expliques">
          {morceaux.map(({ morceau, etoile }, i) => (
            <li key={morceau} data-etoile={etoile || undefined}>
              <span lang="ja" className="choix-ja"><Japonais>{morceau}</Japonais></span>
              <span><Texte>{q.sensMorceaux![i]}</Texte></span>
              {etoile && <span role="img" aria-label="place à trouver">★</span>}
            </li>
          ))}
        </ol>
        <p><Texte>{q.pourquoi!}</Texte></p>
      </Partie>
      <LaRegle id={q.lien?.slice(5)} question={q} versLecon={versLecon} />
    </div>
  )
}
