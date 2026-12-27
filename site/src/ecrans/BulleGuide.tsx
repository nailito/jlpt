import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { EtapeGuide } from '../logique/guide'
import { placerBulle, type Placement, type Rect } from '../logique/positionGuide'
import './guide.css'

interface Proprietes {
  etape: EtapeGuide
  /** Niveau visé, par exemple « N4 ». */
  niveau: string
  suite: () => void
  passer: () => void
}

const HALO = 4
const CENTREES: EtapeGuide[] = ['bienvenue', 'fin']

function textes(etape: EtapeGuide, niveau: string): { titre: string; texte: string; suite?: string } {
  switch (etape) {
    case 'bienvenue': return { titre: 'Bienvenue !', texte: `Tu prépares le JLPT ${niveau}. Je te montre par où commencer ?`, suite: 'C’est parti' }
    case 'lecons': return { titre: 'On commence ?', texte: 'Ouvre l’onglet Leçons pour découvrir les kanji, les mots et la grammaire.' }
    case 'prochaine': return { titre: 'Ta prochaine leçon', texte: 'Appuie ici pour la lancer. Je te retrouve à la fin !' }
    case 'commencer': return { titre: 'À toi d’essayer', texte: 'Lance la leçon. Je te retrouve à la fin !' }
    case 'bravo': return { titre: 'おめでとう！', texte: 'Leçon terminée ! Voyons comment organiser tes révisions.', suite: 'Voir l’accueil' }
    case 'revisions': return { titre: 'Quand réviser ?', texte: 'Tes réponses déterminent quand les mots reviennent. Tu verras ici combien sont à réviser.', suite: 'Mon objectif' }
    case 'objectif': return { titre: 'Ton objectif du jour', texte: 'Une leçon terminée compte pour un bloc. Tu peux ajuster ton objectif dans les réglages.', suite: 'Compris' }
    case 'fin': return { titre: 'À toi de jouer !', texte: 'La prochaine fois, ouvre l’accueil pour t’entraîner ou retrouve la suite dans Leçons.', suite: 'Terminer' }
  }
}

/** La première cible qui occupe de la place : un même repère peut exister dans une version cachée. */
function chercher(etape: EtapeGuide): HTMLElement | null {
  if (CENTREES.includes(etape)) return null
  return [...document.querySelectorAll<HTMLElement>(`[data-guide-cible="${etape}"]`)].find((e) => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }) ?? null
}

function vueVisible(cadre: HTMLElement): Rect {
  const v = window.visualViewport
  // La bulle laisse libres l’encoche et la barre d’accueil de l’iPhone.
  const style = getComputedStyle(cadre)
  const haut = parseFloat(style.paddingTop), bas = parseFloat(style.paddingBottom)
  return {
    left: v?.offsetLeft ?? 0, top: (v?.offsetTop ?? 0) + haut,
    width: v?.width ?? document.documentElement.clientWidth,
    height: (v?.height ?? window.innerHeight) - haut - bas,
  }
}

interface Mesure { etape: EtapeGuide; cible: Rect | null; placement: Placement }

export function BulleGuide({ etape, niveau, suite, passer }: Proprietes) {
  const bulle = useRef<HTMLElement>(null)
  const [mesure, setMesure] = useState<Mesure | null>(null)
  const id = useId()
  const contenu = textes(etape, niveau)

  useLayoutEffect(() => {
    let image = 0, amenee = false
    let observee: HTMLElement | null = null
    const planifier = () => { image ||= requestAnimationFrame(mesurer) }
    const tailles = new ResizeObserver(planifier)

    function mesurer() {
      image = 0
      const b = bulle.current
      if (!b) return
      const element = chercher(etape)
      if (element !== observee) {
        if (observee) tailles.unobserve(observee)
        if (element) tailles.observe(element)
        observee = element
      }
      const r = element?.getBoundingClientRect()
      const cible = r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null
      // Bulle rétrécie : sa hauteur naturelle est celle de son contenu.
      const height = b.style.maxHeight ? b.scrollHeight + b.offsetHeight - b.clientHeight : b.offsetHeight
      const vue = vueVisible(b.parentElement!)
      const placement = placerBulle(cible, { width: b.offsetWidth, height }, vue)
      const suivante: Mesure = { etape, cible, placement }
      setMesure((m) => (JSON.stringify(m) === JSON.stringify(suivante) ? m : suivante))

      // Une seule fois par étape, pour que la personne reste libre de faire défiler ensuite.
      if (element && cible && !amenee) {
        amenee = true
        const cachee = cible.top < vue.top || cible.top + cible.height > vue.top + vue.height
        if (cachee || (placement.position !== 'centre' && placement.maxHauteur !== null)) {
          // data-animations est absent quand la personne demande moins de mouvement.
          const doux = document.documentElement.hasAttribute('data-animations')
          element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: doux ? 'smooth' : 'instant' })
          planifier()
        }
      }
    }

    // Sans cible, le centrage et les limites sont entièrement gérés en CSS.
    if (CENTREES.includes(etape)) return
    mesurer()
    // La cible peut arriver après un chargement, ou bouger avec la page.
    const changements = new MutationObserver(planifier)
    changements.observe(document.getElementById('racine')!, { childList: true, subtree: true })
    tailles.observe(document.body)
    if (bulle.current) tailles.observe(bulle.current)
    const vue = window.visualViewport
    window.addEventListener('scroll', planifier, { capture: true, passive: true })
    window.addEventListener('resize', planifier)
    vue?.addEventListener('resize', planifier)
    vue?.addEventListener('scroll', planifier)
    document.addEventListener('transitionend', planifier, true)
    document.addEventListener('animationend', planifier, true)
    return () => {
      cancelAnimationFrame(image)
      changements.disconnect()
      tailles.disconnect()
      window.removeEventListener('scroll', planifier, { capture: true })
      window.removeEventListener('resize', planifier)
      vue?.removeEventListener('resize', planifier)
      vue?.removeEventListener('scroll', planifier)
      document.removeEventListener('transitionend', planifier, true)
      document.removeEventListener('animationend', planifier, true)
    }
  }, [etape, niveau])

  // Bienvenue et fin ne désignent rien : la page derrière attend. Aux autres étapes, elle doit répondre.
  const seule = CENTREES.includes(etape)
  useLayoutEffect(() => {
    if (!seule) return
    const page = document.getElementById('racine')!
    page.inert = true
    return () => { page.inert = false }
  }, [seule])

  // La bulle prend le focus à chaque étape : elle est annoncée, et ses boutons sont à une tabulation.
  useEffect(() => {
    bulle.current?.focus({ preventScroll: true })
  }, [etape])

  useEffect(() => {
    const touche = (e: globalThis.KeyboardEvent) => {
      // Échap ferme d'abord une fenêtre ouverte par le site.
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if (etape === 'fin') suite()
      else passer()
    }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [etape, suite, passer])

  /** La bulle est à la fin de la page : sans bouton « suite », Tab mène de « Passer » à la cible. */
  function versLaCible(e: KeyboardEvent) {
    if (e.key !== 'Tab' || e.shiftKey || contenu.suite || !(e.target as Element).matches('.guide-passer')) return
    const cible = chercher(etape)
    const visee = cible?.matches('a[href], button') ? cible : cible?.querySelector<HTMLElement>('a[href], button')
    if (!visee) return
    e.preventDefault()
    visee.focus()
  }

  const actuelle = mesure?.etape === etape ? mesure : null
  const placement: Placement = actuelle?.placement ?? { position: 'centre' }
  const cible = actuelle?.cible
  const style: (CSSProperties & { '--pointe'?: string }) | undefined = placement.position === 'centre' ? undefined : {
    left: placement.left,
    top: placement.top,
    ...(placement.pointe !== null && { '--pointe': `${placement.pointe}px` }),
    ...(placement.maxHauteur !== null && { maxHeight: placement.maxHauteur, overflowY: 'auto' }),
  }
  const renard = etape === 'bienvenue' || etape === 'fin' ? 'bienvenue' : etape === 'bravo' ? 'bravo' : 'guide'

  return createPortal(
    <div className="guide" data-etape={etape}>
      {cible && (
        <div className="guide-halo" aria-hidden="true" style={{
          position: 'fixed', left: cible.left - HALO, top: cible.top - HALO, width: cible.width + 2 * HALO, height: cible.height + 2 * HALO,
        }} />
      )}
      <section
        ref={bulle}
        className="guide-bulle"
        data-position={placement.position}
        data-fleche={placement.position !== 'centre' && placement.pointe !== null ? 'oui' : 'non'}
        style={style}
        role="dialog"
        aria-modal={seule || undefined}
        aria-labelledby={`${id}titre`}
        aria-describedby={`${id}texte`}
        tabIndex={-1}
        onKeyDown={versLaCible}
      >
        <img className="guide-renard" alt="" src={`${import.meta.env.BASE_URL}kitsune-${renard}.webp`} />
        <div className="guide-texte">
          <h2 id={`${id}titre`} lang={etape === 'bravo' ? 'ja' : undefined}>{contenu.titre}</h2>
          <p id={`${id}texte`}>{contenu.texte}</p>
        </div>
        <div className="guide-actions">
          {etape !== 'fin' && <button type="button" className="guide-passer" onClick={passer}>Passer le tutoriel</button>}
          {contenu.suite && <button type="button" className="guide-suite" onClick={suite}>{contenu.suite}</button>}
        </div>
      </section>
    </div>,
    document.body,
  )
}
