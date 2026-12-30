import { melanger } from './blocs'
import { sensCourt, sensNus } from './proches'
import type { Mot } from './types'

/** Révision libre des kana, à part du test, des révisions et de la page Progrès. */
export type Ecriture = 'katakana' | 'hiragana'
export type Partie = 'base' | 'accents' | 'composes'
export interface Kana { kana: string; son: string }

const TABLEAUX: Record<Partie, [string[], string][]> = {
  base: [
    [[...'あいうえお'], 'a i u e o'], [[...'かきくけこ'], 'ka ki ku ke ko'], [[...'さしすせそ'], 'sa shi su se so'], [[...'たちつてと'], 'ta chi tsu te to'],
    [[...'なにぬねの'], 'na ni nu ne no'], [[...'はひふへほ'], 'ha hi fu he ho'], [[...'まみむめも'], 'ma mi mu me mo'], [[...'や・ゆ・よ'], 'ya - yu - yo'],
    [[...'らりるれろ'], 'ra ri ru re ro'], [[...'わ・を・ん'], 'wa - o - n'],
  ],
  accents: [
    [[...'がぎぐげご'], 'ga gi gu ge go'], [[...'ざじずぜぞ'], 'za ji zu ze zo'], [[...'だぢづでど'], 'da ji zu de do'],
    [[...'ばびぶべぼ'], 'ba bi bu be bo'], [[...'ぱぴぷぺぽ'], 'pa pi pu pe po'],
  ],
  composes: Object.entries({ き: 'ky', し: 'sh', ち: 'ch', に: 'ny', ひ: 'hy', み: 'my', り: 'ry', ぎ: 'gy', じ: 'j', び: 'by', ぴ: 'py' })
    .map(([k, r]) => [[...'ゃゅょ'].map((v) => k + v), `${r}a ${r}u ${r}o`]),
}

/** Kana que l'on confond en les voyant. Le premier groupe est montré sur la page. */
const RESSEMBLANTS: Record<Ecriture, string[]> = {
  katakana: ['シツソンノ', 'クタケワ', 'ウワフヲ', 'コユヨロ', 'スヌメナ', 'マアムヤ', 'チテラ', 'ルレノ', 'セヒサ', 'ホオネ'],
  hiragana: ['さきちら', 'ねれわぬ', 'ぬめあお', 'はほまけ', 'るろそ', 'いりこに', 'しつくへ', 'たなに', 'うらつ', 'すむお'],
}

export const enKatakana = (t: string) => t.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

/** Les lignes d'un tableau. null : case vide. */
export const lignes = (ecriture: Ecriture, partie: Partie): (Kana | null)[][] =>
  TABLEAUX[partie].map(([kana, sons]) => sons.split(' ').map((son, i) => (son === '-' ? null : { kana: ecriture === 'katakana' ? enKatakana(kana[i]) : kana[i], son })))

const liste = (ecriture: Ecriture, partie: Partie) => lignes(ecriture, partie).flat().filter((k) => k !== null)
const PARTIES: Partie[] = ['base', 'accents', 'composes']
const TOUS = new Map((['katakana', 'hiragana'] as const).flatMap((e) => PARTIES.flatMap((p) => liste(e, p).map((k) => [k.kana, { ...k, ecriture: e, partie: p }] as const))))

export const estKana = (k: unknown): k is string => typeof k === 'string' && TOUS.has(k)
export const sonDe = (k: string) => TOUS.get(k)!.son
export const ecritureDe = (k: string) => TOUS.get(k)!.ecriture

/** Les sons des mots étrangers, absents des tableaux. */
const ETRANGERS: Record<string, string> = {
  ファ: 'fa', フィ: 'fi', フェ: 'fe', フォ: 'fo', ティ: 'ti', ディ: 'di', トゥ: 'tu', ドゥ: 'du', デュ: 'dyu', ウィ: 'wi', ウェ: 'we', ウォ: 'wo',
  ヴァ: 'va', ヴィ: 'vi', ヴ: 'vu', ヴェ: 've', ヴォ: 'vo', シェ: 'she', ジェ: 'je', チェ: 'che', ツァ: 'tsa',
}
const LONGUES: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' }
/** Le は final de ces mots se dit wa. */
const FINALE_WA = /(こんにち|こんばん|で|また)は$/

/** La lecture d'un mot en lettres latines : ギター donne gitā, きって donne kitte. */
export function lettres(mot: string): string {
  const sons = (mot.replace(FINALE_WA, '$1わ').match(/.[ゃゅょャュョァィゥェォ]?/g) ?? []).map((k) => TOUS.get(k)?.son ?? ETRANGERS[k] ?? k)
  return sons.map((s, i) => (s === 'n' && /^[aiueoy]/.test(sons[i + 1] ?? '') ? "n'" : s)).join('')
    .replace(/[っッ](.)/g, (_, c: string) => (c === 'c' ? 'tc' : c + c))
    .replace(/([aiueo])ー/g, (_, v: string) => LONGUES[v])
}

/** Nombre de lettres à changer pour passer d'une lecture à l'autre. */
function ecart(a: string, b: string): number {
  let ligne = [...b, ''].map((_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const suite = [i]
    for (let j = 1; j <= b.length; j++) suite.push(Math.min(ligne[j] + 1, suite[j - 1] + 1, ligne[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    ligne = suite
  }
  return ligne[b.length]
}

export type Source = 'erreurs' | 'ressemblants' | 'tous' | 'accents' | 'composes'
export type TypeKana = 'lire' | 'entendre' | 'ecrire' | 'mot'
/** `kana` : celui que désigne ce choix, pour comparer les deux kana confondus. */
export interface ChoixKana { texte: string; kana?: string; /** Question sur un mot : sa lecture, en petit sous le sens. */ lu?: string }
export interface QuestionKana {
  type: TypeKana
  kana: string
  mot?: string
  /** Texte du bon choix. Vide quand on écrit. */
  bon: string
  /** Déjà mélangés. */
  choix: ChoixKana[]
}

export const TAILLE = 10
const TYPES: TypeKana[] = ['lire', 'entendre', 'ecrire', 'lire', 'mot']

type Contexte = { mots: Mot[]; /** Les sons sont chargés. */ son: boolean; hasard?: () => number }

/** Comment un mot s'écrit en kana, s'il s'écrit bien dans cette écriture. */
function enKana(m: Mot, ecriture: Ecriture): string | null {
  const texte = ecriture === 'katakana' ? m.ecriture : m.lecture
  return !m.affixe && (ecriture === 'katakana' ? /^[ァ-ヺー]+$/ : /^[ぁ-ゖ]+$/).test(texte) ? texte : null
}

/** Le mot le plus simple du site qui commence par ce kana, ou qui le contient. */
export function exemple(k: string, mots: Mot[]): { mot: string; sens: string } | null {
  const e = ecritureDe(k)
  // シ : « シート » plutôt que « シャツ », qui se lit sha.
  const seul = new RegExp(`${k}(?![ゃゅょャュョァィゥェォ])`)
  let meilleur: { mot: string; sens: string; note: number } | null = null
  for (const m of mots) {
    const mot = enKana(m, e)
    const place = mot?.search(seul) ?? -1
    if (!mot || place < 0 || mot.length <= k.length || mot.length > 6) continue
    const note = (place && 100) + (5 - m.niveau) * 10 + Math.abs(mot.length - 3)
    if (!meilleur || note < meilleur.note) meilleur = { mot, sens: m.sens[0], note }
  }
  return meilleur
}

const melange = (groupes: string[], hasard?: () => number) => melanger(groupes, hasard).flatMap((g) => [...g])

/** Mauvais choix : ce qui ressemble, puis les lignes voisines, puis le reste. Jamais deux fois le même son. */
function voisins(k: string, nb: number, hasard?: () => number): string[] {
  const { ecriture, partie, son } = TOUS.get(k)!
  const memes = liste(ecriture, partie).map((x) => x.kana)
  const rang = memes.indexOf(k), sons = new Set([son]), res: string[] = []
  const ordre = [
    ...melanger(RESSEMBLANTS[ecriture].filter((g) => g.includes(k)).flatMap((g) => [...g]), hasard),
    ...melanger(memes.slice(Math.max(0, rang - 4), rang + 5), hasard),
    ...melanger(memes, hasard),
  ]
  for (const x of ordre) {
    if (res.length === nb) break
    if (sons.has(sonDe(x))) continue
    sons.add(sonDe(x))
    res.push(x)
  }
  return res
}

function questionMot(k: string, { mots, hasard }: Contexte): QuestionKana | null {
  const ecriture = ecritureDe(k)
  const reserve = mots.flatMap((m) => {
    const mot = m.niveau >= (ecriture === 'katakana' ? 4 : 5) ? enKana(m, ecriture) : null
    return mot && mot.length > 1 && mot.length < 8 && sensCourt(m).length < 26 ? [{ m, mot, lu: lettres(mot) }] : []
  })
  const cible = melanger(reserve.filter((x) => x.mot.includes(k)), hasard)[0]
  if (!cible) return null
  const sens = new Set(sensNus(cible.m)), lus = new Set([cible.lu]), autres: typeof reserve = []
  // La lecture est sous chaque choix : des lectures proches obligent à lire tout le mot, pas seulement son premier kana.
  const proches = melanger(reserve, hasard).slice(0, 60).map((x) => ({ x, e: ecart(x.lu, cible.lu) })).sort((a, b) => a.e - b.e)
  // Ni la même lecture, ni deux choix de même sens, ni une longueur qui trahirait la réponse.
  for (const { x } of proches) {
    if (autres.length === 3) break
    if (lus.has(x.lu) || Math.abs(x.mot.length - cible.mot.length) > 2 || sensNus(x.m).some((s) => sens.has(s))) continue
    sensNus(x.m).forEach((s) => sens.add(s))
    lus.add(x.lu)
    autres.push(x)
  }
  if (autres.length < 3) return null
  return { type: 'mot', kana: k, mot: cible.mot, bon: sensCourt(cible.m), choix: melanger([cible, ...autres].map((x) => ({ texte: sensCourt(x.m), lu: x.lu })), hasard) }
}

function composer(k: string, type: TypeKana, c: Contexte): QuestionKana {
  if (type === 'mot') {
    const q = questionMot(k, c)
    if (q) return q
  }
  // を et お ont le même son, ぢ et じ aussi : « Écris o » ou « Écris ji » aurait deux bonnes réponses. Les sons composés n'ont pas de tracé.
  if (type === 'ecrire' && k.length === 1 && !'をぢづヲヂヅ'.includes(k)) return { type, kana: k, bon: '', choix: [] }
  const choix = melanger([k, ...voisins(k, 3, c.hasard)], c.hasard)
  if (type === 'entendre' && c.son) return { type, kana: k, bon: k, choix: choix.map((x) => ({ texte: x, kana: x })) }
  return { type: 'lire', kana: k, bon: sonDe(k), choix: choix.map((x) => ({ texte: sonDe(x), kana: x })) }
}

/** La même question sans le son, pendant une pause de l'écoute : le kana s'affiche et on choisit sa lecture. */
export const sansSon = (q: QuestionKana): QuestionKana =>
  q.type === 'entendre' ? { type: 'lire', kana: q.kana, bon: sonDe(q.kana), choix: q.choix.map((x) => ({ ...x, texte: sonDe(x.kana!) })) } : q

/** Dix kana à demander. Peu d'erreurs : chacune revient deux fois au plus, puis ceux qui leur ressemblent. */
function choisir(source: Source, ecriture: Ecriture, erreurs: string[], hasard?: () => number): string[] {
  const tous = melanger(liste(ecriture, source === 'accents' || source === 'composes' ? source : 'base').map((k) => k.kana), hasard)
  if (source === 'ressemblants') return [...new Set(melange(RESSEMBLANTS[ecriture], hasard))].slice(0, TAILLE)
  if (source !== 'erreurs') return tous.slice(0, TAILLE)
  const rates = erreurs.filter((k) => ecritureDe(k) === ecriture).slice(0, TAILLE)
  const proches = [...new Set([...rates.flatMap((k) => voisins(k, 3, hasard)), ...tous])].filter((k) => !rates.includes(k))
  return [...melanger(rates, hasard), ...melanger([...rates, ...proches].slice(0, Math.max(0, TAILLE - rates.length)), hasard)]
}

export function composerSerie(source: Source, ecriture: Ecriture, erreurs: string[], contexte: Contexte): QuestionKana[] {
  const poses = new Map<string, TypeKana>()
  return choisir(source, ecriture, erreurs, contexte.hasard).map((k, i) => {
    // Un kana qui revient change de question.
    const type = [...TYPES.slice(i % TYPES.length), ...TYPES].find((t) => t !== poses.get(k))!
    const q = composer(k, type, contexte)
    poses.set(k, q.type)
    return q
  })
}

/** Raté : en tête de la liste. Réussi, et pas raté dans cette série : retiré. */
export const noterKana = (erreurs: string[], k: string, juste: boolean, rateDansLaSerie: boolean): string[] =>
  juste && rateDansLaSerie ? erreurs : juste ? erreurs.filter((x) => x !== k) : [k, ...erreurs.filter((x) => x !== k)]

export const groupeMontre = (ecriture: Ecriture) => RESSEMBLANTS[ecriture][0].slice(0, 4)
