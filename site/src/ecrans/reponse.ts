import { useEffect, useRef } from 'react'
import { toucheDe } from '../logique/clavier'

/** Un double appui ne doit pas répondre aussi à la question suivante, ni sauter la correction. */
const PAUSE = 350

/** Dit si ce qui est à l'écran l'est depuis assez longtemps. `vue` change avec ce qui est montré. */
export function useDelai(vue: string | number | boolean): () => boolean {
  const affichee = useRef({ vue, date: Date.now() })
  if (affichee.current.vue !== vue) affichee.current = { vue, date: Date.now() }
  return () => Date.now() - affichee.current.date >= PAUSE
}

/** Temps pour voir ce qu'on vient de tracer avant la suite. */
const PAUSE_TRACE = 700

/** Un tracé juste mène à la suite sans rien toucher. */
export function useSuiteTrace(fini: boolean, suite: () => void) {
  const garde = useRef(suite)
  garde.current = suite
  useEffect(() => {
    if (!fini) return
    const t = setTimeout(() => garde.current(), PAUSE_TRACE)
    return () => clearTimeout(t)
  }, [fini])
}

/** Une action absente laisse sa touche sans effet. */
interface Actions { repondre?: (rang: number) => void; passer?: () => void; continuer?: () => void }
const CHOIX = '[data-role="choix"], .choix-lecon'

/** 1 à 4 répondent, 0 passe, Entrée continue. */
export function useTouches(actions: Actions) {
  const garde = useRef(actions)
  garde.current = actions
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      const touche = toucheDe(e)
      if (touche === null || e.defaultPrevented || document.querySelector('dialog[open]')) return
      const cible = e.target instanceof Element ? e.target : null
      if (cible?.closest('input, select, textarea')) return
      const { repondre, passer, continuer } = garde.current
      if (touche === 'continuer') {
        // Entrée active déjà le bouton ou le lien choisi au clavier. Un choix corrigé, lui, ne fait plus rien.
        if (!continuer || (cible?.closest('button, a, summary') && !cible.closest(CHOIX))) return
        e.preventDefault()
        continuer()
      } else if (touche === 'passer') passer?.()
      else repondre?.(touche)
    }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [])
}

/** Entrée, sur une fiche à lire au milieu d'une série. */
export function ToucheContinuer({ continuer }: { continuer: () => void }) {
  useTouches({ continuer })
  return null
}
