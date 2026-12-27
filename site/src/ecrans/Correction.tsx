import { preuves, surligner, traductionDe } from '../logique/explication'
import type { Question } from '../logique/types'
import { Details, Explication, MorceauxEnOrdre } from './Explication'
import { Japonais, Texte, TexteALire } from './Texte'
import { useTextesFr } from './useLecons'

interface Proprietes {
  question: Question
  /** Les choix dans l'ordre où ils ont été montrés ou dits. */
  choix?: string[]
  /** Absent après « Je ne sais pas ». */
  choisi: string | null
  /** La question est revue plus tard, sans ses choix à l'écran. */
  seule?: boolean
}

/** Toute la correction d'une question : la réponse, sa raison, la traduction, puis les autres choix. */
export function Correction({ question: q, choix, choisi, seule }: Proprietes) {
  const { contenu } = useTextesFr()
  const fr = contenu && traductionDe(q, contenu)
  const bon = q.choix[0]
  const juste = choisi === bon
  const passages = preuves(q)
  return (
    <>
      {q.type.startsWith('ecoute_') && !seule && <p lang="ja"><Japonais>{q.phrase}</Japonais></p>}
      {fr?.question && !q.situation && (!juste || q.script) && <p className="traduction"><Texte>{fr.question}</Texte></p>}
      {q.ordre
        ? <ChoixEntendus question={q} choix={choix ?? q.ordre.map((i) => q.choix[i])} choisi={choisi} traductions={fr?.choix} />
        : (
          <>
            {(!juste || seule) && <p data-role="bonne-reponse">Bonne réponse : <span lang="ja"><Japonais>{bon}</Japonais></span></p>}
            {!juste && fr?.reponse && /[ぁ-ヿ㐀-鿿]/.test(bon.replace('円', '')) && <p className="traduction"><Texte>{fr.reponse}</Texte></p>}
            {!juste && choisi && <p data-role="raison">{seule && 'Ta réponse : '}<span lang="ja"><Japonais>{choisi}</Japonais></span> : <Texte>{q.raisons[q.choix.indexOf(choisi) - 1]}</Texte></p>}
          </>
        )}
      {q.type === 'ordre' && <MorceauxEnOrdre question={q} />}
      <Explication question={q} />
      {q.texte && passages.length > 0 && <p className="traduction">Le passage qui le dit est surligné dans le texte.</p>}
      <Details question={q} choisi={choisi} replie={juste} sansAutres={!!q.ordre} />
      {q.texte && fr && (
        <details data-role="texte-fr">
          <summary>Lire le texte en français</summary>
          <TexteALire langue="fr">{fr.lignes.join('\n')}</TexteALire>
        </details>
      )}
      {q.script && (
        <details data-role="script">
          <summary>Lire le dialogue</summary>
          <dl>
            {/* Le numéro dit avant chaque choix n'apprend rien ici. */}
            {q.script.split('\n').map((l, i) => !/^N: \d$/.test(l) && (
              <div key={i}>
                <dt>{{ N: 'Voix', F: 'Femme', M: 'Homme' }[l[0]]}</dt>
                <dd lang="ja"><Japonais>{surligner(l.slice(3), passages)}</Japonais></dd>
                {fr?.lignes[i] && <dd className="traduction"><Texte>{fr.lignes[i]}</Texte></dd>}
              </div>
            ))}
          </dl>
        </details>
      )}
    </>
  )
}

/** Les choix qu'on a seulement entendus : écrits, traduits, avec la raison de chacun. */
function ChoixEntendus({ question: q, choix, choisi, traductions }: { question: Question; choix: string[]; choisi: string | null; traductions?: string[] }) {
  return (
    <ol className="choix-entendus">
      {choix.map((c) => {
        const i = q.choix.indexOf(c)
        return (
          <li key={c} data-etat={i === 0 ? 'juste' : c === choisi ? 'faux' : undefined}>
            <span lang="ja"><Japonais>{c}</Japonais></span>
            {i === 0 && <strong> Bonne réponse</strong>}
            {i > 0 && c === choisi && <strong> Ta réponse</strong>}
            {traductions?.[i] && <p className="traduction"><Texte>{traductions[i]}</Texte></p>}
            {i > 0 && <p><Texte>{q.raisons[i - 1]}</Texte></p>}
          </li>
        )
      })}
    </ol>
  )
}
