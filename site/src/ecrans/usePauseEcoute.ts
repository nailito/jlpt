import { useCallback, useEffect, useMemo, useState } from 'react'
import { DUREE_PAUSE, lirePause } from '../logique/pauseEcoute'

const CLE = 'jlpt-pause-ecoute'

export interface PauseEcoute {
  /** Heure de la fin, en millisecondes. Null : pas de pause. */
  fin: number | null
  lancer: () => void
  finir: () => void
}

function lireAppareil(): number | null {
  try { return lirePause(localStorage.getItem(CLE), Date.now()) } catch { return null }
}

/** La pause vaut pour cet appareil : on peut écouter sur un autre. */
export function usePauseEcoute(): PauseEcoute {
  const [fin, setFin] = useState(lireAppareil)
  const changer = useCallback((f: number | null) => {
    setFin(f)
    try {
      if (f) localStorage.setItem(CLE, String(f))
      else localStorage.removeItem(CLE)
    } catch { /* La pause dure le temps de la visite. */ }
  }, [])
  useEffect(() => {
    if (!fin) return
    const verifier = () => { if (Date.now() >= fin) setFin(null) }
    const t = setTimeout(verifier, fin - Date.now() + 50)
    // Un téléphone verrouillé arrête les minuteurs.
    document.addEventListener('visibilitychange', verifier)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', verifier) }
  }, [fin])
  useEffect(() => {
    const f = (e: StorageEvent) => { if (e.key === CLE || e.key === null) setFin(lireAppareil()) }
    addEventListener('storage', f)
    return () => removeEventListener('storage', f)
  }, [])
  return useMemo(() => ({ fin, lancer: () => changer(Date.now() + DUREE_PAUSE), finir: () => changer(null) }), [fin, changer])
}

export const heureDe = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
