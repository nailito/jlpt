import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sensCourt } from '../logique/proches'
import { kanjiARetracer } from '../logique/trace'
import type { Mot } from '../logique/types'
import { Atelier } from './Atelier'
import { useProgression } from './contexte'
import { useSuiteTrace } from './reponse'
import { useTraits } from './useLecons'

interface Proprietes {
  /** La bonne écriture. */
  bon: string
  /** L'écriture choisie. Null quand rien n'a été choisi, ou quand la question portait sur la lecture ou le sens : on retrace alors tout. */
  choisi: string | null
  /** Rappelé au-dessus du dessin quand sa lecture et son sens sont plus bas dans la page. */
  mot?: Mot
  /** Tout est tracé : on passe à la suite. */
  fini: () => void
  /** Il n'y a rien à tracer : on ne reste jamais bloqué. */
  rienATracer: () => void
}

interface Rate { bon: string; choisi?: string | null; mot?: Mot }

/** Après une erreur sur un kanji, sauf si le réglage est désactivé. `rate` : null sans erreur. `bloque` : il reste à tracer avant de continuer. */
export function useRetracer(rate: Rate | null, continuer: () => void): { bloque: boolean; retracer: ReactNode } {
  const { reglages } = useProgression()
  const [libre, setLibre] = useState(false)
  // Un mot en kana n'attend pas le chargement des tracés.
  if (!rate || reglages.retracer === false || !/\p{Script=Han}/u.test(rate.bon)) return { bloque: false, retracer: null }
  return {
    bloque: !libre,
    retracer: <Retracer bon={rate.bon} choisi={rate.choisi ?? null} mot={rate.mot} fini={() => { setLibre(true); continuer() }} rienATracer={() => setLibre(true)} />,
  }
}

/** On redessine de mémoire les kanji ratés. */
function Retracer({ bon, choisi, mot, fini, rienATracer }: Proprietes) {
  const { contenu: traits, erreur } = useTraits()
  const liste = useMemo(() => (traits ? kanjiARetracer(bon, choisi, traits) : []), [traits, bon, choisi])
  const [rang, setRang] = useState(0)
  const [attente, setAttente] = useState(false)
  const zone = useRef<HTMLElement>(null)
  const rien = erreur || (traits !== null && !liste.length)

  useEffect(() => { if (rien) rienATracer() }, [rien])
  // Sur un petit écran, la zone de dessin commence sous le bas de la page.
  useEffect(() => { if (liste.length) zone.current?.scrollIntoView({ block: 'nearest' }) }, [liste])
  useSuiteTrace(attente, () => {
    if (rang + 1 === liste.length) return fini()
    setRang(rang + 1)
    setAttente(false)
  })

  if (!traits || !liste.length) return null
  const kanji = liste[rang]
  return (
    <section className="retracer" ref={zone} aria-label="Retracer">
      <p>Retrace <strong lang="ja">{kanji}</strong>{liste.length > 1 && <span> · {rang + 1} sur {liste.length}</span>}</p>
      {mot && <p><span lang="ja">{mot.ecriture}（{mot.lecture}）</span> {sensCourt(mot)}</p>}
      <Atelier key={kanji} kanji={kanji} traits={traits[kanji]} mode="memoire" fini={() => setAttente(true)} />
    </section>
  )
}
