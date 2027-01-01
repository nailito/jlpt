import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aIntrus, estJuste } from '../src/logique/journee'
import { graphies } from '../src/logique/parcours/graphies'
import { normaliserVerbe } from '../src/logique/parcours/format'
import { aParcours, parcoursPour } from '../src/logique/parcours/moteur'
import { productionJuste } from '../src/logique/production'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'

const { lecons, regles }: ContenuGrammaire = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8'))
const liste = (s: string) => s.split(' ')

function clavier(prevue: string) {
  const trouvees = lecons.filter(l => aParcours(l.id)).flatMap(l => parcoursPour(l.id).exercices)
    .flatMap(x => [x.question, x.reprise]).filter(q => q?.type === 'ecrire' && q.phrase.includes('[' + prevue + ']'))
  expect(trouvees.length, prevue).toBeGreaterThan(0)
  return trouvees.map(q => q!)
}

describe('au clavier dans une leçon', () => {
  it.each([
    // Écritures d’une même réponse. Un autre mot de même son reste faux.
    ['八時ごろ', '八時頃に 8時頃 ８時ごろ はちじ頃 八時ごろ、 八時ぐらい 八時くらいに ８時ぐらいに', '七時ごろ 八字ごろ 八時間ごろ 八時ころころ'],
    ['きれいな', '綺麗な 奇麗な キレイナ', 'きれい 綺麗 きれいの 嫌いな'],
    ['作ることができます', '作ることが出来ます 作る事ができます 作る事が出来ます つくることが出来ます', '作れます 作ることができる 作るができます 作ることができました 作ることができません 造ることがでる'],
    ['動物の中で', '動物のなかで どうぶつの中で 動物の内で 動物のうちで 動物では', '動物の中に 動物より 動物が'],
    ['いちばん速い', '一番速い 最も速い もっともはやい', '速い いちばん速く より速い 一番早い'],
    ['終わったあとで', '終わった後で おわった後で 終ったあとで', '終わるあとで 終わって後で 終わった前に'],
    ['食べる前に', 'たべる前に 食べるまえに', '食べた前に 食べる前 食べるあとで'],
    ['一人だけ', '1人だけ ひとりだけ', '一人 二人だけ だけ一人'],
    ['あのかばん', 'あの鞄', 'あれかばん このかばん'],
    ['来るかどうか', '来るか来ないか くるか来ないか', 'こるかどうか 来るか 来たかどうか'],
    ['食べ終わりました', '食べ終りました たべ終わりました', '食べ終えました 食べ始めました 食べおりました'],
    ['聞いて', '聴いて きいて', '効いて 聞きて 聞く お聞き'],
    ['買ってから', 'かってから', '飼ってから 買ったから 買って 勝ってから'],
    ['会いに', 'あいに', '合いに 会うに 会うために'],
    // Autres formulations de la même idée.
    ['入ることができません', '入ることはできません 入ることができないです 入ることが出来ません', '入ることができない 入れません 入ることができます 要ることができません'],
    ['読みません', '読まないです 読んでいません 読んでないです', '読まない 読みます 読みませんでした 呼みません'],
    ['食べるとき', '食べる時 食べるときに 食べるときは 食べる時には', '食べたとき 食べると 食べるの時'],
    ['病気のとき', '病気の時 病気のときは', '病気とき 病気なとき'],
    ['小さいけど', '小さいけれども 小さいですけど 小さいですけれど', '小さいだけど 小さいから 小さくけど'],
    ['子どもがいます', '子供がいます 子どもが一人います 子供が1人います', '子どもがあります 子どもがいる 子どもはいます'],
    ['医者ですか', 'お医者さんですか', '医者です 医者か 医者ですね'],
    ['話さない', 'はなさない', '話せない はなせない 話しません 話さなかった 離さない'],
    ['書いています', '書いてます 書いているところです', '書いている 書きます 書いていました'],
    ['増えてきました', '増えて来ました 増えてきています', '増えていきました 増えてきた'],
    ['帰ったら', '帰りましたら かえったら', '帰れば 帰ると 変わったら'],
    ['待って', '待っていて 待ってて', '持って 待つ 待た'],
    ['ありません', 'ないです', 'あります ない いません'],
    ['休みなんです', 'お休みなんです 休みなのです', '休みんです 休みです 休みなんだ'],
    // Le temps, le registre et la forme demandés restent exigés.
    ['飲みました', 'のみました', '飲んだ 飲みます 飲みませんでした'],
    ['食べませんでした', '食べなかったです', '食べません 食べなかった 食べていません'],
    ['古くて', 'ふるくて', '古いし 古いで 古く'],
    ['泳ぎに', 'およぎに', '泳ぐために 泳ぐに'],
    ['泳ぐのが', '泳ぐのは', '泳ぐことが 泳ぐが'],
    ['魚が', 'さかなが', '魚は 魚を'],
  ])('%s', (prevue, bonnes, fausses) => {
    for (const q of clavier(prevue)) {
      for (const s of [prevue, ...liste(bonnes)]) expect(estJuste(q, [s]), s).toBe(true)
      for (const s of liste(fausses)) expect(estJuste(q, [s]), s).toBe(false)
    }
  })

  it('nomme la construction quand une autre tournure serait juste', () => {
    for (const [prevue, indice] of [['泳ぎに', '*ため*'], ['魚が', 'autre que は'], ['古くて', 'liaison'], ['買ってから', '*から*'], ['泳ぐのが', '*の*'],
      ['魚のほうが', '*ほう*'], ['食べませんでした', 'au passé'], ['雨の', 'sans ajouter de verbe'], ['話さない', 'forme familière']] as const)
      expect(clavier(prevue).every(q => q.consigne!.replace(/｛(.*?)\|.*?｝/g, '$1').includes(indice)), prevue).toBe(true)
  })

  it('garde l’écriture et la lecture prévues en tête, sans doublon ajouté', () => {
    const r = graphies(['八時頃', 'はちじごろ', 'はちじごろに'], normaliserVerbe)
    expect(r.slice(0, 3)).toEqual(['八時頃', 'はちじごろ', 'はちじごろに'])
    expect(r).toEqual(expect.arrayContaining(['はちじ頃']))
    expect(r.some(x => x.includes('にに'))).toBe(false)
    expect(new Set(r).size).toBe(r.length)
    // Sans lecture qui se superpose, rien n’est deviné.
    expect(graphies(['歩いて', 'いそいで'], normaliserVerbe)).toEqual(['歩いて', 'いそいで'])
  })
})

describe('par écrit en révision', () => {
  it.each([
    ['tara-ii', 'produire', 'すてたらいいですか すてればいいですか すてるといいですか suterebaiidesuka', 'すててもいいですか すてたら すてれば すてて'],
    ['tara-ii', 'rappel', 'ごうかくするといいです ごうかくできるといいです ごうかくできればいいです ごうかくしたらいいです ごうかくすればいいです', 'ごうかくすると ごうかくしていいです ごうかくするのいいです'],
    ['node', 'produire', 'やすみなので やすみですので', 'やすみので やすみだので やすみだから やすみなのに'],
    ['node', 'rappel', 'へたなので へたですので', 'へたので へただので へただから じょうずなので'],
    ['shi', 'produire', 'あたらしいし あたらしいですし', 'あたらしいだし あたらしくて'],
    ['shi', 'rappel', 'やすみだし やすみですし', 'やすみし やすみなし やすみなので'],
    ['koto-ga-dekiru', 'produire', 'ひくことができます ひくことができる', 'ひけます ひくができます ひくことができません ひくことができた'],
    ['koto-ga-dekiru', 'rappel', 'とることができません とることはできません とることができない とることはできないです', 'とることができます とれません とりません'],
    ['goro-gurai', 'produire', 'ごろ ごろに ぐらいに', 'に まで かん'],
    ['goro-gurai', 'rappel', 'ぐらい くらい ほど', 'ごろ まで'],
    ['interrogatifs', 'rappel', 'どうやって どのように どう', 'どんな どの どこ'],
    ['ichiban', 'produire', 'のなかで のうちで では', 'のなかに より が'],
    ['ichiban', 'rappel', 'いちばん もっとも', 'もっと より'],
    ['yori-hou', 'produire', 'より よりも', 'のほうが ほど が'],
    ['masu', 'produire', 'いきませんでした いかなかったです', 'いかなかった いきません いきました'],
    ['masu', 'rappel', 'みません みないです', 'みない みませんでした みます'],
    ['te-iru', 'produire', 'みています みてます みているところです', 'みている みます みていました'],
    ['mou-mada', 'produire', 'みていません みてません みてないです', 'みていない みませんでした みています'],
    ['forme-nai', 'produire', 'のまない', 'のみません のまなかった のめ'],
    ['forme-nai', 'rappel', 'みなかった', 'みない みませんでした'],
    ['te-kara', 'produire', 'きてから', 'きたから きて きったから'],
    ['ni-iku', 'produire', 'とりにいきます とりにいってきます', 'とるためにいきます とるにいきます とりにきます とりに'],
    ['ageru-morau', 'produire', 'あげます', 'くれます もらいます あげる'],
    ['ageru-morau', 'rappel', 'くれました', 'もらいました くれた くれます'],
    ['no-ga', 'produire', 'かくのが かくのは', 'かくが かくことが かいのが'],
    ['no-ga', 'rappel', 'おぼえるのは', 'おぼえるのが おぼえるは'],
    ['dake', 'produire', 'みずだけ おみずだけ', 'だけみず みずしか みずも'],
    ['noni', 'rappel', 'まったのに まっていたのに もまったのに', 'まったので まつのに まったけど'],
    ['nara', 'rappel', 'なら だったら', 'だと たら は'],
    ['te-itadakemasen-ka', 'produire', 'かしていただけませんか おかしいただけませんか', 'かしてください かしてもらえませんか かりていただけませんか'],
    ['te-mo', 'produire', 'いそがしくても', 'いそがしいけど いそがしいでも'],
    ['ka-dou-ka', 'produire', 'からいかどうか からいかからくないか', 'からいか からいだかどうか'],
    ['te-hoshii', 'produire', 'おしえてほしい おしえてもらいたい', 'おしえたい おしえほしい'],
    ['keigo-respect', 'rappel', 'おっしゃいました おっしゃっていました', 'いいました おっしゃる もうしました'],
  ] as const)('%s, %s', (id, type, bonnes, fausses) => {
    const { reponses } = regles[id][type]
    for (const s of liste(bonnes)) expect(productionJuste(s, reponses), s).toBe(true)
    for (const s of liste(fausses)) expect(productionJuste(s, reponses), s).toBe(false)
  })

  it('aucune réponse n’est écrite deux fois', () => {
    for (const [id, r] of Object.entries(regles)) for (const e of [r.produire, r.rappel]) expect(new Set(e.reponses).size, id).toBe(e.reponses.length)
  })
})

describe('dans les constructions', () => {
  const toutes = lecons.filter(l => aParcours(l.id)).flatMap(l => parcoursPour(l.id).exercices).flatMap(x => [x.question, x.reprise])
  it.each([
    [['友だちを', '迎えに', '駅へ', '行きます'], ['友だちを', '行きます', '駅へ', '迎えに']],
    [['お金を', '借りに', '森さんは', '来ました'], ['借りに', 'お金を', '森さんは', '来ました']],
    [['一度も', 'まだ', '会った', 'ことがありません'], ['会った', 'まだ', '一度も', 'ことがありません']],
    [['コーヒー', 'しか', '朝は', '飲みません'], ['しか', 'コーヒー', '朝は', '飲みません']],
    [['友だちと', 'ゲームを', '家で', 'した'], ['した', 'ゲームを', '家で', '友だちと']],
  ])('accepte %j, pas %j', (bon, faux) => {
    const q = toutes.find(q => q?.type === 'construire' && !aIntrus(q) && [...q.mots].sort().join() === [...bon].sort().join())!
    expect(q).toBeDefined()
    expect(estJuste(q, bon)).toBe(true)
    expect(estJuste(q, faux)).toBe(false)
  })
})
