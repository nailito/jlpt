import { describe, expect, it } from 'vitest'
import { lignes } from '../src/logique/kana'
import { enHiragana, lisible, pendantLaFrappe, productionJuste } from '../src/logique/production'

describe('la saisie en lettres latines', () => {
  it('écrit chaque son des tableaux de kana', () => {
    // じ et ぢ se disent « ji », ず et づ « zu » : la saisie donne le premier, les autres se tapent di et du.
    for (const partie of ['base', 'accents', 'composes'] as const) {
      for (const k of lignes('hiragana', partie).flat()) {
        if (k && !'ぢづを'.includes(k.kana)) expect(enHiragana(k.son), k.son).toBe(k.kana)
      }
    }
  })
  it('accepte les autres façons de taper', () => {
    for (const [tape, kana] of [['si', 'し'], ['ti', 'ち'], ['tu', 'つ'], ['hu', 'ふ'], ['zi', 'じ'], ['di', 'ぢ'], ['du', 'づ'], ['wo', 'を'],
      ['sya', 'しゃ'], ['tyu', 'ちゅ'], ['jyo', 'じょ'], ['xtsu', 'っ'], ['ltu', 'っ'], ['xya', 'ゃ']]) expect(enHiragana(tape), tape).toBe(kana)
  })
  it('gère les consonnes doubles et le ん', () => {
    for (const [tape, kana] of [['kitte', 'きって'], ['matcha', 'まっちゃ'], ['issho', 'いっしょ'], ['hon', 'ほん'], ['honn', 'ほん'], ['nn', 'ん'],
      ['konnichiha', 'こんにちは'], ['sonnna', 'そんな'], ['onna', 'おんな'], ['kon\'ya', 'こんや'], ['konya', 'こにゃ'], ['shinbun', 'しんぶん'], ['NARA', 'なら']]) {
      expect(enHiragana(tape), tape).toBe(kana)
    }
  })
  it('laisse voir ce qui n’est pas fini', () => {
    expect(enHiragana('nar')).toBe('なr')
    expect(lisible('nar')).toBe(false)
  })
})

describe('la conversion pendant la frappe', () => {
  /** Lettre par lettre, comme au clavier. */
  const taper = (t: string) => [...t].reduce((s, c) => pendantLaFrappe(s + c).texte, '')
  it('montre les kana dès qu’un son est complet', () => {
    expect(['k', 'ki', 'kit', 'kitt', 'kitte'].map((t) => taper(t))).toEqual(['k', 'き', 'きt', 'きっt', 'きって'])
    expect(['ky', 'kyo', 'kyou'].map(taper)).toEqual(['ky', 'きょ', 'きょう'])
  })
  it('donne à la fin le même kana que la conversion d’un coup', () => {
    for (const t of ['onna', 'sonnna', 'hon', 'honn', 'honnda', 'sannin', 'konnyaku', 'konya', 'nyuusu', 'kon\'ya', 'kin\'en', 'minna', 'shinbun', 'matcha', 'issho', 'gakkou', 'tsuduku', 'jettoki', 'keshigomu', 'fi-ru', 'NARA']) {
      expect(enHiragana(taper(t)), t).toBe(enHiragana(t))
    }
  })
  it('n’écrit ん qu’une fois et laisse le n final en attente', () => {
    expect([taper('hon'), taper('honn'), taper('honnn')]).toEqual(['ほn', 'ほんn', 'ほんn'])
    expect(productionJuste(taper('honn'), ['ほん'])).toBe(true)
  })
  it('garde le curseur à sa place au milieu du mot', () => {
    expect(pendantLaFrappe('きkaて', 3)).toEqual({ texte: 'きかて', curseur: 2 })
  })
  it('ne touche pas aux kana du clavier japonais', () => {
    for (const t of ['きって', 'けしゴム', 'コーヒー']) expect(pendantLaFrappe(t).texte).toBe(t)
  })
})

describe('la réponse écrite', () => {
  it('ignore les espaces, la ponctuation finale, la largeur et les katakana', () => {
    for (const saisie of ['なら', ' な　ら ', 'ナラ', 'ﾅﾗ', 'nara', 'ｎａｒａ', 'nara.', 'なら。', 'na ra']) expect(productionJuste(saisie, ['なら']), saisie).toBe(true)
  })
  it('accepte chacune des réponses prévues, et elles seules', () => {
    expect(productionJuste('hon wo', ['ほんを'])).toBe(true)
    expect(productionJuste('hon o', ['ほんお'])).toBe(true)
    expect(productionJuste('dakara', ['ので', 'だから'])).toBe(true)
    for (const faux of ['', ' ', 'のに', 'ならば', 'な']) expect(productionJuste(faux, ['なら']), faux).toBe(false)
  })
  it('garde le ー et les réponses en katakana', () => {
    expect(productionJuste('ko-hi-', ['コーヒー'])).toBe(true)
  })
  it('ne juge pas des lettres restées latines ni des kanji imprévus', () => {
    expect(lisible('nara')).toBe(true)
    expect(lisible('ナラ')).toBe(true)
    for (const s of ['', '  ', '。', 'nar', '事', 'こと1']) expect(lisible(s), s).toBe(false)
  })
})
