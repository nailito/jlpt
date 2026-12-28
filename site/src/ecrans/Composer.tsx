import { Ecriture } from './Ecriture'
import { Japonais } from './Texte'

interface Proprietes {
  morceaux: string[]
  /** Rangs des morceaux posés, dans l'ordre choisi. */
  poses: number[]
  poser: (poses: number[]) => void
  etat?: 'juste' | 'faux'
  /** On ne peut plus rien changer. */
  fige: boolean
  /** Ce que la phrase aura au plus long : tous les morceaux, sauf si certains sont en trop. */
  place?: string[]
  /** Les morceaux se voient, mais on ne peut pas encore les poser. */
  attente?: boolean
}

/** Toucher un morceau le pose dans la phrase, le toucher encore l'enlève. */
export function Composer({ morceaux, poses, poser, etat, fige, attente, place = morceaux }: Proprietes) {
  return (
    <Ecriture appui={false}>
      <div className="phrase-posee" data-etat={etat}>
        {/* Garde la place de la phrase entière : rien ne bouge pendant qu'on la compose. */}
        <div className="rangee reserve" aria-hidden="true">{place.map((m, i) => <span key={i} className="morceau" lang="ja"><span><Japonais>{m}</Japonais></span></span>)}</div>
        <div className="rangee" role="group" aria-label="Ta phrase">
          {poses.map((i) => (
            <button key={i} type="button" className="morceau" lang="ja" aria-disabled={fige} onClick={() => { if (!fige) poser(poses.filter((x) => x !== i)) }}><span><Japonais>{morceaux[i]}</Japonais></span></button>
          ))}
        </div>
      </div>
      <div className="rangee morceaux" role="group" aria-label="Morceaux">
        {morceaux.map((m, i) => (
          <button key={i} type="button" className="morceau" lang="ja" disabled={fige || attente || poses.includes(i)} onClick={() => poser([...poses, i])}><span><Japonais>{m}</Japonais></span></button>
        ))}
      </div>
    </Ecriture>
  )
}
