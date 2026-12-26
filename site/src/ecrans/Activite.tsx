import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { dernieresSemaines, jourDe } from '../logique/jours'
import { pluriel, useMaintenant, useProgression } from './contexte'

const SEMAINES = 26
/** Semaines cachées sur un écran étroit : voir progres.css. */
const SEMAINES_ETROIT = 18
const DEPLACEMENTS: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }

const dateDe = (jour: string) => new Date(`${jour}T12:00:00`)
const nomDuJour = (jour: string) => dateDe(jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const majuscule = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Blocs terminés, une colonne par semaine et une ligne par jour, du lundi au dimanche. */
export function Activite() {
  const { journal } = useProgression()
  const aujourdhui = jourDe(useMaintenant())
  const jours = useMemo(() => dernieresSemaines(journal, dateDe(aujourdhui), SEMAINES), [journal, aujourdhui])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [survole, setSurvole] = useState<string | null>(null)
  const grille = useRef<HTMLDivElement>(null)

  const retenu = jours.some((j) => j.jour === choisi) ? choisi! : aujourdhui
  const lu = jours.find((j) => j.jour === (survole ?? retenu))!
  const texte = (j: { jour: string; blocs: number }) => `${majuscule(nomDuJour(j.jour))} : ${j.blocs ? pluriel(j.blocs, 'bloc', 'blocs') : 'aucun bloc'}`
  // Un mois est nommé sur la semaine qui contient son premier jour. Pas sur la dernière : le nom déborderait.
  const mois = Array.from({ length: SEMAINES - 1 }, (_, s) => ({ s, premier: jours.slice(s * 7, s * 7 + 7).find((j) => j.jour.endsWith('-01')) })).filter((m) => m.premier)
  const ancienne = (s: number) => s < SEMAINES - SEMAINES_ETROIT || undefined

  const deplacer = (e: KeyboardEvent) => {
    const pas = DEPLACEMENTS[e.key]
    if (!pas) return
    e.preventDefault()
    const i = Math.max(0, Math.min(jours.length - 1, jours.findIndex((j) => j.jour === retenu) + pas))
    const cible = grille.current?.children[i] as HTMLElement | undefined
    // Les semaines cachées sur mobile ne prennent pas le focus.
    if (!cible?.offsetWidth) return
    setChoisi(jours[i].jour)
    cible.focus()
  }

  return (
    <section data-role="activite">
      <div className="tete">
        <h2>Activité</h2>
        <p aria-live="polite">{texte(lu)}</p>
      </div>
      <div className="mois" aria-hidden="true">
        {mois.map(({ s, premier }) => <span key={s} data-ancienne={ancienne(s)} style={{ '--semaine': s + 1 } as CSSProperties}>{dateDe(premier!.jour).toLocaleDateString('fr-FR', { month: 'short' })}</span>)}
      </div>
      <div className="cases" ref={grille} role="group" aria-label="Blocs terminés par jour" onKeyDown={deplacer} onPointerLeave={() => setSurvole(null)}>
        {jours.map((j, i) => (
          <button key={j.jour} type="button" data-blocs={Math.min(j.blocs, 3)} data-ancienne={ancienne(Math.floor(i / 7))} aria-label={texte(j)} aria-pressed={j.jour === retenu}
            tabIndex={j.jour === retenu ? 0 : -1} onClick={() => setChoisi(j.jour)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSurvole(j.jour) }} />
        ))}
      </div>
      <p className="echelle" aria-hidden="true">0 {[0, 1, 2, 3].map((n) => <i key={n} data-blocs={n} />)} 3 blocs ou plus</p>
    </section>
  )
}
