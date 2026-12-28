import type { Mot } from '../logique/types'
import { useVoixMot } from './voixMot'

export function Ecouter({ mot }: { mot: Mot }) {
  const dire = useVoixMot(mot)
  return (
    <button type="button" className="ecouter-mot" onClick={dire} aria-label={`Écouter ${mot.lecture}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10v4h4l5 4V6l-5 4Zm12.5-1a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11" />
      </svg>
    </button>
  )
}
