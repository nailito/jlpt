import type { KanjiLecon, Lecon } from './lecons'
import { sensCourt } from './proches'
import type { FicheKanji, Mot, Question, TypeQuestion } from './types'

const AVEC_TRADUCTION: TypeQuestion[] = ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase', 'usage', 'forme', 'ordre']

/** L'explication, et la traduction de la phrase quand la dernière ligne en est une. */
export function lireExplication(q: Question): { lignes: string[]; traduction?: string } {
  const lignes = q.explication.split('\n')
  // « おかげで : grâce à. J’ai réussi… » : le sens de la règle, puis la traduction.
  const regle = q.type === 'ordre' && lignes.at(-1)!.match(/^([\u3000-\u30ff\u3400-\u9fff]+ : .+?[.…]) (?=\p{Lu})(.+)$/u)
  if (regle) return { lignes: [...lignes.slice(0, -1), regle[1]], traduction: regle[2] }
  // Les textes à trous des livrets officiels ont leur traduction à part.
  const traduite = AVEC_TRADUCTION.includes(q.type) || (q.type === 'texte_trous' && !!q.pourquoi)
  return traduite && lignes.length > 1 ? { lignes: lignes.slice(0, -1), traduction: lignes.at(-1) } : { lignes }
}

/** Les mauvais choix que l'élève n'a pas pris, avec leur raison. Une même raison n'est dite qu'une fois. */
export function autresChoix({ choix, raisons }: Pick<Question, 'choix' | 'raisons'>, choisi: string | null): { choix: string[]; raison: string }[] {
  const res = new Map<string, string[]>()
  raisons.forEach((r, i) => {
    const c = choix[i + 1]
    if (r && c !== choisi) res.set(r, [...(res.get(r) ?? []), c])
  })
  return [...res].map(([raison, c]) => ({ choix: c, raison }))
}

const enHiragana = (t: string) => t.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
const SONORES: Record<string, string> = Object.fromEntries([...'かきくけこさしすせそたちつてとはひふへほ'].map((c, i) => [c, 'がぎぐげござじずぜぞだぢづでどばびぶべぼ'[i]]))
const PLOSIVES: Record<string, string> = Object.fromEntries([...'はひふへほ'].map((c, i) => [c, 'ぱぴぷぺぽ'[i]]))

/** Une lecture et ses changements de son à l'intérieur d'un mot : ほん, ぼん, ぽん ; がく, がっ. */
function formes(lecture: string): string[] {
  const [c, reste] = [lecture[0], lecture.slice(1)]
  const debuts = [lecture, ...(SONORES[c] ? [SONORES[c] + reste] : []), ...(PLOSIVES[c] ? [PLOSIVES[c] + reste] : [])]
  return debuts.flatMap((l) => (l.length > 1 && /[くきつち]$/.test(l) ? [l, l.slice(0, -1) + 'っ'] : [l]))
}
/** Les lectures d'une fiche, sans la partie écrite en kana après le kanji (た.べる donne た et たべる). */
const lecturesNues = (l: string[]) => l.map((x) => enHiragana(x).replaceAll('-', '')).flatMap((x) => [x.split('.')[0], x.replace('.', '')])

/** Comment chaque kanji se lit dans un mot. Vide si on ne peut pas en être sûr : 今日 se lit きょう d'un seul bloc. */
export function lecturesDansMot(mot: Pick<Mot, 'ecriture' | 'lecture'>, kanji: Record<string, Pick<FicheKanji, 'on' | 'kun'>>): Map<string, string> {
  const decouper = (signes: string[], reste: string): string[][] => {
    if (!signes.length) return reste ? [] : [[]]
    const [c, ...suite] = signes
    const f = kanji[c]
    const possibles = f ? [...new Set(lecturesNues([...f.on, ...f.kun]).flatMap(formes))] : [enHiragana(c)]
    return possibles.filter((l) => l && reste.startsWith(l)).flatMap((l) => decouper(suite, reste.slice(l.length)).map((d) => [l, ...d]))
  }
  const signes = [...mot.ecriture]
  const trouves = decouper(signes, enHiragana(mot.lecture))
  return new Map(trouves.length === 1 ? signes.flatMap((c, i) => (kanji[c] ? [[c, trouves[0][i]] as const] : [])) : [])
}

/** « ici » : la lecture dans le mot demandé, quand on en est sûr. « lectures » : les autres. */
export interface KanjiExplique { fiche: KanjiLecon; autre?: Mot; ici?: string; lectures: string[] }

/** Chaque kanji du mot demandé, avec un autre mot où il sert. */
export function kanjiExpliques(q: Pick<Question, 'type' | 'lien'>, lecons: Lecon[], mots: Map<string, Mot>, kanji: Record<string, FicheKanji>): KanjiExplique[] {
  if (q.type !== 'lecture_kanji' && q.type !== 'orthographe') return []
  const mot = mots.get(q.lien?.replace(/^mot:/, '') ?? '')
  if (!mot) return []
  const fiches = new Map(lecons.flatMap((l) => l.kanji.map((k) => [k.kanji, k] as const)))
  const lues = lecturesDansMot(mot, kanji)
  return [...new Set(mot.ecriture)].flatMap((c) => {
    const fiche = fiches.get(c)
    if (!fiche) return []
    const ici = lues.get(c)
    // 食べる : たべる ne dit rien de plus que た. 背中 : せい est une autre lecture que せ.
    const dite = (l: string) => !!ici && (enHiragana(l) === ici || (l.startsWith(ici) && mot.lecture.includes(l)))
    const lectures = [...fiche.kun, ...fiche.on].filter((l) => !dite(l))
    return [{ fiche, autre: fiche.mots.map((id) => mots.get(id)).find((m) => m && m.id !== mot.id), ...(ici && { ici }), lectures }]
  })
}

const PLACES = ['En première place', 'En deuxième place', 'En troisième place', 'En quatrième place']

/** Les quatre morceaux dans le bon ordre. Le premier choix est celui de ★. */
export function morceauxEnOrdre(q: Question): { morceau: string; etoile: boolean }[] {
  const rangs = q.raisons.map((r) => PLACES.indexOf(r))
  return PLACES.map((_, i) => ({ morceau: q.choix[rangs.indexOf(i) + 1], etoile: !rangs.includes(i) }))
}

/** Français d'un texte ou d'un dialogue, ligne à ligne, et d'une question avec sa bonne réponse. */
export interface TexteFr { lignes?: string[]; question?: string; reponse?: string }

/** Sans les lectures au-dessus des kanji. */
const nu = (t: string) => t.replace(/｛(.+?)\|.+?｝/g, '$1')

export interface Traduction { lignes: string[]; question?: string; reponse?: string; choix?: string[] }

/** La traduction d'une question sur un texte ou un dialogue. « choix » : ceux qu'on entend, dans l'ordre de q.choix. */
export function traductionDe(q: Question, textes: Record<string, TexteFr>): Traduction | null {
  const lignes = textes[q.groupe ?? q.id]?.lignes
  if (!lignes) return null
  if (!q.script) return { lignes, question: textes[q.id]?.question, reponse: textes[q.id]?.reponse }
  const dites = q.script.split('\n').map((l) => nu(l.slice(3)))
  const dire = (jp: string) => lignes[dites.lastIndexOf(nu(jp))]
  return { lignes, question: dire(q.phrase) ?? lignes.at(-1), reponse: textes[q.id]?.reponse, choix: q.ordre && q.choix.map(dire) }
}

/** Les phrases du dialogue ou du texte qui donnent la réponse. Dans un dialogue, avec la voix qui les dit : « F », « M2 ». */
export function phrasesCles(q: Question): { voix?: string; jp: string; fr: string }[] {
  const lignes = q.script?.split('\n')
  return q.explication.split('\n').map((jp, i) => ({ voix: lignes?.find((l) => nu(l).includes(nu(jp)))!.split(':')[0], jp, fr: q.cles![i] }))
}

const AVEC_PREUVE: TypeQuestion[] = ['lecture', 'lecture_courte', 'lecture_moyenne', 'lecture_longue', 'lecture_info', 'ecoute', 'ecoute_tache', 'ecoute_points', 'ecoute_generale']

/** Les passages du texte ou du dialogue que l'explication cite. */
export function preuves(q: Question): string[] {
  const source = nu(q.texte ?? q.script ?? '').replace(/\u3000/g, '')
  if (!source || !AVEC_PREUVE.includes(q.type)) return []
  if (q.texte && q.cles) return nu(q.explication).replace(/\u3000/g, '').split('\n')
  return nu(q.explication).replace(/\u3000/g, '').split(/[^\u3001-\u30ff\u3400-\u9fff\uff00-\uffef0-9]+|[「」：]/)
    .map((p) => p.replace(/^[、。〜]+|[、。〜]+$/g, ''))
    .filter((p) => p.length > 2 && !/^\d+$/.test(p) && source.includes(p))
}

/** Entoure les passages de ⟦ et ⟧. Un mot avec sa lecture et une case de tableau ne sont jamais coupés. */
export function surligner(ligne: string, passages: string[]): string {
  const signes = (ligne.match(/｛.+?｝|[^]/gu) ?? []).map((s) => ({ s, nu: nu(s).replace('\u3000', ''), marque: false }))
  const plein = signes.map((x) => x.nu).join('')
  for (const p of passages) {
    const debut = plein.indexOf(p)
    if (debut < 0) continue
    let i = 0
    for (const x of signes) {
      if (i < debut + p.length && i + x.nu.length > debut && x.s !== '｜') x.marque = true
      i += x.nu.length
    }
  }
  return signes.map(({ s, marque }, i) => (marque && !signes[i - 1]?.marque ? '⟦' : '') + s + (marque && !signes[i + 1]?.marque ? '⟧' : '')).join('')
}

const ecrit = (m: Mot) => (m.ecriture === m.lecture ? m.ecriture : `｛${m.ecriture}|${m.lecture}｝`)

/** Une lecture inventée ne change qu'un morceau du mot : on dit lequel. « corriger » : avec la bonne lecture de ce morceau. */
function lectureInventee(mot: Mot, lecture: string, corriger = false): string {
  const parts = mot.ecriture.match(/[㐀-鿿々]+|[^㐀-鿿々]+/g) ?? []
  const kanji = parts.filter((p) => /^[㐀-鿿々]/.test(p))
  const forme = new RegExp(`^${parts.map((p) => (kanji.includes(p) ? '(.+)' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`)
  const [bonne, fausse] = [mot.lecture.match(forme), lecture.match(forme)]
  const i = bonne && fausse ? kanji.findIndex((_, n) => bonne[n + 1] !== fausse[n + 1]) : -1
  const erreur = i < 0 ? `${mot.ecriture} ne se lit pas ainsi` : `${kanji[i]} ne se lit pas « ${fausse![i + 1]} » dans ce mot`
  return !corriger ? erreur : i < 0 ? `${erreur}. Sa lecture est ${mot.lecture}.` : `${erreur}. Ici, ${kanji[i]} se lit ${bonne![i + 1]}.`
}

type TypeMot = 'sens' | 'lecture' | 'ecriture'

/** Le mot qui a ce sens, cette lecture ou cette écriture, de préférence au même niveau. */
function motDuChoix(type: TypeMot, choix: string, mot: Mot, mots: Mot[]): Mot | undefined {
  const valeur = { sens: sensCourt, lecture: (m: Mot) => m.lecture, ecriture: (m: Mot) => m.ecriture }[type]
  const trouves = mots.filter((m) => valeur(m) === choix)
  return trouves.find((x) => x.niveau === mot.niveau) ?? trouves[0]
}

/** La même chose en phrases entières, pour la correction d'une carte de leçon. */
export function phrasesMot(type: TypeMot, mot: Mot, choix: string[], mots: Mot[]): string[] {
  return choix.slice(1).map((c) => {
    const m = motDuChoix(type, c, mot, mots)
    if (type === 'lecture') return !m ? lectureInventee(mot, c, true) : m.ecriture === m.lecture ? `c’est un autre mot : « ${sensCourt(m)} ».` : `c’est la lecture de ${ecrit(m)}, « ${sensCourt(m)} ».`
    if (type === 'sens') return m ? `c’est le sens de ${ecrit(m)}.` : 'c’est le sens d’un autre mot.'
    return m ? `ce mot se lit ${m.lecture} et veut dire « ${sensCourt(m)} ».` : 'ce mot s’écrit avec d’autres kanji.'
  })
}

/** Ce qu'était chaque mauvais choix d'une question sur un mot. Vide quand aucun mot du site n'a ce sens ou cette écriture. */
export function raisonsMot(type: TypeMot, mot: Mot, choix: string[], mots: Mot[]): string[] {
  return choix.slice(1).map((c) => {
    const m = motDuChoix(type, c, mot, mots)
    if (!m) return type === 'lecture' ? lectureInventee(mot, c) : ''
    return { sens: `se dit ${ecrit(m)}`, lecture: `c’est ${ecrit(m)}, ${sensCourt(m)}`, ecriture: `se lit ${m.lecture}, ${sensCourt(m)}` }[type]
  })
}

/** Le kanji qui a chacun des mauvais sens. */
export function raisonsKanji(fiche: KanjiLecon, choix: string[], lecons: Lecon[]): string[] {
  const niveau = lecons.find((l) => l.kanji.some((k) => k.kanji === fiche.kanji))?.niveau
  return choix.slice(1).map((c) => {
    const trouves = lecons.flatMap((l) => l.kanji.filter((x) => x.sens === c).map((x) => ({ x, n: l.niveau })))
    const k = (trouves.find(({ n }) => n === niveau) ?? trouves[0])?.x
    return k ? `c’est ${k.kanji}` : ''
  })
}
