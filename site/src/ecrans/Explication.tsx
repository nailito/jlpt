import { autresChoix, kanjiExpliques, lireExplication } from '../logique/explication'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { Japonais, Texte } from './Texte'
import { useFichesKanji } from './useLecons'
import './explication.css'

/** Le sens du mot ou la phrase entière, puis la traduction. */
export function Explication({ question }: { question: Question }) {
  const { lignes, traduction } = lireExplication(question)
  return (
    <div data-role="explication">
      {lignes.map((l) => <p key={l}><Texte>{l}</Texte></p>)}
      {traduction && <p><span className="etiquette">Traduction :</span> <Texte>{traduction}</Texte></p>}
    </div>
  )
}

interface Proprietes {
  question: Question
  choisi: string | null
  /** Après une bonne réponse, le détail reste fermé. */
  replie?: boolean
}

/** Pourquoi c'est la bonne réponse, et pourquoi les autres sont fausses. */
export function Details({ question: q, choisi, replie }: Proprietes) {
  const { grammaireParId, motsParId } = useApplication()
  const { contenu: lecons } = useFichesKanji()
  const kanji = kanjiExpliques(q, lecons ?? [], motsParId)
  const point = q.lien?.startsWith('gram:') ? grammaireParId.get(q.lien.slice(5)) : undefined
  const autres = autresChoix(q, choisi)
  if (!kanji.length && !point && !autres.length) return null
  const contenu = (
    <div className="details-correction">
      {kanji.length > 0 && (
        <section>
          <h2>{kanji.length > 1 ? 'Les kanji' : 'Le kanji'}</h2>
          <ul>
            {kanji.map(({ fiche: f, autre }) => (
              <li key={f.kanji} className="kanji-explique">
                <span lang="ja" className="signe">{f.kanji}</span>
                <div>
                  <p>{f.sens}</p>
                  <p>Se lit <span lang="ja">{[...f.kun, ...f.on].join('、')}</span></p>
                  {autre && <p>Aussi dans <span lang="ja"><Japonais>{`｛${autre.ecriture}|${autre.lecture}｝`}</Japonais></span> : {autre.sens[0]}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {point && (
        <section>
          <h2>La règle</h2>
          <p><span lang="ja"><Japonais>{point.titre}</Japonais></span> : {point.sens}</p>
          <p data-role="formation"><Texte>{point.formation}</Texte></p>
          <p><Texte>{point.explication}</Texte></p>
        </section>
      )}
      {autres.length > 0 && (
        <section>
          <h2>{choisi && choisi !== q.choix[0] ? 'Les autres choix' : 'Pourquoi pas les autres'}</h2>
          <ul>
            {autres.map(({ choix, raison }) => (
              <li key={raison}>
                {choix.map((c, i) => <span key={c} lang="ja">{i > 0 && '、'}<Japonais>{c}</Japonais></span>)} : <Texte>{raison}</Texte>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
  return replie ? <details><summary>Voir l’explication</summary>{contenu}</details> : contenu
}
