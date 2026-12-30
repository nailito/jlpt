import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Lecon } from '../src/logique/lecons'
import { kanjiSynonymes, motsSynonymes, parenteKanji, sensCourt, seConfondent } from '../src/logique/proches'
import { choixKanji, ecart, questionsMot } from '../src/logique/tri'
import { avecLecture } from '../src/logique/niveaux'
import type { Mot } from '../src/logique/types'

const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
/** Les paires de choix qui veulent dire la même chose. */
const confondus = (sens: string[]) => sens.flatMap((a, i) => sens.slice(i + 1).filter((b) => seConfondent({ sens: [a] }, { sens: [b] })).map((b) => [a, b]))

describe('question de tri', () => {
  const kanji = mots.filter((m) => /[㐀-鿿々]/.test(m.ecriture) && m.lireDes !== 0), kana = mots.filter((m) => !/[㐀-鿿々]/.test(m.ecriture))
  it('demande quatre lectures puis quatre sens, tous différents, pour un mot en kanji', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const { lectures, sens } = questionsMot(mot, mots, 3), ou = JSON.stringify([mot.id, lectures, sens])
      expect([lectures!.length, new Set(lectures).size, sens.length], ou).toEqual([4, 4, 4])
      expect([lectures![0], sens[0]], ou).toEqual([mot.lecture, sensCourt(mot)])
      // Un mauvais choix n'est jamais une autre lecture ni un autre sens de la même écriture.
      const jumeaux = mots.filter((m) => m.ecriture === mot.ecriture)
      expect(jumeaux.some((m) => lectures!.slice(1).includes(m.lecture)), ou).toBe(false)
      expect(sens.slice(1).some((x) => jumeaux.some((m) => seConfondent(m, { sens: [x] }))), ou).toBe(false)
      expect(confondus(sens), ou).toEqual([])
    }
  })
  it('ne laisse pas deviner la lecture en prenant la plus proche ou la plus éloignée des autres', { timeout: 60_000 }, () => {
    let proche = 0, loin = 0
    for (const mot of kanji) {
      const l = questionsMot(mot, mots, 3).lectures!
      const d = l.map((x) => l.reduce((s, y) => s + ecart(x, y), 0)), min = Math.min(...d), max = Math.max(...d)
      if (d[0] === min) proche += 1 / d.filter((x) => x === min).length
      if (d[0] === max) loin += 1 / d.filter((x) => x === max).length
    }
    // Au hasard, on a juste une fois sur quatre.
    expect(proche / kanji.length).toBeLessThan(0.35)
    expect(loin / kanji.length).toBeLessThan(0.35)
  })
  it('ne demande que le sens d’un mot en kana', { timeout: 60_000 }, () => {
    for (const mot of kana) {
      const { lectures, sens } = questionsMot(mot, mots, 3), ou = JSON.stringify([mot.id, sens])
      expect([lectures, sens.length], ou).toEqual([undefined, 4])
      expect(confondus(sens), ou).toEqual([])
    }
  })
  it('laisse les kana visibles dans la mauvaise lecture : ils ne la trahissent pas', { timeout: 60_000 }, () => {
    for (const mot of kanji) {
      const motif = new RegExp(`^${mot.ecriture.replace(/[㐀-鿿々]+/g, '.+')}$`)
      if (!motif.test(mot.lecture)) continue
      for (const l of questionsMot(mot, mots, 3).lectures!) expect(motif.test(l), `${mot.id} ${l}`).toBe(true)
    }
  })
})

describe('des mauvais sens du même genre', () => {
  const sensDe = (ecriture: string) => questionsMot(mots.find((m) => m.ecriture === ecriture)!, mots, 3).sens
  it('propose des nombres pour un nombre, des verbes pour un verbe', () => {
    const nombres = new Set(mots.filter((m) => /^[一二三四五六七八九十百千万]+つ?$/.test(m.ecriture)).map(sensCourt))
    for (let i = 0; i < 20; i++) {
      for (const e of ['四つ', '四', '二つ']) expect(sensDe(e).filter((s) => !nombres.has(s)), e).toEqual([])
      expect(sensDe('かぶる').filter((s) => !/(er|ir|re)\b|^(s'|se |être |avoir )/.test(s))).toEqual([])
    }
  })
})

describe('mots que l’on écrit en hiragana', () => {
  const mot = (id: string) => mots.find((m) => m.id === id)!
  it('montre たくさん et non 沢山, sans changer l’identifiant qui porte la progression', () => {
    expect(mot('沢山|たくさん')).toMatchObject({ ecriture: 'たくさん', lecture: 'たくさん', enKanji: '沢山' })
    expect(mot('山|やま').ecriture).toBe('山')
  })
  it('ne demande jamais leur lecture', () => {
    for (const m of mots.filter((x) => x.ecriture === x.lecture)) expect(questionsMot(m, mots, 3).lectures, m.id).toBeUndefined()
    expect(questionsMot(mot('御飯|ごはん'), mots, 3).lectures![0]).toBe('ごはん')
  })
  it('ne montre pas deux cartes pour le même mot et le même sens', () => {
    const vus = mots.flatMap((m) => m.sens.map((s) => `${m.ecriture}|${m.lecture}|${s}`))
    expect(vus.length).toBe(new Set(vus).size)
  })
})

describe('mots N5 comme à l’examen N5', () => {
  const mot = (id: string) => mots.find((m) => m.id === id)!
  const niveau = new Map((JSON.parse(readFileSync('public/contenu/lecons.json', 'utf8')) as Lecon[]).flatMap((l) => l.kanji.map((k) => [k.kanji, l.niveau])))
  const n5 = mots.filter((m) => m.niveau === 5)
  it('donne la lecture de 冷蔵庫 et ne demande que le sens', () => {
    expect(questionsMot(mot('冷蔵庫|れいぞうこ'), mots, 5).lectures).toBeUndefined()
    expect(questionsMot(mot('冷蔵庫|れいぞうこ'), mots, 5).sens).toHaveLength(4)
  })
  it('demande la lecture de 会う et 新聞 dès le N5, celle de 朝 à partir du N4', () => {
    for (const id of ['会う|あう', '新聞|しんぶん']) expect(questionsMot(mot(id), mots, 5).lectures, id).toHaveLength(4)
    expect(questionsMot(mot('朝|あさ'), mots, 5).lectures).toBeUndefined()
    expect(questionsMot(mot('朝|あさ'), mots, 4).lectures).toHaveLength(4)
  })
  it('met la lecture au-dessus des kanji seulement', () => {
    const lu = (ecriture: string, lecture: string) => avecLecture({ ecriture, lecture })
    expect(lu('浴びる', 'あびる')).toBe('｛浴|あ｝びる')
    expect(lu('食べ物', 'たべもの')).toBe('｛食|た｝べ｛物|もの｝')
    expect(lu('冷蔵庫', 'れいぞうこ')).toBe('｛冷蔵庫|れいぞうこ｝')
    for (const m of n5) expect(avecLecture(m).replace(/｛.+?\|(.+?)｝/g, '$1'), m.id).toBe(/[㐀-鿿々]/.test(m.ecriture) ? m.lecture : m.ecriture)
  })
  it('ne demande au N5 que la lecture de kanji N5', () => {
    for (const m of n5) if (questionsMot(m, mots, 5).lectures) for (const k of m.ecriture.match(/[㐀-鿿]/g) ?? []) expect(niveau.get(k), m.id).toBe(5)
  })
  it('met la lecture au-dessus de tous les kanji des phrases', () => {
    for (const m of n5) if (/[㐀-鿿々]/.test(m.phrase?.jp ?? '')) {
      expect(m.phrase!.lu!.replace(/｛(.+?)\|.+?｝/g, '$1'), m.id).toBe(m.phrase!.jp)
      expect(m.phrase!.lu!.replace(/｛.+?｝/g, ''), m.id).not.toMatch(/[㐀-鿿々]/)
    }
  })
})

describe('à l’oreille et en leçon', () => {
  it('ne demande que le sens à l’oreille : la lecture est entendue', () => {
    const q = questionsMot(mots.find((m) => m.ecriture === '水')!, mots, 3, { oreille: true })
    expect([q.lectures, q.sens.length]).toEqual([undefined, 4])
  })
  it('propose quatre sens différents pour chaque kanji des leçons', () => {
    const lecons: Lecon[] = JSON.parse(readFileSync('public/contenu/lecons.json', 'utf8'))
    for (const fiche of lecons.flatMap((l) => l.kanji)) {
      const c = choixKanji(fiche, lecons)
      expect(c, fiche.kanji).toHaveLength(4)
      expect(c[0]).toBe(fiche.sens)
      expect(confondus(c)).toEqual([])
    }
  })
})

describe('des mauvais choix du même thème', () => {
  const lecons: Lecon[] = JSON.parse(readFileSync('public/contenu/lecons.json', 'utf8'))
  const fiches = lecons.flatMap((l) => l.kanji)
  const choix = (kanji: string) => choixKanji(fiches.find((k) => k.kanji === kanji)!, lecons)
  const mot = (id: string) => mots.find((m) => m.id === id)!
  it('oppose « grand frère » aux autres frères et sœurs, pas à « midi »', () => {
    const fratrie = ['grand frère', 'grande sœur', 'petit frère', 'petite sœur']
    for (let i = 0; i < 20; i++) for (const k of '兄姉弟妹') expect(choix(k).sort()).toEqual(fratrie)
  })
  it('trouve trois kanji de la même famille pour chaque kanji des leçons', () => {
    for (const fiche of fiches) for (const sens of choixKanji(fiche, lecons).slice(1)) {
      const possibles = fiches.filter((k) => k.sens === sens && !kanjiSynonymes(k.kanji, fiche.kanji))
      expect(possibles.some((k) => parenteKanji(k.kanji, fiche.kanji) > 0), `${fiche.kanji} ${fiche.sens} : ${sens}`).toBe(true)
    }
  })
  it('distingue « le mois prochain » du mois dernier, mais pas « grande sœur » de « sœur aînée »', () => {
    const s = (a: string, b: string) => seConfondent({ sens: [a] }, { sens: [b] })
    expect([s('grand frère', 'petit frère'), s('le mois prochain', 'le mois dernier'), s('mille', 'dix mille')]).toEqual([false, false, false])
    expect([s('grande sœur', 'sœur aînée'), s('quatre', 'quatre (4)'), s('lune, mois', 'le mois dernier')]).toEqual([true, true, true])
  })
  it('ne met jamais face à face deux mots de même sens : 服 et 着物, 寒い et 冷たい', () => {
    expect([['服|ふく', '着物|きもの'], ['寒い|さむい', '冷たい|つめたい'], ['兄|あに', '弟|おとうと']].map(([a, b]) => motsSynonymes(mot(a), mot(b)))).toEqual([true, true, false])
  })
  it('propose aussi la famille pour les mots', () => {
    for (let i = 0; i < 20; i++) expect(questionsMot(mot('姉|あね'), mots, 3).sens.slice(1).every((x) => /frère|sœur|père|mère/.test(x))).toBe(true)
  })
})
