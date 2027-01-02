import { describe, expect, it } from 'vitest'
import { situations } from '../src/logique/conjugaison/situations'
import { formes, type Forme } from '../src/logique/conjugaison/types'

const VERBES = '買う 待つ 帰る 切る 着る 飲む 読む 遊ぶ 死ぬ 書く 聞く 泳ぐ 急ぐ 話す 貸す 食べる 見る 起きる 寝る 教える する 来る 行く 使う 作る 持つ 呼ぶ 取る 洗う 開ける'.split(' ')
const de = (forme: Forme) => situations.filter((s) => s.forme === forme)
const MARQUE = /｛([^｛｝|]+)\|([^｛｝|]+)｝/g

/** Ce qui peut suivre chaque forme entière. Un suffixe déjà dans le verbe n'y figure pas. */
const SUITES: Record<Forme, RegExp> = {
  te: /^(ください|います|もいいです)/,
  ta: /^(。|こと|ケーキ|｛映画|とき|ほうがいい|あとで)/,
  nai: /^(。|でください|で｛|ほうがいい|ので)/,
  potentiel: /^(。|ように|｛人|と｛思|そうです)/,
  passif: /^(。|｛|こと|まで|と、)/,
  causatif: /^(。|のは|ために|｛時間|ことに|つもり)/,
}

describe('les situations des verbes', () => {
  it('couvre chaque forme et chaque verbe commun, sans en ajouter', () => {
    expect(situations.length).toBeGreaterThanOrEqual(35)
    for (const forme of formes) expect(de(forme).length, forme).toBeGreaterThanOrEqual(forme === 'te' ? 12 : 5)
    expect([...new Set(situations.map((s) => s.verbe))].sort()).toEqual([...VERBES].sort())
    expect(situations.every((s) => formes.includes(s.forme))).toBe(true)
  })

  it('emploie ください, いる et もいい après la forme en て', () => {
    for (const suite of ['ください', 'います', 'もいいです']) expect(de('te').filter((s) => s.apres.startsWith(suite)).length, suite).toBeGreaterThanOrEqual(4)
  })

  it('ne répète ni un verbe dans une forme, ni une phrase, ni une traduction', () => {
    for (const cle of [(s: typeof situations[number]) => s.forme + s.verbe, (s: typeof situations[number]) => s.avant + s.apres, (s: typeof situations[number]) => s.fr]) {
      expect(new Set(situations.map(cle)).size).toBe(situations.length)
    }
  })

  it.each(situations.map((s) => [`${s.forme} ${s.verbe}`, s] as const))('%s : une phrase complète autour du verbe', (_, s) => {
    expect(s.avant).not.toBe('')
    expect(s.apres).toMatch(/。$/)
    expect(s.apres).toMatch(SUITES[s.forme])
    for (const jp of [s.avant, s.apres]) {
      expect(jp).toBe(jp.trim())
      expect(jp).not.toMatch(/[（）_＿…〜～]/)
      for (const [, , lecture] of jp.matchAll(MARQUE)) expect(lecture).toMatch(/^[ぁ-ゖー]+$/)
      // Chaque kanji a sa lecture, et chaque accolade est fermée.
      expect(jp.replace(MARQUE, '')).not.toMatch(/[㐀-鿿々｛｝|]/)
    }
    expect(s.fr).toMatch(/^[A-ZÀÇÉÊ].*(\.| \?)$/)
    expect(s.fr).not.toMatch(/[\u2014–']/)
    expect(s.fr.endsWith('?')).toBe(s.apres.endsWith('か。'))
  })
})
