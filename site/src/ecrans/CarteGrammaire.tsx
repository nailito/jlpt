import { useState } from 'react'
import { phrasesDe, type Element } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import type { PointGrammaire, Resultat } from '../logique/types'
import { useApplication, useProgression } from './contexte'
import { Phrase, Texte } from './Texte'

const NOTES = [['rate', 'Raté'], ['difficile', 'Difficile'], ['su', 'Su']] as const
const TRI = [['a_apprendre', 'À apprendre'], ['connu', 'Connu']] as const

/** L'explication d'une phrase à trou contient la phrase entière, puis sa traduction. */
const Exemple = ({ explication }: { explication: string }) => {
  const [jp, fr] = explication.split('\n')
  return <figure data-role="phrase"><blockquote lang="ja">{jp}</blockquote><figcaption>{fr}</figcaption></figure>
}

export function FicheGrammaire({ point, exemples, masquee }: { point: PointGrammaire; exemples: string[]; masquee?: boolean }) {
  return (
    <div data-role="fiche" data-genre="grammaire" inert={masquee}>
      <p data-role="mot" lang="ja">{point.titre}</p>
      <p data-role="sens">{point.sens}</p>
      <p data-role="formation"><Texte>{point.formation}</Texte></p>
      <p data-role="explication"><Texte>{point.explication}</Texte></p>
      {exemples.map((e) => <Exemple key={e} explication={e} />)}
    </div>
  )
}

interface Proprietes { element: Element; point: PointGrammaire; repondre: (r: Resultat | null) => void; signaler: () => Promise<void> }

export function CarteGrammaire({ element, point, repondre, signaler }: Proprietes) {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const [phrases] = useState(() => phrasesDe(cleGrammaire(point.id), questions, journal))
  const [phrase] = useState(() => (element.genre === 'question' ? phrases[Math.floor(Math.random() * phrases.length)] : undefined))
  const [revele, setRevele] = useState(element.genre === 'voir')
  const [signalee, setSignalee] = useState(false)
  // En leçon, un seul exemple : les autres phrases servent juste après.
  const exemples = (phrase ? [phrase] : element.genre === 'voir' ? phrases.slice(0, 1) : phrases.slice(0, 2)).map((q) => q.explication)

  return (
    <>
      {!revele && (
        <div data-role="question">
          {phrase
            ? <><p data-role="consigne">Complète la phrase.</p><Phrase>{phrase.phrase}</Phrase><p data-role="traduction">{phrase.explication.split('\n')[1]}</p></>
            : <p data-role="mot" lang="ja">{point.titre}</p>}
        </div>
      )}
      {(revele || element.genre === 'tri') && <FicheGrammaire key={String(revele)} point={point} exemples={exemples} masquee={!revele} />}
      <div data-role="reponses">
        {element.genre === 'voir' && <button type="button" data-role="action-principale" onClick={() => repondre(null)}>Suivant</button>}
        {(!revele || element.genre === 'tri') && (
          <button type="button" data-role="reveler" aria-expanded={revele} onClick={() => setRevele(!revele)}>
            {revele ? 'Masquer' : 'Voir la réponse'}
          </button>
        )}{' '}
        {element.genre === 'question' && revele && NOTES.map(([r, texte]) => <button key={r} type="button" data-note={r} onClick={() => repondre(r)}>{texte}</button>)}
        {element.genre === 'tri' && TRI.map(([r, texte]) => <button key={r} type="button" data-note={r} onClick={() => repondre(r)}>{texte}</button>)}
      </div>
      {revele && (signalee
        ? <p role="status">Signalé. Le point apparaît dans Erreurs.</p>
        : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Signaler une erreur</button>)}
    </>
  )
}
