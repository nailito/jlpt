/** Point dans le carré de KanjiVG, de 0 à 109. */
export type Point = readonly [number, number]
export const COTE = 109
const NB = 24
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Points d'un trait de KanjiVG. Les fichiers n'utilisent que M, C et S, en majuscule ou en minuscule. */
export function pointsDe(d: string): Point[] {
  const res: Point[] = []
  let x = 0, y = 0, cx = 0, cy = 0
  for (const [, c, reste] of d.matchAll(/([MmCcSs])([^A-Za-z]*)/g)) {
    const n = (reste.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    const relatif = c >= 'a'
    if (c === 'M' || c === 'm') {
      x = n[0] + (relatif ? x : 0); y = n[1] + (relatif ? y : 0); cx = x; cy = y
      res.push([x, y])
      continue
    }
    const pas = c.toLowerCase() === 'c' ? 6 : 4
    for (let i = 0; i + pas <= n.length; i += pas) {
      const v = n.slice(i, i + pas).map((a, k) => a + (relatif ? (k % 2 ? y : x) : 0))
      // S reprend la courbe précédente : son premier point de contrôle est le symétrique du dernier.
      const [x1, y1, x2, y2, x3, y3] = pas === 6 ? v : [2 * x - cx, 2 * y - cy, ...v]
      for (let k = 1; k <= 12; k++) {
        const t = k / 12, u = 1 - t
        res.push([
          u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ])
      }
      x = x3; y = y3; cx = x2; cy = y2
    }
  }
  return res
}

const longueur = (p: Point[]) => p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0)

/** Le même tracé en points régulièrement espacés : la vitesse du doigt ne compte pas. */
export function regulariser(p: Point[], nb = NB): Point[] {
  const pas = longueur(p) / (nb - 1)
  if (!pas) return Array.from({ length: nb }, () => p[0])
  const res: Point[] = [p[0]]
  let fait = 0
  for (let i = 1; i < p.length; i++) {
    const l = dist(p[i - 1], p[i])
    while (res.length < nb - 1 && l && pas * res.length <= fait + l) {
      const t = (pas * res.length - fait) / l
      res.push([p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])])
    }
    fait += l
  }
  while (res.length < nb) res.push(p[p.length - 1])
  return res
}

/** Retire le tremblement : un doigt donne beaucoup de points très proches, qui allongent faussement le trait. */
export function lisser(p: Point[], pas = 4): Point[] {
  const res = [p[0]]
  for (const q of p) if (dist(res[res.length - 1], q) >= pas) res.push(q)
  const fin = p[p.length - 1]
  if (res.length > 1 && dist(res[res.length - 1], fin) < pas) res.pop()
  return [...res, fin]
}

const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
const ecart = (a: Point[], b: Point[]) => moyenne(a.map((p, i) => dist(p, b[i])))
const centrer = (p: Point[]): Point[] => {
  const x = moyenne(p.map((q) => q[0])), y = moyenne(p.map((q) => q[1]))
  return p.map((q) => [q[0] - x, q[1] - y])
}

export type Verdict = 'juste' | 'sens' | 'ordre' | 'forme'
/** Écarts permis : la place du trait, puis sa forme. De mémoire, sans modèle dessous, la place est plus libre. */
const TOLERANCE = { modele: { place: 15, forme: 11 }, memoire: { place: 23, forme: 13 } }

/** Juge le trait dessiné par rapport au trait attendu. On regarde la place, le sens et l'ordre, pas la beauté. */
export function juger(dessin: Point[], attendus: Point[][], rang: number, mode: keyof typeof TOLERANCE): Verdict {
  if (dessin.length < 2) return 'forme'
  const net = lisser(dessin)
  if (longueur(net) < 3) return 'forme'
  const tol = TOLERANCE[mode]
  const d = regulariser(net), inverse = [...d].reverse(), l = longueur(net)
  const va = (trait: Point[], a: Point[]) => {
    const t = regulariser(trait), lt = longueur(trait)
    const e = ecart(a, t)
    return { e, ok: e <= tol.place && ecart(centrer(a), centrer(t)) <= tol.forme && l > lt * 0.4 - 3 && l < lt * 1.8 + 16 }
  }
  const ici = va(attendus[rang], d)
  const envers = va(attendus[rang], inverse)
  const plusTard = attendus.slice(rang + 1).map((t) => va(t, d)).filter((x) => x.ok)
  if (envers.ok && envers.e < ici.e * 0.6) return 'sens'
  if (plusTard.some((x) => x.e < ici.e * (ici.ok ? 0.35 : 1))) return 'ordre'
  return ici.ok ? 'juste' : 'forme'
}

/**
 * Kanji à redessiner après une erreur : ceux de la bonne écriture qui manquent dans la réponse donnée.
 * Tous, si rien n'a été choisi ou si seul l'ordre changeait. `connus` : les kanji dont on a le tracé.
 */
export function kanjiARetracer(bon: string, choisi: string | null, connus: Record<string, unknown>): string[] {
  const tous = [...new Set(bon)].filter((c) => Object.hasOwn(connus, c))
  const confondus = tous.filter((c) => !choisi?.includes(c))
  return confondus.length ? confondus : tous
}

/** Le mot à retracer après une erreur d'écriture : 以内 quand la question montrait 一週間以内. Sinon, la bonne réponse. */
export const aRetracer = (bon: string, mot?: { ecriture: string }) =>
  mot && [...mot.ecriture].every((c) => !/\p{Script=Han}/u.test(c) || bon.includes(c)) ? mot.ecriture : bon
