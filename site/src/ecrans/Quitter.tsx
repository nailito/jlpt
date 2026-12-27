import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Proprietes { titre: string; children: ReactNode; continuer: string; rester: () => void; quitter: () => void }

/** Montré seulement quand quitter fait perdre quelque chose. */
export function Quitter({ titre, children, continuer, rester, quitter }: Proprietes) {
  const fenetre = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { fenetre.current?.showModal() }, [])
  return (
    // closedby="none" : sur Android, retour fermerait la fenêtre, et on ne pourrait plus quitter ainsi.
    <dialog ref={fenetre} className="quitter" aria-labelledby={id} {...{ closedby: 'none' }}
      onCancel={(e) => { e.preventDefault(); rester() }} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); rester() } }}>
      <h2 id={id}>{titre}</h2>
      {children}
      <button type="button" data-role="action-principale" onClick={rester}>{continuer}</button>
      <button type="button" className="secondaire" onClick={quitter}>Quitter</button>
    </dialog>
  )
}
