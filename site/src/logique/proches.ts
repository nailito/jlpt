import { melanger } from './blocs'
import { FAMILLES, SYNONYMES } from './familles'
import synonymes from './synonymes.json'
import type { Mot } from './types'

const KANJI = /[㐀-鿿々]/g
export const finKana = (e: string) => e.match(/[ぁ-ゖ]*$/)![0]
export const sensCourt = (m: Mot) => m.sens.slice(0, 2).join(', ')

type Sens = Pick<Mot, 'sens'>

/** Une question compare un mot à des milliers d'autres : ce qui ne dépend que du mot n'est calculé qu'une fois. */
function memoire<C extends object, V>(calcul: (c: C) => V): (c: C) => V {
  const connus = new WeakMap<C, V>()
  return (c) => {
    let v = connus.get(c)
    if (v === undefined) connus.set(c, v = calcul(c))
    return v
  }
}

/** Mots trop courants pour rapprocher deux sens. */
const VIDES = new Set(['être', 'avoir', 'faire', 'dans', 'avec', 'pour', 'quelqu', 'quelque', 'chose', 'cette', 'tout', 'tous', 'plus', 'même'])

/** Ce que deux sens de même valeur ont en commun : « grande sœur » et « sœur aînée », « quatre » et « quatre (4) ». */
export const sensNus = memoire((m: Sens): string[] => {
  const nus = m.sens.flatMap((s) => s.replace(/\s*\([^)]*\)/g, '').toLowerCase().split(', ')).map((s) => s.trim())
  const mots = nus.flatMap((s) => s.split(/[^a-zà-ÿœ]+/)).filter((x) => x.length > 3 && !VIDES.has(x))
  return [...new Set([...nus, ...mots])].filter(Boolean)
})

/** Sur chaque ligne, des précisions qui s'excluent : « petit frère » n'est pas « grand frère », même si « frère » est dans les deux. */
const OPPOSES: RegExp[][] = [
  [/\b(grande?|aînée?)\b/, /\b(petite?|cadette|cadet)\b/],
  [/\b(derni(er|ère)|passée?)\b/, /\bprochaine?\b/, /\b(ce|cet|cette)\b/, /\b(chaque|tou(s|tes) les)\b/],
  [/\bdix mille\b/, /(?<!dix )\bmille\b/],
]

/** Vrai quand chacun des deux a sa précision et qu'aucune n'est commune. */
const sOpposent = (a: Sens, b: Sens) => OPPOSES.some((ligne) => {
  const [x, y] = [a, b].map((m) => ligne.map((r) => r.test(m.sens.join(', ').toLowerCase())))
  return x.includes(true) && y.includes(true) && !x.some((v, i) => v && y[i])
})

/** Vrai quand deux sens ne peuvent pas être deux choix de la même question. */
export function seConfondent(a: Sens, b: Sens): boolean {
  const nus = sensNus(a)
  return sensNus(b).some((s) => nus.includes(s)) && !sOpposent(a, b)
}

const VOISINS = new Map<string, Map<string, number>>()
for (const f of FAMILLES) for (const a of f) for (const b of f) if (a !== b) {
  const v = VOISINS.get(a) ?? new Map<string, number>()
  VOISINS.set(a, v.set(b, (v.get(b) ?? 0) + 1 / (f.length - 1)))
}
const PAIRES = new Set(SYNONYMES.flatMap((g) => g.flatMap((a) => g.map((b) => a + b))))

export const kanjiSynonymes = (a: string, b: string) => a !== b && PAIRES.has(a + b)
/** 0 quand deux kanji n'ont aucune famille commune. Une petite famille rapproche plus qu'une grande. */
export const parenteKanji = (a: string, b: string) => VOISINS.get(a)?.get(b) ?? 0
/** Dans un mot, le même kanji rapproche plus que deux kanji d'une même famille : 先月 et 来月. */
const MEME_KANJI = 0.5
const FAMILLE_MAX = 0.3

/** Dans 椅子 ou 帽子, 子 ne parle pas d'un enfant. */
const SANS_SENS = /(?<=[椅帽菓調様障])子/g
const kanjiDe = memoire((m: Mot): string[] => (m.enKanji ?? m.ecriture).replace(SANS_SENS, '').match(KANJI) ?? [])

/** Pour un mot, les kanji qui le rapprochent d'un autre, et de combien. */
const liens = memoire((m: Mot) => {
  const res = new Map<string, number>()
  for (const k of kanjiDe(m)) {
    for (const [o, p] of VOISINS.get(k) ?? []) res.set(o, Math.max(res.get(o) ?? 0, Math.min(FAMILLE_MAX, p * 0.6)))
  }
  for (const k of kanjiDe(m)) res.set(k, MEME_KANJI)
  return res
})

/** À quel point deux mots parlent de la même chose, d'après leurs kanji. */
export function parenteMots(a: Mot, b: Mot): number {
  const moyenne = (de: Mot, vers: Mot) => {
    const l = liens(vers)
    let s = 0
    for (const k of kanjiDe(de)) s += l.get(k) ?? 0
    return s && s / kanjiDe(de).length
  }
  // Presque tous les mots n'ont aucun lien : on s'arrête au premier sens.
  const versA = moyenne(b, a)
  return versA && (moyenne(a, b) + versA) / 2
}

/** Paires tirées du dictionnaire par contenu/synonymes.py. */
const LISTE: Record<string, string[]> = synonymes

/** 服 et 着物 dans le dictionnaire, ou des kanji qui se valent un à un comme dans 寒い et 冷たい. Deux sens qui s'opposent en français ne sont jamais synonymes. */
export function motsSynonymes(a: Mot, b: Mot): boolean {
  if ((LISTE[a.id]?.includes(b.id) || LISTE[b.id]?.includes(a.id)) && !sOpposent(a, b)) return true
  const [x, y] = [kanjiDe(a), kanjiDe(b)]
  return x.length === y.length && x.some((k, i) => k !== y[i]) && x.every((k, i) => k === y[i] || kanjiSynonymes(k, y[i]))
}

/** Au plus autant de choix proches gardés, pour ne pas toujours montrer les mêmes. */
const RESERVE = 9
/** Un choix nettement moins proche ne remplace pas un choix proche : on l'écarterait sans connaître la réponse. */
const PRESQUE = 0.8

interface Candidat<T> {
  x: T
  /** Du même genre que la réponse. Passe avant tout, sinon la forme du français trahirait la réponse. */
  genre?: boolean
  note: number
}

/** Trois mauvais choix, parmi les plus proches. Aucun ne se confond avec la réponse ni avec un autre. À note égale, l'ordre reçu compte. */
export function troisProches<T extends Sens>(bons: Sens[], candidats: Candidat<T>[], hasard?: () => number): T[] {
  const gardes: Candidat<T>[] = []
  const loin = (a: Candidat<T>, b: Candidat<T>) => (!!a.genre !== !!b.genre ? !a.genre : a.note < PRESQUE * b.note)
  for (const c of [...candidats].sort((a, b) => Number(!!b.genre) - Number(!!a.genre) || b.note - a.note)) {
    if (gardes.length === RESERVE || (gardes.length >= 3 && loin(c, gardes[2]))) break
    if (![...bons, ...gardes.map((g) => g.x)].some((s) => seConfondent(s, c.x))) gardes.push(c)
  }
  // Ceux qui sont nettement plus proches que le troisième sont toujours là. Le hasard ne joue qu'entre les autres.
  const surs = gardes.slice(0, 2).filter((c) => gardes[2] && loin(gardes[2], c))
  return [...surs, ...melanger(gardes.slice(surs.length), hasard)].slice(0, 3).map(({ x }) => x)
}

const INFINITIF = /^(s'|se |ne pas |être |avoir )|^[a-zà-ÿœ]+(er|ir|re)( |,|$)/
const NOMBRE = /^(?!万一)[一二三四五六七八九十百千万]+(つ|日)?$/

/** Un verbe parmi trois noms, ou un nombre parmi trois verbes, se repérerait sans connaître le mot. */
const genre = memoire((m: Mot): string => {
  const nombre = m.ecriture.match(NOMBRE)
  // « quatre » se repérerait parmi trois « … (objets) ».
  if (nombre) return { 日: 'date', つ: 'objets' }[nombre[1]] ?? 'nombre'
  if (/[うくぐすつぬぶむる]$/.test(m.ecriture) && INFINITIF.test(m.sens[0])) return 'verbe'
  // かわいい compte comme 可愛い : le même mot, montré en hiragana.
  return /[㐀-鿿々].*い$/.test(m.enKanji ?? m.ecriture) ? 'adjectif' : 'autre'
})

/** Un mot plus difficile que la leçon perd un peu : l'élève ne l'a pas encore vu. */
const PLUS_DIFFICILE = 0.05

/** Des sens faux, du même genre et du même thème : « le mois prochain » contre « le mois dernier ». */
export function fauxSens(mot: Mot, mots: Mot[], hasard?: () => number): string[] {
  // Un mot de même lecture peut aussi s'écrire comme celui-ci en kana : son sens serait juste.
  const bons = mots.filter((m) => m.ecriture === mot.ecriture || m.lecture === mot.lecture)
  const g = genre(mot), nombre = ['nombre', 'objets', 'date'].includes(g)
  const candidats = melanger(mots, hasard).flatMap((x) => {
    const parente = parenteMots(mot, x)
    // Sans lien de sens, seulement le même niveau. Peu de nombres et de dates : on les prend à tous les niveaux.
    if (!parente && x.niveau !== mot.niveau && !(nombre && genre(x) === g)) return []
    if (motsSynonymes(mot, x)) return []
    return [{ x, genre: genre(x) === g, note: Math.max(0, parente - PLUS_DIFFICILE * Math.max(0, mot.niveau - x.niveau)) }]
  })
  return troisProches(bons, candidats, hasard).map(sensCourt)
}
