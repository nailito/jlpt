import { ateliers } from './ateliers.ts'
import * as journee from '../journee.ts'
import { suivi, type Pilote } from './format.ts'
import dortoir from './g4-1.ts'
import parents from './g4-21.ts'

import { dialogues } from './catalogue.ts'
export { aParcours } from './catalogue.ts'

/** Une même suite de kana change de sens selon ses voisins : ces mots cèdent alors la place à un autre découpage. */
const conditions: Record<string, [avant: string, apres: string]> = {
  // « は います » et « は いない » ne contiennent pas « oui ».
  'はい': ['', '(?!ます|ません|ない|らっしゃ)'],
  // Après une base (おいし, おもしろ, 難し, 泣き, 暖か), そう décrit une apparence, pas un ouï-dire.
  'そうです': ['(?<![しきちりかさろ])', ''],
  'そうですね': ['(?<![しきちりかさろ])', ''],
  '来るか': ['', '(?!どうか)'],
}

/** Les formes travaillées par chaque chapitre : en bleu la forme, en vert son pendant (négatif, humble, second point). */
const cibles: Record<string, [string, string?]> = {
  'g4-2': ['ほうがいいです ほうが すぎる すぎます すぎました 飲みすぎた 熱すぎます んです なんです'],
  'g4-3': ['つもり よう しよう 行こう 来よう 読もう 買おう 飲もう 会おう 泳ごう 撮ろう こと'],
  'g4-4': ['ことにしました ことになりました ことになった', 'それで それに すると ところが'],
  'g4-5': ['話せる 話せます 話せ 食べられる できる 来られる 泳げる 泳げます 書けます 読める 走れる 走れ 起きられない 歩けます 帰れます 歌える', 'ように'],
  'g4-6': ['ので', 'しまいました しまった 忘れちゃった'],
  'g4-7': ['おく おき おきます 買っとく', 'ある あり あります まで までに'],
  'g4-8': ['と', 'という'],
  'g4-9': ['なら それなら', 'やすい にくい し 書き方 使い方'],
  'g4-10': ['降ったら なったら 着いたら 安かったら だったら なかったら 帰ったら あったら 書いたら', 'ても なくても 降っても 飲んでも 遅くても 日曜日でも 読んでも 走っても'],
  'g4-11': ['聞けば 書けば 行けば 食べれば 安ければ すれば 来れば よければ 急げば 読めば 飲めば 乗れば', '聞いたら 行ったら 買ったら 書いたら どうしたら と ながら'],
  'g4-12': ['ため', 'ように'],
  'g4-13': ['ように', 'かどうか どうか 戻るか 来るか 帰るか 置いたか'],
  'g4-14': ['そう そうです 降りそう 落ちそう よさそう なさそうです', 'きます きました いきます いきましょう'],
  'g4-15': ['はず かも かもしれません でしょう', 'よう ようです みたい みたいです'],
  'g4-16': ['ところ', 'ばかり 寝てばかり 遊んでばかり 肉ばかり'],
  'g4-17': ['みて みた みます みました 食べてみたい', '始め 始めた 終わった 終わったら 終わりました 続けます 続けました 出しました 降り出しました'],
  'g4-18': ['のに ほど しか', 'ない なかった いなかった ありません 来ません 飲みません'],
  'g4-19': ['くれます くれました あげた あげました もらいました', 'いただけませんか くださいませんか もらえませんか'],
  'g4-20': ['呼ばれる 呼ばれました 笑われました 起こされました 食べられる される 来られる 踏まれて しかられた 叱られました かまれ 読まれて', 'まま'],
  'g4-22': ['間', 'ほしい ほしがって たがる たがって'],
  'g4-23': ['いらっしゃいませ いらっしゃいます いらっしゃる 召し上がる 召し上がり 召し上がります おっしゃる ご覧 なさる お帰り なる なりました お待ち',
    'まいる まいります 申す 申します いただく いただきます 拝見 うかがう うかがって うかがっても お持ち お持ちします お送り'],
}

function preparer(pilote: Pilote, titre: string, temps: number[]) {
  const titres = ['', titre, ...pilote.pages.map(p => p.titre), pilote.dialogue.titre, 'Compréhension', pilote.fin.titre, titre]
  const series: typeof journee.series = {}
  const exemples: typeof journee.exemples = {}
  const lecons: typeof journee.lecons = {}
  pilote.pages.forEach((p, i) => {
    series[i + 2] = p.exercices
    if ('texte' in p) {
      exemples[i + 2] = p.exemples
      lecons[i + 2] = p.texte
    }
  })
  series[titres.length - 3] = pilote.comprehension
  series[titres.length - 2] = pilote.fin.exercices
  // L’ordre pédagogique peut différer de l’ordre des fiches de grammaire.
  const regles = [...new Set(pilote.pages.flatMap(p => 'texte' in p ? p.exercices.flatMap(e => e.regle ? [e.regle] : []) : []))]
  const lexique = pilote.lexique
  const mots = Object.keys(lexique).sort((a, b) => b.length - a.length)
  const motif = (m: string) => {
    const [avant, apres] = conditions[m] ?? ['', '']
    return avant + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + apres
  }
  const decoupe = new RegExp('(' + mots.map(motif).join('|') + ')', 'g')
  const [bleu, vert] = cibles[pilote.id]?.map(f => f!.split(' ')) ?? pilote.couleurs
  return {
    pilote: pilote as Pilote | undefined, regles, titres, series, exemples, lecons, lexique, temps,
    titreNu: (page: number) => titres[page].replace(/[*~]/g, ''),
    motsDe: (jp: string) => jp.replaceAll(' ', '').split(decoupe).filter(Boolean),
    sensDe: (_page: number, mot: string) => lexique[mot][1],
    couleurDe: (_page: number, mot: string) => bleu.includes(mot) ? 'bleu' : vert?.includes(mot) ? 'vert' : undefined,
    ...suivi(series, titres.length - 1),
  }
}

const parcours = new Map<string, ReturnType<typeof preparer>>([
  ['g5-1', { ...journee, regles: ['o', 'ni', 'de'], pilote: undefined, temps: dialogues['g5-1'] }],
  [dortoir.id, preparer(dortoir, 'Les règles du dortoir', dialogues['g4-1'])],
  [parents.id, preparer(parents, 'Des parents sévères', dialogues['g4-21'])],
  ...ateliers.map(({ titre, pilote }) => [pilote.id, preparer(pilote, titre, dialogues[pilote.id])] as const),
])

export function parcoursPour(id: string) {
  const p = parcours.get(id)
  if (!p) throw new Error('Parcours inconnu ' + id)
  return p
}

/** Chaque mini-test clôt une séance. Les pages absolues restent les clés des réponses. */
export function seancesDe(id: string) {
  const { pilote } = parcoursPour(id)
  if (!pilote) return []
  const noms: Record<string, string[]> = {
    'g4-1': ['Demander la permission et interdire', 'Distinguer obligation et liberté'],
    'g4-21': ['Donner un ordre', 'Faire ou laisser faire', 'Être forcé de faire'],
  }
  let debut = 2
  const bornes = pilote.pages.flatMap((p, i) => 'texte' in p ? [] : [i + 2])
  return [...bornes, pilote.pages.length + 4].map((fin, i) => {
    const titre = i === bornes.length ? 'Dialogue et mise en pratique' : noms[id]?.[i] ?? pilote.pages[debut - 2].titre
    const seance = { cle: id + '/' + (i + 1), debut, fin, titre }
    debut = fin + 1
    return seance
  })
}
