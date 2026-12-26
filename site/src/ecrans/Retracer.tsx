import { useEffect, useMemo, useRef, useState } from 'react'
import { kanjiARetracer } from '../logique/trace'
import { Atelier } from './Atelier'
import { useTraits } from './useLecons'

/** Temps pour voir le kanji fini avant le suivant. */
const PAUSE = 700

interface Proprietes {
  /** La bonne écriture. */
  bon: string
  /** Ce qui a été répondu, ou null pour « Je ne sais pas ». */
  choisi: string | null
  /** Appelé quand tout est tracé, ou tout de suite s'il n'y a rien à tracer : on ne reste jamais bloqué. */
  fini: () => void
}

/** Après une erreur d'écriture, on redessine de mémoire les kanji confondus. */
export function Retracer({ bon, choisi, fini }: Proprietes) {
  const { contenu: traits, erreur } = useTraits()
  const liste = useMemo(() => (traits ? kanjiARetracer(bon, choisi, traits) : []), [traits, bon, choisi])
  const [rang, setRang] = useState(0)
  const [attente, setAttente] = useState(false)
  const zone = useRef<HTMLElement>(null)
  const rien = erreur || (traits !== null && !liste.length)

  useEffect(() => { if (rien) fini() }, [rien])
  // Sur un petit écran, la zone de dessin commence sous le bas de la page.
  useEffect(() => { if (liste.length) zone.current?.scrollIntoView({ block: 'nearest' }) }, [liste])
  useEffect(() => {
    if (!attente) return
    const t = setTimeout(() => { setRang((r) => r + 1); setAttente(false) }, PAUSE)
    return () => clearTimeout(t)
  }, [attente])

  if (!traits || !liste.length) return null
  const kanji = liste[rang]
  return (
    <section className="retracer" ref={zone} aria-label="Retracer">
      <p>Retrace <strong lang="ja">{kanji}</strong>{liste.length > 1 && <span> · {rang + 1} sur {liste.length}</span>}</p>
      <Atelier key={kanji} kanji={kanji} traits={traits[kanji]} mode="memoire" fini={() => (rang + 1 < liste.length ? setAttente(true) : fini())} />
    </section>
  )
}
