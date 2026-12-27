import { useState } from 'react'
import { melanger } from '../logique/blocs'
import type { Question, TypeQuestion } from '../logique/types'
import { useProgression } from './contexte'
import { Dialogue } from './Dialogue'
import { Details, Explication } from './Explication'
import { Retracer } from './Retracer'
import { Japonais, Phrase, Texte, TexteALire } from './Texte'

export const CONSIGNES: Record<TypeQuestion, string> = {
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
  const [retrace, setRetrace] = useState(false)
  const { reglages } = useProgression()
  const bon = q.choix[0]
  const juste = choisi === bon
  const aRetracer = corrige && !juste && !test && q.type === 'orthographe' && !!reglages.retracer
  // Révéler les passages entendus sous les commandes pour ne pas déplacer les choix.
  const phraseEntendue = q.type.startsWith('ecoute_')
  const choixEntendus = !!q.ordre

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
        {q.audio && <Dialogue key={String(corrige)} nom={q.audio} test={test} corrige={corrige} passer={corrige ? continuer : passer} />}
        {!phraseEntendue && <Phrase>{q.phrase}</Phrase>}
      </div>
      <fieldset data-role="choix" data-entendus={choixEntendus || undefined} disabled={corrige}>
        <legend className="masque">Réponses</legend>
        {choix.map((c, i) => (
          <label key={c} data-etat={corrige ? (c === bon ? 'juste' : c === choisi ? 'faux' : 'autre') : undefined}>
            <input type="radio" name="choix" checked={choisi === c} onChange={() => setChoisi(c)} />{' '}
            <span data-role="numero">{i + 1}</span>{!choixEntendus && <> <span lang="ja"><Japonais>{c}</Japonais></span></>}
          </label>
        ))}
      </fieldset>
      <div data-role="reponses">
        <button type="button" data-role="action-principale" disabled={corrige ? aRetracer && !retrace : choisi === null}
          onClick={corrige ? continuer : () => void repondre(choisi)}>
          {corrige ? 'Continuer' : 'Valider'}
        </button>
        {corrige ? (
          <span role="status" data-verdict={juste ? 'juste' : 'faux'}>
            {juste && <svg className="validation" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <path d="M5 12l5 5 9-10" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>}
            {juste ? 'Juste' : 'Faux'}
          </span>
        ) : (
          <button type="button" data-role="ne-sait-pas" onClick={() => void repondre(null)}>Je ne sais pas</button>
        )}
      </div>
      {aRetracer && <Retracer bon={bon} choisi={choisi} fini={() => setRetrace(true)} />}
      {corrige && (
        <section data-role="correction" data-resultat={juste ? 'juste' : 'faux'} aria-label="Correction">
          {phraseEntendue && <p lang="ja"><Japonais>{q.phrase}</Japonais></p>}
          {choixEntendus && (
            <ol lang="ja">{choix.map((c) => <li key={c}><Japonais>{c}</Japonais></li>)}</ol>
          )}
          {!juste && <p data-role="bonne-reponse">Bonne réponse : <span lang="ja"><Japonais>{bon}</Japonais></span></p>}
          {!juste && choisi && <p data-role="raison"><span lang="ja"><Japonais>{choisi}</Japonais></span> : <Texte>{q.raisons[q.choix.indexOf(choisi) - 1]}</Texte></p>}
          <Explication question={q} />
          <Details question={q} choisi={choisi} replie={juste} />
          {q.script && (
            <details data-role="script">
              <summary>Lire le dialogue</summary>
              <dl>{q.script.split('\n').map((l, i) => <div key={i}><dt>{{ N: 'Voix', F: 'Femme', M: 'Homme' }[l[0]]}</dt><dd lang="ja"><Japonais>{l.slice(3)}</Japonais></dd></div>)}</dl>
            </details>
          )}
        </section>
      )}
      {corrige && (signalee
        ? <p role="status">Signalée ✓ Elle ne sera plus posée.</p>
        : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Question douteuse ?</button>)}
    </>
  )
}
