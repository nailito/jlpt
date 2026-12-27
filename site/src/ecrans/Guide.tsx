import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Progression } from '../donnees/progression'
import { ecrireGuide, etapeGuide, lireGuide, phaseSuivante, type EtapeGuide, type LieuGuide, type PhaseGuide } from '../logique/guide'
import { questionsTest } from '../logique/questions'
import { BulleGuide } from './BulleGuide'
import { useApplication, useContexteBloc, useProgression } from './contexte'
import { sortirVers } from './navigation'

const CLE = 'jlpt-guide'

export interface EtatGuide {
  /** Null : pas de guide en cours. */
  phase: PhaseGuide | null
  changer: (phase: PhaseGuide | null) => void
}

function lireAppareil(): string | null {
  try { return localStorage.getItem(CLE) } catch { return null }
}

export function useEtatGuide(progression: Progression): EtatGuide {
  const [texte, setTexte] = useState(lireAppareil)
  const changer = useCallback((phase: PhaseGuide | null) => {
    const t = phase && ecrireGuide(progression.appareil, phase)
    setTexte(t)
    try {
      if (t) localStorage.setItem(CLE, t)
      else localStorage.removeItem(CLE)
    } catch { /* Le guide dure le temps de la visite. */ }
  }, [progression])
  // Passé dans un onglet, il s'arrête aussi dans les autres.
  useEffect(() => {
    const f = (e: StorageEvent) => { if (e.key === CLE || e.key === null) setTexte(lireAppareil()) }
    addEventListener('storage', f)
    return () => removeEventListener('storage', f)
  }, [])
  const phase = lireGuide(texte, progression.appareil)
  return useMemo(() => ({ phase, changer }), [phase, changer])
}

/** Le test peut se finir en plusieurs fois, par ses parties ou sur un autre appareil : seules ses réponses disent qu'il est fini. */
export function AttenteTest() {
  const { guide: { changer } } = useApplication()
  const fini = questionsTest(useContexteBloc()).length === 0
  useEffect(() => { if (fini) changer('bienvenue') }, [fini, changer])
  return null
}

function Bulle({ etape }: { etape: EtapeGuide }) {
  const { guide: { changer } } = useApplication()
  const { reglages } = useProgression()
  const suite = () => {
    changer(phaseSuivante(etape))
    // Retour ne doit pas rouvrir la leçon finie.
    if (etape === 'bravo') sortirVers('#/aujourdhui')
  }
  return <BulleGuide etape={etape} niveau={reglages.niveauVise} suite={suite} passer={() => changer(null)} />
}

/** À poser dans l'écran qui affiche la cible, seulement quand elle est là. */
export function Guide({ lieu }: { lieu: LieuGuide }) {
  const { guide: { phase, changer } } = useApplication()
  const etape = etapeGuide(phase, lieu)
  // Aller soi-même aux leçons passe la bienvenue.
  useEffect(() => { if (phase === 'bienvenue' && lieu !== 'accueil') changer('lecons') }, [phase, lieu, changer])
  return etape && <Bulle etape={etape} />
}

/** Au bilan de la première leçon. Le guide attend déjà à l'accueil : partir ailleurs ou recharger ne le perd pas. */
export function GuideBravo() {
  const { guide: { phase } } = useApplication()
  return phase === 'revisions' && <Bulle etape="bravo" />
}
