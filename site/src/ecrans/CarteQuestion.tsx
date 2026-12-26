import { useState } from 'react'
import { melanger } from '../logique/blocs'
import type { Question, TypeQuestion } from '../logique/types'
import { Dialogue } from './Dialogue'
import { Japonais, Phrase, Texte, TexteALire } from './Texte'

const CONSIGNES: Record<TypeQuestion, string> = {
  lecture_kanji: 'Comment se lit le mot marqué ?',
  orthographe: 'Comment s’écrit le mot marqué ?',
  contexte: 'Quel mot complète la phrase ?',
  paraphrase: 'Quelle phrase a presque le même sens ?',
  usage: 'Dans quelle phrase le mot est-il bien employé ?',
  forme: 'Quelle forme complète la phrase ?',
  ordre: 'Remets les quatre morceaux en ordre. Lequel va à la place de ★ ?',
  texte_trous: 'Lis le texte, puis complète le trou.',
  lecture: 'Lis le texte, puis réponds.',
  lecture_courte: 'Lis le texte, puis réponds.',
  lecture_moyenne: 'Lis le texte, puis réponds.',
  lecture_longue: 'Lis le texte, puis réponds.',
  lecture_info: 'Cherche la réponse dans le document.',
  ecoute: 'Écoute, puis réponds.',
  ecoute_tache: 'Écoute ce qu’il faut faire, puis réponds.',
  ecoute_points: 'Écoute la question, puis cherche la réponse dans le dialogue.',
  ecoute_generale: 'Écoute l’idée générale. La question et les choix ne sont lus qu’à la fin.',
  ecoute_expression: 'Que dit-on dans cette situation ?',
  ecoute_reponse: 'Écoute la phrase, puis choisis la bonne réponse.',
}

interface Proprietes {
  question: Question
  /** Une seule écoute avant de répondre. */
  test: boolean
  /** Enregistre la réponse. Faux si l'enregistrement a échoué. */
  valider: (juste: boolean) => Promise<boolean>
  continuer: () => void
  passer: () => void
  signaler: () => Promise<void>
}

export function CarteQuestion({ question: q, test, valider, continuer, passer, signaler }: Proprietes) {
  const [choix] = useState(() => q.ordre?.map((i) => q.choix[i]) ?? melanger(q.choix))
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  const [signalee, setSignalee] = useState(false)
  const bon = q.choix[0]
  const juste = choisi === bon
  // Comme au vrai test, la question est seulement dite. Dans trois exercices, les choix aussi.
  const phraseCachee = q.type.startsWith('ecoute_') && !corrige
  const choixCaches = !!q.ordre && !corrige

  const repondre = async (reponse: string | null) => {
    setChoisi(reponse)
    if (await valider(reponse === bon)) setCorrige(true)
  }

  return (
    <>
      <div data-role="question" data-question={q.type}>
        <p data-role="consigne">{CONSIGNES[q.type]}</p>
        {q.situation && <p data-role="situation">{q.situation}</p>}
        {q.texte && <TexteALire>{q.texte}</TexteALire>}
        {q.audio && <Dialogue key={String(corrige)} nom={q.audio} uneFois={test && !corrige} passer={corrige ? continuer : passer} />}
        {!phraseCachee && <Phrase>{q.phrase}</Phrase>}
      </div>
      <fieldset data-role="choix" data-entendus={choixCaches || undefined} disabled={corrige}>
        <legend className="masque">Réponses</legend>
        {choix.map((c, i) => (
          <label key={c} data-etat={corrige ? (c === bon ? 'juste' : c === choisi ? 'faux' : 'autre') : undefined}>
            <input type="radio" name="choix" checked={choisi === c} onChange={() => setChoisi(c)} />{' '}
            <span data-role="numero">{i + 1}</span>{!choixCaches && <> <span lang="ja"><Japonais>{c}</Japonais></span></>}
          </label>
        ))}
      </fieldset>
      {corrige && (
        <section data-role="correction" data-resultat={juste ? 'juste' : 'faux'} role="status">
          <h2>
            {juste && <svg className="validation" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <path d="M5 12l5 5 9-10" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>}
            {juste ? 'Juste' : 'Faux'}
          </h2>
          {!juste && <p data-role="bonne-reponse">Bonne réponse : <span lang="ja"><Japonais>{bon}</Japonais></span></p>}
          {!juste && choisi && <p data-role="raison"><span lang="ja"><Japonais>{choisi}</Japonais></span> : <Texte>{q.raisons[q.choix.indexOf(choisi) - 1]}</Texte></p>}
          <div data-role="explication">{q.explication.split('\n').map((l) => <p key={l}><Texte>{l}</Texte></p>)}</div>
          {q.script && (
            <details data-role="script">
              <summary>Lire le dialogue</summary>
              <dl>{q.script.split('\n').map((l, i) => <div key={i}><dt>{{ N: 'Voix', F: 'Femme', M: 'Homme' }[l[0]]}</dt><dd lang="ja">{l.slice(3)}</dd></div>)}</dl>
            </details>
          )}
        </section>
      )}
      <div data-role="reponses">
        {corrige
          ? <button type="button" data-role="action-principale" onClick={continuer}>Continuer</button>
          : <>
              <button type="button" data-role="action-principale" disabled={choisi === null} onClick={() => void repondre(choisi)}>Valider</button>{' '}
              <button type="button" data-role="ne-sait-pas" onClick={() => void repondre(null)}>Je ne sais pas</button>
            </>}
      </div>
      {corrige && (signalee
        ? <p role="status">Signalée. Cette question ne sera plus posée.</p>
        : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Question douteuse ?</button>)}
    </>
  )
}
