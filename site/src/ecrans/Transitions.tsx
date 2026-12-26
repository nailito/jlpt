import type { CSSProperties, PointerEvent } from 'react'

/** Le lecteur d'écran lit le nombre d'un seul tenant. */
export function Nombre({ valeur, decalage = 0 }: { valeur: number; decalage?: number }) {
  return (
    <span className="nombre" key={valeur}>
      <span className="masque">{valeur}</span>
      <span aria-hidden="true">{Array.from(String(valeur), (c, i) =>
        <span key={i} style={{ animationDelay: `${Math.min(i + decalage, 4) * 38}ms` }}>{c}</span>)}</span>
    </span>
  )
}

/** Le point lumineux suit la souris. Sur écran tactile, il reste au point de contact. */
export function reflet(e: PointerEvent<HTMLAnchorElement>) {
  if ((e.pointerType === 'touch' && e.type === 'pointermove') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const lien = e.currentTarget
  const cadre = lien.getBoundingClientRect()
  const x = (e.clientX - cadre.left) / cadre.width
  const y = (e.clientY - cadre.top) / cadre.height
  lien.style.setProperty('--x', `${100 * x}%`)
  lien.style.setProperty('--y', `${100 * y}%`)
  lien.style.setProperty('--inclinaison', `rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 3}deg)`)
}

export function ouvrirMois(bouton: HTMLButtonElement, feuille: HTMLDialogElement | null) {
  if (!feuille) return
  const depart = bouton.getBoundingClientRect()
  feuille.showModal()
  if (!feuille.animate) return
  const fin = feuille.getBoundingClientRect()
  const x = depart.left - fin.left + (depart.width - fin.width) / 2
  const y = depart.top - fin.top + (depart.height - fin.height) / 2
  const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const depuis = reduit ? {} : {
    transform: `translate(${x}px, ${y}px) scale(${depart.width / fin.width}, ${depart.height / fin.height})`,
    borderRadius: '48px',
  }
  feuille.animate([{ ...depuis, opacity: 0.35 }, { transform: 'none', opacity: 1 }], {
    duration: reduit ? 150 : 280, easing: 'cubic-bezier(.18,.8,.24,1)',
  })
}

/** Chaque brin retombe à une abscisse différente sur le bord du bouton. */
export function Confettis() {
  return (
    <span className="confettis" aria-hidden="true">
      {[-42, -32, -25, -16, -8, 6, 14, 23, 33, 41].map((x, i) => (
        <i key={x} style={{ left: `${50 + x}%`, '--depart': `${-x}px`, animationDelay: `${(i * 37) % 90}ms` } as CSSProperties} />
      ))}
    </span>
  )
}

export function Fleche() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h17" />
      <path d="M15 7l5 5" />
      <path d="M15 17l5-5" />
    </svg>
  )
}
