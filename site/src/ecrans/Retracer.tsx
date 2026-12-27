import { useEffect, useMemo, useRef, useState } from 'react'
import { kanjiARetracer } from '../logique/trace'
import { Atelier } from './Atelier'
import { useSuiteTrace } from './reponse'
import { useTraits } from './useLecons'

interface Proprietes {
  /** La bonne écriture. */
  bon: string
  /** Ce qui a été répondu, ou null pour « Je ne sais pas ». */
  choisi: string | null
  /** Tout est tracé : on passe à la suite. */
  fini: () => void
  /** Il n'y a rien à tracer : on ne reste jamais bloqué. */
  rienATracer: () => void
}

/** Après une erreur d'écriture, on redessine de mémoire les kanji confondus. */
export function Retracer({ bon, choisi, fini, rienATracer }: Proprietes) {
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
      <Atelier key={kanji} kanji={kanji} traits={traits[kanji]} mode="memoire" fini={() => setAttente(true)} />
    </section>
  )
}
