import type { CSSProperties } from 'react'

type Zone = [x: number, y: number, largeur: number, hauteur: number]
export type Couche = [nom: string, ...zone: Zone]

/** Coordonnées dans l'aquarelle source. On réutilise la texture déjà chargée,
 * y compris quand le paysage est recadré sur un écran très large. */
function fragment([l, h]: number[], [x, y, w, v]: Zone, gauche = x, haut = y): CSSProperties {
  return {
    left: `${100 * gauche / l}%`, top: `${100 * haut / h}%`,
    width: `${100 * w / l}%`, height: `${100 * v / h}%`,
    backgroundImage: 'var(--baie)',
    backgroundSize: `${100 * l / w}% ${100 * h / v}%`,
    backgroundPosition: `${100 * x / (l - w)}% ${100 * y / (h - v)}%`,
  }
}

/** À l'ancien mouillage, prolonger les vaguelettes voisines sous la coque.
 * À la nouvelle place, le reflet suit la coque sans tanguer avec elle. */
export function Sillage({ taille, reflet }: { taille: number[]; reflet: CSSProperties }) {
  const mobile = taille[0] < taille[1]
  return <>
    <i className="collines" style={mobile
      ? fragment(taille, [214, 868, 48, 48], 248, 868)
      : fragment(taille, [418, 423, 60, 58], 456, 425)} />
    <i className="mer-libre" style={mobile
      ? fragment(taille, [304, 913, 64, 88], 240)
      : fragment(taille, [524, 474, 72, 108], 450)} />
    <i className="sillage" style={{ ...fragment(taille, mobile ? [254, 933, 39, 59] : [468, 497, 38, 59]), ...reflet }} />
  </>
}

/** Des bandes distinctes pour le rouleau qui se brise et le bord de l'eau.
 * Les bords fondent dans le papier, sans déplacer le sable ou les herbes. */
export function Ressac({ taille, nuit }: { taille: number[]; nuit: boolean }) {
  const mobile = taille[0] < taille[1]
  const zones: Zone[] = mobile
    ? [[52, 982, 382, 144], [382, 930, 400, 140], [572, 934, 280, 150]]
    : [[92, 580, 360, 152], [996, 496, 390, 102], [1160, nuit ? 470 : 486, 342, 128]]
  return <div className="ressac">
    {zones.map((zone) => <i key={zone[0]} style={fragment(taille, zone)} />)}
  </div>
}

/** Deux ailes articulées à l'épaule et au poignet. Les plumes extérieures
 * suivent le mouvement avec un léger retard. Le corps reste horizontal. */
function Aile({ gauche }: { gauche: boolean }) {
  return <g transform={gauche ? 'translate(21 16) scale(-.92 1)' : 'translate(21 16)'}>
    <g className="aile">
      <path d="M0 0 Q4 -8 11.6 -8.7 L11.4 -7.5 Q5.6 -6.6 1 1Z" />
      <path className="plumes" d="M10.8 -8.5 Q16 -10 23 -7.3 Q17 -8.3 10.8 -7.4Z" />
    </g>
  </g>
}

export function Oiseau({ cadre: [, x, y, l, h] }: { cadre: Couche }) {
  return <div className="plane">
    <svg viewBox="0 0 46 24" overflow="visible" style={{ left: `${x}%`, top: `${y}%`, width: `${l}%`, height: `${h}%` }}>
      <Aile gauche />
      <Aile gauche={false} />
      <path d="M17 16 Q21 17 23 14.5 Q25 14 26 15.5 L24 15.7 Q21 19 17 16Z" />
    </svg>
  </div>
}
