import type { ReactNode } from 'react'

interface Proprietes {
  pose: 'bienvenue' | 'guide' | 'bravo'
  retour?: () => void
  children: ReactNode
}

/** Le renard repose sur le bord de la fiche. Le retour reste en dehors du formulaire. */
export function PremiersPas({ pose, retour, children }: Proprietes) {
  return (
    <div className="premiers-pas">
      {retour && (
        <button type="button" className="retour-test" onClick={retour}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
          Retour
        </button>
      )}
      <img className="renard" alt="" width="159" height="159" src={`${import.meta.env.BASE_URL}kitsune-${pose}.webp`} />
      {children}
    </div>
  )
}
