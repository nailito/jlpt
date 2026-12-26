import { memo, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'
import { Oiseau, Ressac, Sillage, type Couche } from './Baie'
import couches from './paysage.json'
import './paysage.css'

/** Nom, puis place et taille en % du paysage. Préparé par contenu/paysage.py. */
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
  passage?: { ciel_nu: Couche; lune: Couche; eaux: Couche[]; feu_eteint: Couche; lampe: Couche; fenetres: Couche[] }
}
type Nuit = Scene & { feu: Couche }
const SCENES = couches as unknown as Record<'jour' | 'jour-m', Scene> & Record<'nuit' | 'nuit-m', Nuit>
const BASE = import.meta.env.BASE_URL
const PETIT = '(max-width: 650px)'
const FIXE = '(prefers-reduced-motion: reduce)'
export const mouvementReduit = () => matchMedia(FIXE).matches
/** Un peu plus que la plus longue transition de paysage.css, en millisecondes. */
export const DUREE_PASSAGE = 1050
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
function animer(cadre: HTMLElement, temps: RefObject<number>): () => void {
  // Sans les transitions du passage à la nuit, qui avancent seules.
  const animations = cadre.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation)
  // Les deux voiliers partagent la même phase de tangage pendant le fondu.
  const tangage = animations.find((a) => a.animationName === 'tanguer')
  if (tangage) tangage.currentTime = temps.current
  let minuteur = 0, geste = Date.now()
  const arreter = () => { clearInterval(minuteur); minuteur = 0 }
  const avancer = () => {
    if (document.hidden || Date.now() - geste > REPOS) return arreter()
    temps.current += PAS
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
function Vie({ scene: s, mouillage, anime, temps, fixe }: {
  scene: Scene; mouillage: Nuit; anime: boolean; temps: RefObject<number>; fixe: boolean
}) {
  const cadre = useRef<HTMLDivElement>(null)
  const [prete, setPrete] = useState(false)
  const p = s.passage
  const [, ...place] = mouillage.bateau
  // Le groupe r1 du jour est le reflet de la voile. Le centrer sous la lanterne.
  const reflet = { left: `${mouillage.pivot[0]}%`, top: `${mouillage.feu[2]}%`, translate: '-50% 0' }
  useEffect(() => {
    let actif = true
    Promise.all(Array.from(cadre.current!.querySelectorAll('img'), (i) => i.decode())).then(() => actif && setPrete(true), () => { /* Le paysage reste fixe. */ })
    return () => { actif = false }
  }, [])
  useEffect(() => (anime && prete ? animer(cadre.current!, temps) : undefined), [anime, prete, temps])
  return (
    <div ref={cadre} className="scene vie" data-prete={prete} data-anime={anime}
      style={{ aspectRatio: s.taille.join(' / '), '--px': `${mouillage.pivot[0]}%`, '--py': `${mouillage.pivot[1]}%` } as CSSProperties}>
      <Image couche={s.fond} />
      {!p && <Sillage taille={s.taille} reflet={reflet} />}
      {!fixe && <Ressac taille={s.taille} nuit={!!p} />}
      {!fixe && s.reflets.map((r, i) => {
        const refletBateau = !p && r[0].includes('-r1')
        return <Image key={r[0]} couche={r} classe="eclat" style={{
          animationDelay: `-${((i * 1.7) % 9).toFixed(1)}s`,
          ...(refletBateau && reflet),
        }} />
      })}
      {s.feu && <Image couche={s.feu} classe="feu" />}
      {p?.eaux.map((e) => <Image key={e[0]} couche={e} classe="eteint eau" />)}
      {p && <Image couche={p.feu_eteint} classe="eteint lampe" />}
      <div className="voilier">
        <Image couche={[s.bateau[0], ...place]} />
        {p && <Image couche={p.lampe} classe="eteint lampe" />}
        {s.lanterne && <span className="halo"><i className="lueur" style={{ left: `${s.lanterne[0]}%`, top: `${s.lanterne[1]}%` }} /></span>}
      </div>
      {p && <><Image couche={p.ciel_nu} classe="ciel-nu" /><Image couche={p.lune} classe="astre" />{p.fenetres.map((f) => <Image key={f[0]} couche={f} classe="eteint fenetre" />)}</>}
      {!fixe && s.ciel?.map((c) => <Image key={c[0]} couche={c} />)}
      {!fixe && s.oiseaux && <div className="vol">{s.oiseaux.map((o) => <Oiseau key={o[0]} cadre={o} />)}</div>}
    </div>
  )
}

/** Le paysage ne bouge que sur l'accueil. Ailleurs, il se fige là où il en est. */
export const Paysage = memo(function Paysage({ nuit, anime, passage }: { nuit: boolean; anime: boolean; passage: boolean }) {
  const petit = useMedia(PETIT), fixe = useMedia(FIXE)
  const temps = useRef(0)
  const mouillage = SCENES[petit ? 'nuit-m' : 'nuit']
  return (['jour', 'nuit'] as const).map((nom) => {
    const active = nuit === (nom === 'nuit'), fichier = nom === 'nuit' ? 'fuji-baie-nuit' : 'fuji-baie', type = nom === 'nuit' ? 'webp' : 'png'
    const scene = petit ? `${nom}-m` as const : nom
    return (
      <div key={nom} className={nom === 'nuit' ? 'paysage paysage-nuit' : 'paysage'} data-nuit={nuit} data-passage={passage} aria-hidden="true"
        style={{ '--baie': `url("${BASE}${fichier}${petit ? '-mobile' : ''}.${type}")` } as CSSProperties}>
        <picture>
          <source media={PETIT} srcSet={`${BASE}${fichier}-mobile.${type}`} />
          <img className="scene" src={`${BASE}${fichier}.${type}`} fetchPriority={active ? 'high' : 'low'} alt="" />
        </picture>
        {(!fixe || nom === 'jour') && <Vie key={scene + fixe} scene={SCENES[scene]} mouillage={mouillage} temps={temps} fixe={fixe} anime={!fixe && anime && active} />}
        {nom === 'jour' && <><div className="ombre" />{passage && !nuit && <div className="scene aube" style={{ aspectRatio: SCENES[scene].taille.join(' / ') }} />}</>}
      </div>
    )
  })
})
