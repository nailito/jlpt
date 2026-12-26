import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { COTE, juger, pointsDe, type Point, type Verdict } from '../logique/trace'
import { useApplication } from './contexte'

const MESSAGES: Record<Exclude<Verdict, 'juste'>, string> = {
  sens: 'Dans l’autre sens.',
  ordre: 'Ce trait vient plus tard.',
  forme: 'Vérifie le tracé',
}
/** Ratés sur un même trait avant de le montrer. */
const ESSAIS_AVANT_AIDE = 2

function Grille() {
  return <path className="grille" d={`M${COTE / 2} 0V${COTE}M0 ${COTE / 2}H${COTE}`} />
}

/** Sans animation, chaque appui montre le trait suivant sur le modèle. */
export function Trace({ kanji, traits }: { kanji: string; traits: string[] }) {
  const { animations } = useApplication()
  const [tour, setTour] = useState(0)
  const rang = animations ? 0 : tour % (traits.length + 1)
  const action = animations ? `Revoir le tracé de ${kanji}, ${traits.length} traits`
    : rang === traits.length ? `Voir ${kanji} en entier` : `Voir le trait ${rang + 1} sur ${traits.length} de ${kanji}`
  return (
    <button type="button" className="trace" onClick={() => setTour(tour + 1)} aria-label={action} title={action}>
      <svg key={tour} viewBox={`0 0 ${COTE} ${COTE}`} aria-hidden="true">
        <Grille />
        {traits.map((d, i) => <path key={i} className="modele" d={d} />)}
        {traits.slice(0, rang || traits.length).map((d, i) => <path key={i} className={i + 1 === rang ? 'courant' : 'anime'} d={d} pathLength={1} style={{ animationDelay: `${0.3 + i * 0.55}s` }} />)}
      </svg>
    </button>
  )
}

interface Proprietes {
  kanji: string
  traits: string[]
  mode: 'modele' | 'memoire'
  /** `aide` : un trait a été montré après plusieurs ratés. */
  fini: (aide: boolean) => void
}

/** On dessine au doigt ou à la souris. Chaque trait accepté est remplacé par le trait modèle. */
export function Atelier({ kanji, traits, mode, fini }: Proprietes) {
  const attendus = useMemo(() => traits.map(pointsDe), [traits])
  const [rang, setRang] = useState(0)
  const [rates, setRates] = useState(0)
  const [message, setMessage] = useState('')
  const [dessin, setDessin] = useState<Point[]>([])
  const aidee = useRef(false)
  const encours = useRef<Point[] | null>(null)
  const termine = rang === traits.length
  const aide = !termine && (mode === 'modele' || rates >= ESSAIS_AVANT_AIDE)

  const point = (e: PointerEvent<SVGSVGElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * COTE, ((e.clientY - r.top) / r.height) * COTE]
  }
  const commencer = (e: PointerEvent<SVGSVGElement>) => {
    if (termine || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    encours.current = [point(e)]
    setDessin(encours.current)
  }
  const continuer = (e: PointerEvent<SVGSVGElement>) => {
    if (!encours.current || !e.isPrimary) return
    encours.current = [...encours.current, point(e)]
    setDessin(encours.current)
  }
  const lacher = (e: PointerEvent<SVGSVGElement>) => {
    const trait = encours.current
    if (!trait || !e.isPrimary) return
    encours.current = null
    setDessin([])
    const verdict = juger(trait, attendus, rang, mode)
    if (verdict !== 'juste') {
      setRates(rates + 1)
      if (rates + 1 >= ESSAIS_AVANT_AIDE) aidee.current = true
      setMessage(MESSAGES[verdict])
      return
    }
    setRang(rang + 1)
    setRates(0)
    setMessage('')
    if (rang + 1 === traits.length) fini(aidee.current)
  }
  const abandonner = () => { encours.current = null; setDessin([]) }
  const debut = attendus[rang]?.[0]

  return (
    <div className="atelier" data-mode={mode} data-fini={termine}>
      <svg viewBox={`0 0 ${COTE} ${COTE}`} role="img" aria-label={mode === 'modele' ? `Zone de dessin, modèle ${kanji}` : 'Zone de dessin'}
        data-rang={rang} onPointerDown={commencer} onPointerMove={continuer} onPointerUp={lacher} onPointerCancel={abandonner}>
        <Grille />
        {mode === 'modele' && traits.slice(rang).map((d, i) => <path key={i} className="modele" d={d} />)}
        {aide && <path className="aide" d={traits[rang]} />}
        {aide && debut && <circle className="depart" cx={debut[0]} cy={debut[1]} r="3.6" />}
        {traits.slice(0, rang).map((d, i) => <path key={i} className="fait" d={d} />)}
        {dessin.length > 1 && <polyline className="encre" points={dessin.map((p) => p.join(',')).join(' ')} />}
      </svg>
      <p role="status">{message || (termine ? 'Bien !' : `Trait ${rang + 1} sur ${traits.length}`)}</p>
    </div>
  )
}
