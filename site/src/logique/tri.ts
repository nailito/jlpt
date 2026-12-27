import { melanger } from './blocs'
import { finKana, sensCourt, sensNus, type KanjiLecon, type Lecon } from './lecons'
import { lectureDonnee, type Niveau } from './niveaux'
import type { Mot } from './types'

/** Dans chaque liste, quatre choix, le bon en premier : l'écran les mélange. */
export interface QuestionsMot {
  /** Absent quand la lecture est déjà donnée : mot en kana, mot entendu, ou kanji plus difficile que le niveau visé. */
  lectures?: string[]
  sens: string[]
}

const KANJI = /[㐀-鿿々]/g
/** On tire au hasard parmi les mots les plus proches, pour ne pas revoir toujours le même piège. */
const PROCHES = 10

const nbKanji = (m: Mot) => m.ecriture.match(KANJI)?.length ?? 0
const INFINITIF = /^(s'|se |ne pas |être |avoir )|^[a-zà-ÿœ]+(er|ir|re)( |,|$)/
const NOMBRE = /^[一二三四五六七八九十百千万]+(つ|日)?$/

/** Un verbe parmi trois noms, ou un nombre parmi trois verbes, se repérerait sans connaître le mot. */
function genre(m: Mot): string {
  const nombre = m.ecriture.match(NOMBRE)
  if (nombre) return nombre[1] === '日' ? 'date' : 'nombre'
  if (/[うくぐすつぬぶむる]$/.test(m.ecriture) && INFINITIF.test(m.sens[0])) return 'verbe'
  // かわいい compte comme 可愛い : le même mot, montré en hiragana.
  return /[㐀-鿿々].*い$/.test(m.enKanji ?? m.ecriture) ? 'adjectif' : 'autre'
}

/** Une suite de kanji dans un mot, avec sa lecture : 食 se lit た dans 食べる. */
interface Morceau { kanji: string; lecture: string; mot: Mot }

/** Découpe un mot en morceaux de kanji et de kana. Les kana visibles servent de repères dans la lecture. */
function morceaux(mot: Mot): { parts: string[]; lus: Morceau[] } {
  const parts = mot.ecriture.match(/[㐀-鿿々]+|[^㐀-鿿々]+/g) ?? []
  const estKanji = (p: string) => /^[㐀-鿿々]/.test(p)
  const lues = mot.lecture.match(new RegExp(`^${parts.map((p) => (estKanji(p) ? '(.+)' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`))
  // Écriture et lecture impossibles à aligner : le mot entier compte pour un morceau.
  if (!lues) return { parts: [mot.ecriture], lus: [{ kanji: mot.ecriture, lecture: mot.lecture, mot }] }
  return { parts, lus: parts.filter(estKanji).map((kanji, i) => ({ kanji, lecture: lues[i + 1], mot })) }
}

const RESERVES = new WeakMap<Mot[], Morceau[]>()
function reserve(mots: Mot[]): Morceau[] {
  let r = RESERVES.get(mots)
  if (!r) RESERVES.set(mots, r = mots.filter((m) => nbKanji(m) > 0).flatMap((m) => morceaux(m).lus))
  return r
}

/** Nombre de kana à changer pour passer d'une lecture à l'autre. */
export function ecart(a: string, b: string): number {
  let ligne = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const neuve = [i]
    for (let j = 1; j <= b.length; j++) neuve.push(Math.min(ligne[j] + 1, neuve[j - 1] + 1, ligne[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    ligne = neuve
  }
  return ligne[b.length]
}

/** Trois lectures fausses, sans que la bonne soit souvent la plus proche des autres : on la trouverait sans connaître le mot.
 *  Sa place, de la plus proche à la plus éloignée, est tirée au hasard. */
function equilibrer(bonne: string, fausses: string[], hasard: () => number = Math.random): string[] {
  const l = melanger(fausses, hasard)
  // La première place sort moins souvent : on y retombe déjà quand le mot n'a pas de lectures voisines qui conviennent.
  const place = hasard() < 0.15 ? 0 : 1 + Math.floor(hasard() * 3)
  let mieux = l.slice(0, 3)
  let min = Infinity
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (let k = j + 1; k < l.length; k++) {
    const trois = [l[i], l[j], l[k]]
    const [d, ...autres] = [bonne, ...trois].map((a) => [bonne, ...trois].reduce((s, b) => s + ecart(a, b), 0))
    const rang = autres.filter((x) => x < d).length + autres.filter((x) => x === d).length / 2
    if (Math.abs(rang - place) < min) { min = Math.abs(rang - place); mieux = trois }
  }
  return mieux
}

/** Des lectures fausses mais crédibles : un seul morceau de kanji change, les kana visibles restent en place. */
function faussesLectures(mot: Mot, mots: Mot[], hasard?: () => number): string[] {
  const vraies = new Set(mots.filter((m) => m.ecriture === mot.ecriture).map((m) => m.lecture))
  const { parts, lus } = morceaux(mot)
  const vise = melanger(lus, hasard)[0]
  const tous = reserve(mots)
  const justes = new Set(tous.filter((x) => x.kanji === vise.kanji).map((x) => x.lecture))
  const seul = finKana(mot.ecriture) === ''
  const ecart = (x: Morceau) =>
    6 * Math.abs(x.kanji.length - vise.kanji.length) + 2 * Math.abs(x.lecture.length - vise.lecture.length)
    + (finKana(x.mot.ecriture) === '' === seul ? 0 : 3) + (x.mot.niveau > mot.niveau ? 1 : 0)
    - ([...vise.kanji].some((k) => x.kanji.includes(k)) ? 3 : 0)
    - (x.lecture[0] === vise.lecture[0] ? 1 : 0) - (x.lecture.at(-1) === vise.lecture.at(-1) ? 1 : 0)
  const composer = (lecture: string) => {
    if (parts.length === 1) return lecture
    let i = 0
    return parts.map((p) => (!/^[㐀-鿿々]/.test(p) ? p : lus[i++] === vise ? lecture : lus[i - 1].lecture)).join('')
  }
  const lectures = tous.filter((x) => !justes.has(x.lecture)).map((x) => ({ x, e: ecart(x) })).sort((a, b) => a.e - b.e).map(({ x }) => composer(x.lecture))
  return equilibrer(mot.lecture, [...new Set(lectures)].filter((l) => !vraies.has(l)).slice(0, PROCHES), hasard)
}

/** Garde dans l'ordre les premiers sens sans rien de commun avec le bon ni entre eux. */
function distincts<T extends Pick<Mot, 'sens'>>(candidats: T[], pris: Set<string>, nb: number): T[] {
  const res: T[] = []
  for (const c of candidats) {
    if (res.length === nb) break
    const nus = sensNus(c)
    if (nus.some((s) => pris.has(s))) continue
    nus.forEach((s) => pris.add(s))
    res.push(c)
  }
  return res
}

/** Des sens faux, du même niveau et du même genre. */
function fauxSens(mot: Mot, mots: Mot[], nb: number, hasard?: () => number): string[] {
  // Un mot de même lecture peut aussi s'écrire comme celui-ci en kana : son sens serait juste.
  const pris = new Set(mots.filter((m) => m.ecriture === mot.ecriture || m.lecture === mot.lecture).flatMap(sensNus))
  const g = genre(mot)
  const candidats = melanger(mots.filter((m) => m.niveau === mot.niveau), hasard)
  // Peu de nombres et de dates : on les prend à tous les niveaux.
  const proches = g === 'nombre' || g === 'date' ? melanger(mots, hasard) : candidats
  return distincts([...proches.filter((m) => genre(m) === g), ...candidats], pris, nb).map(sensCourt)
}

/** La lecture, puis le sens : deux questions simples, il faut les deux pour connaître le mot. */
export function questionsMot(mot: Mot, mots: Mot[], vise: Niveau, { oreille = false, hasard }: { oreille?: boolean; hasard?: () => number } = {}): QuestionsMot {
  const sens = [sensCourt(mot), ...fauxSens(mot, mots, 3, hasard)]
  return oreille || nbKanji(mot) === 0 || lectureDonnee(mot, vise) ? { sens } : { lectures: [mot.lecture, ...faussesLectures(mot, mots, hasard)], sens }
}

/** Le sens d'un kanji parmi quatre. Les mauvais choix viennent des leçons les plus proches du même niveau. */
export function choixKanji(fiche: KanjiLecon, lecons: Lecon[], hasard?: () => number): string[] {
  const rang = lecons.findIndex((l) => l.kanji.some((k) => k.kanji === fiche.kanji))
  const voisins = lecons.map((l, i) => ({ l, d: Math.abs(i - rang) })).filter(({ l }) => l.niveau === lecons[rang].niveau)
    .sort((a, b) => a.d - b.d).flatMap(({ l }) => l.kanji).filter((k) => k.kanji !== fiche.kanji)
  const proches = distincts(voisins.map((k) => ({ sens: [k.sens] })), new Set(sensNus({ sens: [fiche.sens] })), 6)
  return [fiche.sens, ...melanger(proches, hasard).slice(0, 3).map((k) => k.sens[0])]
}
