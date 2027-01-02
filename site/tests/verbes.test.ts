import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { formes, type Forme } from '../src/logique/conjugaison/types'
import { conjuguer, estJuste, verbes } from '../src/logique/conjugaison/verbes'
import type { Mot } from '../src/logique/types'

/** Écrites à la main, sans passer par le moteur : て, た, ない, potentiel, passif, causatif. */
const ATTENDUES = `
買う 買って 買った 買わない 買える 買われる 買わせる
使う 使って 使った 使わない 使える 使われる 使わせる
洗う 洗って 洗った 洗わない 洗える 洗われる 洗わせる
歌う 歌って 歌った 歌わない 歌える 歌われる 歌わせる
手伝う 手伝って 手伝った 手伝わない 手伝える 手伝われる 手伝わせる
払う 払って 払った 払わない 払える 払われる 払わせる
待つ 待って 待った 待たない 待てる 待たれる 待たせる
持つ 持って 持った 持たない 持てる 持たれる 持たせる
立つ 立って 立った 立たない 立てる 立たれる 立たせる
作る 作って 作った 作らない 作れる 作られる 作らせる
取る 取って 取った 取らない 取れる 取られる 取らせる
送る 送って 送った 送らない 送れる 送られる 送らせる
乗る 乗って 乗った 乗らない 乗れる 乗られる 乗らせる
座る 座って 座った 座らない 座れる 座られる 座らせる
帰る 帰って 帰った 帰らない 帰れる 帰られる 帰らせる
切る 切って 切った 切らない 切れる 切られる 切らせる
走る 走って 走った 走らない 走れる 走られる 走らせる
入る 入って 入った 入らない 入れる 入られる 入らせる
飲む 飲んで 飲んだ 飲まない 飲める 飲まれる 飲ませる
読む 読んで 読んだ 読まない 読める 読まれる 読ませる
休む 休んで 休んだ 休まない 休める 休まれる 休ませる
頼む 頼んで 頼んだ 頼まない 頼める 頼まれる 頼ませる
遊ぶ 遊んで 遊んだ 遊ばない 遊べる 遊ばれる 遊ばせる
呼ぶ 呼んで 呼んだ 呼ばない 呼べる 呼ばれる 呼ばせる
運ぶ 運んで 運んだ 運ばない 運べる 運ばれる 運ばせる
選ぶ 選んで 選んだ 選ばない 選べる 選ばれる 選ばせる
死ぬ 死んで 死んだ 死なない 死ねる 死なれる 死なせる
書く 書いて 書いた 書かない 書ける 書かれる 書かせる
聞く 聞いて 聞いた 聞かない 聞ける 聞かれる 聞かせる
歩く 歩いて 歩いた 歩かない 歩ける 歩かれる 歩かせる
置く 置いて 置いた 置かない 置ける 置かれる 置かせる
働く 働いて 働いた 働かない 働ける 働かれる 働かせる
行く 行って 行った 行かない 行ける 行かれる 行かせる
泳ぐ 泳いで 泳いだ 泳がない 泳げる 泳がれる 泳がせる
急ぐ 急いで 急いだ 急がない 急げる 急がれる 急がせる
脱ぐ 脱いで 脱いだ 脱がない 脱げる 脱がれる 脱がせる
話す 話して 話した 話さない 話せる 話される 話させる
貸す 貸して 貸した 貸さない 貸せる 貸される 貸させる
出す 出して 出した 出さない 出せる 出される 出させる
返す 返して 返した 返さない 返せる 返される 返させる
探す 探して 探した 探さない 探せる 探される 探させる
食べる 食べて 食べた 食べない 食べられる 食べられる 食べさせる
見る 見て 見た 見ない 見られる 見られる 見させる
起きる 起きて 起きた 起きない 起きられる 起きられる 起きさせる
寝る 寝て 寝た 寝ない 寝られる 寝られる 寝させる
教える 教えて 教えた 教えない 教えられる 教えられる 教えさせる
着る 着て 着た 着ない 着られる 着られる 着させる
開ける 開けて 開けた 開けない 開けられる 開けられる 開けさせる
閉める 閉めて 閉めた 閉めない 閉められる 閉められる 閉めさせる
借りる 借りて 借りた 借りない 借りられる 借りられる 借りさせる
覚える 覚えて 覚えた 覚えない 覚えられる 覚えられる 覚えさせる
答える 答えて 答えた 答えない 答えられる 答えられる 答えさせる
変える 変えて 変えた 変えない 変えられる 変えられる 変えさせる
捨てる 捨てて 捨てた 捨てない 捨てられる 捨てられる 捨てさせる
調べる 調べて 調べた 調べない 調べられる 調べられる 調べさせる
出る 出て 出た 出ない 出られる 出られる 出させる
する して した しない できる される させる
勉強する 勉強して 勉強した 勉強しない 勉強できる 勉強される 勉強させる
紹介する 紹介して 紹介した 紹介しない 紹介できる 紹介される 紹介させる
来る 来て 来た 来ない 来られる 来られる 来させる`.trim().split('\n').map((l) => l.split(' '))

const OBLIGATOIRES = '買う 待つ 帰る 切る 着る 飲む 読む 遊ぶ 死ぬ 書く 聞く 泳ぐ 急ぐ 話す 貸す 食べる 見る 起きる 寝る 教える する 来る 行く 使う 作る 持つ 呼ぶ 取る 洗う 開ける'.split(' ')
const v = (jp: string) => verbes.find((x) => x.jp === jp)!
const juste = (saisie: string, jp: string, forme: Forme) => estJuste(saisie, conjuguer(v(jp), forme))
const toutes = verbes.flatMap((verbe) => formes.map((forme) => ({ verbe, forme, solution: conjuguer(verbe, forme) })))

describe('lexique', () => {
  it('contient les verbes communs, une seule fois chacun', () => {
    expect(new Set(verbes.map((x) => x.jp)).size).toBe(verbes.length)
    for (const jp of OBLIGATOIRES) expect(v(jp), jp).toBeDefined()
    for (const jp of ['ある', '有る', '分かる', '知る', 'できる', '要る']) expect(v(jp)).toBeUndefined()
  })
  it('reprend les lectures du catalogue du site', () => {
    const mots = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8')) as Mot[]
    const ids = new Set(mots.map((m) => m.id))
    for (const { jp, kana, sens } of verbes) {
      expect(sens, jp).not.toBe('')
      const nom = jp !== 'する' && jp.endsWith('する')
      expect(ids.has(nom ? `${jp.slice(0, -2)}|${kana.slice(0, -2)}` : `${jp}|${kana}`), jp).toBe(true)
    }
  })
})

describe('conjugaison', () => {
  it('donne les six formes attendues de chaque verbe', () => {
    expect(ATTENDUES.map(([jp]) => jp)).toEqual(verbes.map((x) => x.jp))
    for (const [jp, ...attendues] of ATTENDUES) expect(formes.map((f) => conjuguer(v(jp), f).jp), jp).toEqual(attendues)
  })
  it('garde la lecture du verbe dans chaque forme', () => {
    for (const { verbe, solution } of toutes) {
      if (verbe.jp === '来る') continue
      const fin = /[ぁ-ゖ]*$/.exec(verbe.jp)![0]
      const kanji = verbe.jp.slice(0, -fin.length || undefined), lu = verbe.kana.slice(0, verbe.kana.length - fin.length)
      expect(solution.kana, solution.jp).toBe(kanji === verbe.jp ? solution.jp : solution.jp.replace(kanji, lu))
    }
  })
  it('lit 来 き ou こ selon la forme', () =>
    expect(formes.map((f) => conjuguer(v('来る'), f).kana)).toEqual(['きて', 'きた', 'こない', 'こられる', 'こられる', 'こさせる']))
  it('refuse un verbe qu’il ne sait pas conjuguer', () => {
    expect(() => conjuguer({ jp: '静か', kana: 'しずか', sens: 'x', groupe: 'godan' }, 'te')).toThrow()
    expect(() => conjuguer({ jp: '行く', kana: 'いく', sens: 'x', groupe: 'irregulier' }, 'te')).toThrow()
  })
})

describe('familles et règles', () => {
  const familles = (forme: Forme) => Object.fromEntries(OBLIGATOIRES.map((jp) => [jp, conjuguer(v(jp), forme).famille]))
  it('regroupe les sons en て et en た', () => {
    expect(familles('ta')).toEqual(familles('te'))
    expect(familles('te')).toMatchObject({
      買う: 'う・つ・る', 待つ: 'う・つ・る', 作る: 'う・つ・る', 飲む: 'む・ぶ・ぬ', 遊ぶ: 'む・ぶ・ぬ', 死ぬ: 'む・ぶ・ぬ', 書く: 'く', 泳ぐ: 'ぐ', 話す: 'す',
      食べる: 'る-verbes', 着る: 'る-verbes', 切る: 'Pièges en る', 帰る: 'Pièges en る', 行く: 'Irréguliers', する: 'Irréguliers', 来る: 'Irréguliers',
    })
  })
  it('isole le passage de う à わ, et ne garde 行く en exception qu’en て et en た', () => {
    for (const f of ['nai', 'passif', 'causatif'] as const) expect(familles(f)).toMatchObject({ 買う: 'Verbes en う', 書く: 'う-verbes', 行く: 'う-verbes', 切る: 'Pièges en る', 着る: 'る-verbes', 来る: 'Irréguliers' })
    expect(familles('potentiel')).toMatchObject({ 買う: 'う-verbes', 行く: 'う-verbes' })
  })
  it('ne range dans les pièges que les う-verbes qui ressemblent à un る-verbe', () =>
    expect(verbes.filter((x) => conjuguer(x, 'te').famille === 'Pièges en る').map((x) => x.jp)).toEqual(['帰る', '切る', '走る', '入る']))
  it('a plusieurs verbes dans chaque famille', () => {
    for (const forme of formes) {
      const nombre = new Map<string, number>()
      for (const x of verbes) { const { famille } = conjuguer(x, forme); nombre.set(famille, (nombre.get(famille) ?? 0) + 1) }
      for (const [famille, n] of nombre) expect(n, forme + ' ' + famille).toBeGreaterThan(2)
    }
  })
  it('explique la transformation exacte', () => {
    const regle = (jp: string, f: Forme) => conjuguer(v(jp), f).regle
    expect(regle('飲む', 'te')).toBe('飲む est un う-verbe : む devient んで.')
    expect(regle('行く', 'ta')).toBe('行く est une exception : く devient った, et non いた.')
    expect(regle('買う', 'nai')).toBe('買う est un う-verbe : う devient わ, et non あ, puis on ajoute ない.')
    expect(regle('切る', 'passif')).toBe('切る ressemble à un る-verbe, mais c’est un う-verbe : る devient ら, puis on ajoute れる.')
    expect(regle('食べる', 'causatif')).toBe('食べる est un る-verbe : on retire る, puis on ajoute させる.')
    expect(regle('来る', 'nai')).toBe('来る est irrégulier : ici, 来 se lit こ, suivi de ない.')
    expect(regle('する', 'potentiel')).toBe('する est irrégulier : il devient できる.')
    for (const { solution } of toutes) expect(solution.regle).toMatch(/^[^\u2013\u2014]+\.$/)
  })
})

describe('réponse', () => {
  it('accepte les kanji, les kana et les katakana de toutes les formes', () => {
    for (const { solution } of toutes) {
      const katakana = solution.kana.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
      for (const s of [solution.jp, solution.kana, katakana, ` ${solution.jp}。`]) expect(estJuste(s, solution), s).toBe(true)
    }
  })
  it.each([
    ['nonde', '飲む', 'te'], ['shinda', '死ぬ', 'ta'], ['sinnda', '死ぬ', 'ta'], ['ＭＡＴＴＥ', '待つ', 'te'], ['kawanai', '買う', 'nai'], ['konai', '来る', 'nai'],
    ['korareru', '来る', 'potentiel'], ['benkyou shite', '勉強する', 'te'], ['hanasaseru', '話す', 'causatif'], ['tsukatta', '使う', 'ta'], ['tukatta', '使う', 'ta'],
  ] as const)('accepte %s pour %s', (saisie, jp, forme) => expect(juste(saisie, jp, forme)).toBe(true))
  it('refuse toute autre forme et tout autre verbe', () => {
    for (const a of toutes) for (const b of toutes) {
      const meme = a.solution.jp === b.solution.jp
      expect(estJuste(b.solution.jp, a.solution), `${b.solution.jp} pour ${a.solution.jp}`).toBe(meme)
    }
  })
  it.each([
    ['勝って 飼って 買て かいて', '買う', 'te'], ['着て きて 切りて', '切る', 'te'], ['切って きって 来て', '着る', 'te'], ['変えて かえて 返って', '帰る', 'te'],
    ['行いて いいて 言って', '行く', 'te'], ['きない くない 着ない', '来る', 'nai'], ['きられる くられる 来れる これる', '来る', 'potentiel'],
    ['買あない かあない', '買う', 'nai'], ['食べれる たべれる 食べる', '食べる', 'potentiel'], ['しられる すられる しれる', 'する', 'potentiel'],
    ['書かす 書かせられる 書かせます', '書く', 'causatif'], ['急いて いそいて', '急ぐ', 'te'], ['飲みて 飲んて nomite', '飲む', 'te'], ['飲みました 飲んで', '飲む', 'ta'],
  ] as const)('refuse %s', (saisies, jp, forme) => { for (const s of saisies.split(' ')) expect(juste(s, jp, forme), s).toBe(false) })
  it('refuse une réponse vide ou illisible', () => { for (const s of ['', ' ', '。', 'xq', '？']) expect(juste(s, '飲む', 'te')).toBe(false) })
})
