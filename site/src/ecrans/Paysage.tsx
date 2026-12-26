import { memo, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import couches from './paysage.json'
import './paysage.css'

/** Nom, puis place et taille en % du paysage. Préparé par contenu/paysage.py. */
type Couche = [nom: string, x: number, y: number, largeur: number, hauteur: number]
interface Scene {
  taille: number[]
  reflets: Couche[]
  fond: Couche
  bateau: Couche
  pivot: number[]
  oiseaux?: Couche[]
  ciel?: Couche[]
  feu?: Couche
  lanterne?: number[]
}
const SCENES = couches as unknown as Record<'jour' | 'jour-m' | 'nuit' | 'nuit-m', Scene>
const BASE = import.meta.env.BASE_URL
const PETIT = '(max-width: 650px)'
const FIXE = '(prefers-reduced-motion: reduce)'
/** Vingt images par seconde suffisent à des mouvements aussi lents, et demandent deux fois moins de calcul que soixante. */
const PAS = 50
/** Sans un geste pendant trois minutes, le paysage se fige : personne ne le regarde. */
const REPOS = 180_000
const GESTES = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'visibilitychange'] as const

function useMedia(requete: string) {
  return useSyncExternalStore((f) => {
    const m = matchMedia(requete)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, () => matchMedia(requete).matches)
}

function Image({ couche: [nom, x, y, l, h], classe, style }: { couche: Couche; classe?: string; style?: CSSProperties }) {
  return <img className={classe} alt="" src={`${BASE}paysage/${nom}.webp`} fetchPriority="low" style={{ left: `${x}%`, top: `${y}%`, width: `${l}%`, height: `${h}%`, ...style }} />
}

/** Les animations CSS sont en pause : on les avance nous-mêmes, sans jamais les faire sauter. */
function animer(cadre: HTMLElement): () => void {
  const animations = cadre.getAnimations({ subtree: true })
  let minuteur = 0, geste = Date.now()
  const arreter = () => { clearInterval(minuteur); minuteur = 0 }
  const avancer = () => {
    if (document.hidden || Date.now() - geste > REPOS) return arreter()
    for (const a of animations) a.currentTime = Number(a.currentTime) + PAS
  }
  const reprendre = () => {
    geste = Date.now()
    if (!minuteur && !document.hidden) minuteur = window.setInterval(avancer, PAS)
  }
  reprendre()
  GESTES.forEach((g) => document.addEventListener(g, reprendre, { passive: true }))
  return () => { arreter(); GESTES.forEach((g) => document.removeEventListener(g, reprendre)) }
}

/** Voilier, reflets, lanterne et oiseaux, posés exactement sur l'image. Rien ne paraît avant que tout soit chargé. */
function Vie({ scene: s, anime }: { scene: Scene; anime: boolean }) {
  const cadre = useRef<HTMLDivElement>(null)
  const [prete, setPrete] = useState(false)
  useEffect(() => {
    let actif = true
    Promise.all(Array.from(cadre.current!.querySelectorAll('img'), (i) => i.decode())).then(() => actif && setPrete(true), () => { /* Le paysage reste fixe. */ })
    return () => { actif = false }
  }, [])
  useEffect(() => (anime && prete ? animer(cadre.current!) : undefined), [anime, prete])
  return (
    <div ref={cadre} className="scene vie" data-prete={prete} style={{ aspectRatio: s.taille.join(' / '), '--px': `${s.pivot[0]}%`, '--py': `${s.pivot[1]}%` } as CSSProperties}>
      {s.reflets.map((r, i) => <Image key={r[0]} couche={r} classe="eclat" style={{ animationDelay: `-${((i * 1.7) % 9).toFixed(1)}s` }} />)}
      {s.feu && <Image couche={s.feu} classe="feu" />}
      <Image couche={s.fond} />
      <div className="voilier">
        <Image couche={s.bateau} />
        {s.lanterne && <i className="lueur" style={{ left: `${s.lanterne[0]}%`, top: `${s.lanterne[1]}%` }} />}
      </div>
      {s.ciel?.map((c) => <Image key={c[0]} couche={c} />)}
      {s.oiseaux && <div className="vol">{s.oiseaux.map((o) => <div key={o[0]} className="plane"><Image couche={o} /></div>)}</div>}
    </div>
  )
}

/** Le paysage ne bouge que sur l'accueil. Ailleurs, il se fige là où il en est. */
export const Paysage = memo(function Paysage({ nuit, anime }: { nuit: boolean; anime: boolean }) {
  const petit = useMedia(PETIT), fixe = useMedia(FIXE)
  return (['jour', 'nuit'] as const).map((nom) => {
    const active = nuit === (nom === 'nuit'), fichier = nom === 'nuit' ? 'fuji-baie-nuit' : 'fuji-baie', type = nom === 'nuit' ? 'webp' : 'png'
    const scene = petit ? `${nom}-m` as const : nom
    return (
      <div key={nom} className={nom === 'nuit' ? 'paysage paysage-nuit' : 'paysage'} aria-hidden="true">
        <picture>
          <source media={PETIT} srcSet={`${BASE}${fichier}-mobile.${type}`} />
          <img className="scene" src={`${BASE}${fichier}.${type}`} fetchPriority={active ? 'high' : 'low'} alt="" />
        </picture>
        {!fixe && <Vie key={scene} scene={SCENES[scene]} anime={anime && active} />}
      </div>
    )
  })
})
