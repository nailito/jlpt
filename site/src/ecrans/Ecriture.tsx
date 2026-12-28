import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { ecrituresDe, etapesMots, type Ecritures, type ModeEcriture } from '../logique/ecriture'
import { useAcquis, useApplication, useProgression, useVise } from './contexte'

interface Valeur {
  ecritures: Ecritures
  mode: ModeEcriture
  /** Appuyer sur un mot connu montre sa lecture. Faux dans un bouton ou un lien : l'appui y sert déjà. */
  appui: boolean
}
const ContexteEcriture = createContext<Valeur>({ ecritures: new Map(), mode: 'examen', appui: false })
export const useEcriture = () => useContext(ContexteEcriture)

/** Pour tout le site : comment écrire chaque mot, d'après les réponses. */
export function EcritureDuSite({ children }: { children: ReactNode }) {
  const { mots, motsParId, questions } = useApplication()
  const { journal } = useProgression()
  const vise = useVise(), acquis = useAcquis()
  const valeur = useMemo<Valeur>(
    () => ({ ecritures: ecrituresDe(etapesMots({ journal, mots, questions, vise, acquis }), motsParId), mode: 'evolue', appui: true }),
    [journal, mots, motsParId, questions, vise, acquis],
  )
  return <ContexteEcriture.Provider value={valeur}>{children}</ContexteEcriture.Provider>
}

/** Change la façon d'écrire dans une partie de l'écran. Un mode ne revient jamais à « evolue » dans une partie qui en est sortie. */
export function Ecriture({ mode, appui = true, children }: { mode?: ModeEcriture; appui?: boolean; children: ReactNode }) {
  const avant = useEcriture()
  const valeur = useMemo(() => ({ ...avant, mode: avant.mode === 'examen' ? avant.mode : mode ?? avant.mode, appui: avant.appui && appui }), [avant, mode, appui])
  return <ContexteEcriture.Provider value={valeur}>{children}</ContexteEcriture.Provider>
}

/** Garde l'écriture du début : répondre ne change pas la phrase sous les yeux. */
export function EcritureFigee({ children }: { children: ReactNode }) {
  const [valeur] = useState(useEcriture())
  return <ContexteEcriture.Provider value={valeur}>{children}</ContexteEcriture.Provider>
}
