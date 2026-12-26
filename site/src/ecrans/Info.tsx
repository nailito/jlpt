import { useId, useState, type ReactNode } from 'react'
import './Info.css'

/** Le rond ⓘ, seul. */
export function BoutonInfo({ libelle, ouvert, id, basculer }: { libelle: string; ouvert: boolean; id: string; basculer: () => void }) {
  return (
    <button className="bouton-info" type="button" aria-label={libelle} aria-expanded={ouvert} aria-controls={id} onClick={basculer}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.2" />
        <path d="M12 11v5.5M12 7.5v.1" />
      </svg>
    </button>
  )
}

interface Proprietes { titre: ReactNode; libelle: string; principal?: boolean; children: ReactNode }

/** Titre suivi d'un bouton ⓘ qui déplie ou replie son explication. */
export function Info({ titre, libelle, principal, children }: Proprietes) {
  const [ouvert, setOuvert] = useState(false)
  const id = useId()
  const Titre = principal ? 'h1' : 'h2'
  return (
    <>
      <div className="titre-info">
        <Titre>{titre}</Titre>
        <BoutonInfo libelle={libelle} ouvert={ouvert} id={id} basculer={() => setOuvert(!ouvert)} />
      </div>
      <p id={id} className="explication-info" hidden={!ouvert}>{children}</p>
    </>
  )
}
