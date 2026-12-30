import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { composerSerie, ecritureDe, enKatakana, estKana, exemple, lettres, lignes, noterKana, sansSon, sonDe, TAILLE, type Ecriture, type Source } from '../src/logique/kana'
import { sensNus, sensCourt } from '../src/logique/proches'
import { juger, pointsDe } from '../src/logique/trace'
import type { Mot } from '../src/logique/types'

const lire = <T>(nom: string): T => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
const mots = lire<Mot[]>('mots'), traits = lire<Record<string, string[]>>('kana'), sons = lire<Record<string, string>>('sons-kana')
const ECRITURES: Ecriture[] = ['katakana', 'hiragana']
const SOURCES: Source[] = ['tous', 'ressemblants', 'accents', 'composes', 'erreurs']
const des = (graine: number) => () => ((graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648)
const tous = (e: Ecriture) => (['base', 'accents', 'composes'] as const).flatMap((p) => lignes(e, p).flat().filter((k) => k !== null))

const series = ECRITURES.flatMap((e) => SOURCES.flatMap((s) => Array.from({ length: 40 }, (_, i) =>
  ({ e, s, serie: composerSerie(s, e, ['シ', 'さ', 'ツ', 'ヂ', 'きゃ', 'ぬ', 'を'], { mots, son: true, hasard: des(i * 97 + 5) }) }))))

describe('tableaux', () => {
  it('ont 104 kana par écriture, avec un tracé pour chaque kana simple', () => {
    for (const e of ECRITURES) {
      const l = tous(e)
      expect(l).toHaveLength(46 + 25 + 33)
      expect(new Set(l.map((k) => k.kana)).size).toBe(104)
      for (const { kana, son } of l) {
        expect(son, kana).toMatch(/^[a-z]+$/)
        expect(ecritureDe(kana)).toBe(e)
        expect(!!traits[kana], kana).toBe(kana.length === 1)
      }
    }
  })
  it('ont tous un son enregistré, et aucun en trop', () => {
    expect(new Set(ECRITURES.flatMap((e) => tous(e).map((k) => k.son)))).toEqual(new Set(Object.keys(sons)))
    // Début d'un MP3 : 11 bits à 1.
    for (const [s, b] of Object.entries(sons)) { const o = Buffer.from(b, 'base64'); expect(o[0] === 0xff && o[1] >= 0xe0, s).toBe(true) }
  })
  it('donnent le bon son', () => {
    for (const [k, s] of Object.entries({ シ: 'shi', ツ: 'tsu', ソ: 'so', ン: 'n', ヲ: 'o', ヨ: 'yo', ふ: 'fu', ぢ: 'ji', ジョ: 'jo', ぴゅ: 'pyu' })) expect(sonDe(k)).toBe(s)
    expect(enKatakana('きゃ…ん')).toBe('キャ…ン')
    expect(estKana('toString')).toBe(false)
  })
})

describe('séries', () => {
  it('posent dix questions dans la bonne écriture', () => {
    for (const { e, s, serie } of series) {
      expect(serie, `${e} ${s}`).toHaveLength(TAILLE)
      for (const q of serie) expect(ecritureDe(q.kana)).toBe(e)
      if (s !== 'erreurs') expect(new Set(serie.map((q) => q.kana)).size).toBe(TAILLE)
    }
  })
  it('remplacent l’oreille par la lecture pendant une pause de l’écoute', () => {
    for (const { serie } of series) for (const q of serie) {
      const r = sansSon(q)
      if (q.type !== 'entendre') { expect(r).toBe(q); continue }
      expect(r).toMatchObject({ type: 'lire', kana: q.kana, bon: sonDe(q.kana) })
      expect(new Set(r.choix.map((c) => c.texte)).size).toBe(4)
      expect(r.choix.filter((c) => c.texte === r.bon)).toHaveLength(1)
    }
  })
  it('n’ont jamais deux bonnes réponses', () => {
    for (const { serie } of series) for (const q of serie) {
      if (q.type === 'ecrire') { expect(traits[q.kana]).toBeTruthy(); expect('をヲぢヂづヅ').not.toContain(q.kana); continue }
      expect(new Set(q.choix.map((c) => c.texte)).size).toBe(4)
      expect(q.choix.filter((c) => c.texte === q.bon)).toHaveLength(1)
      if (q.type === 'mot') {
        expect(q.mot).toContain(q.kana)
        expect(new Set(q.choix.map((c) => c.lu)).size).toBe(4)
        expect(q.choix.find((c) => c.texte === q.bon)!.lu).toBe(lettres(q.mot!))
        const l = q.choix.map((c) => mots.filter((m) => sensCourt(m) === c.texte).flatMap(sensNus))
        l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(a.filter((x) => b.includes(x)).length === a.length, `${q.mot} ${q.choix.map((c) => c.texte)}`).toBe(false)))
      } else expect(new Set(q.choix.map((c) => sonDe(c.kana!))).size).toBe(4)
    }
  })
  it('utilisent les quatre sortes de questions, sans écoute quand les sons manquent', () => {
    expect(new Set(series.filter((x) => x.s === 'tous').flatMap((x) => x.serie.map((q) => q.type))).size).toBe(4)
    for (const e of ECRITURES) expect(composerSerie('tous', e, [], { mots, son: false }).some((q) => q.type === 'entendre')).toBe(false)
  })
  it('des erreurs : toutes demandées, deux fois au plus, puis des kana qui leur ressemblent', () => {
    for (const erreurs of [['シ'], ['シ', 'ツ', 'ヌ'], tous('katakana').slice(0, 14).map((k) => k.kana)]) for (let i = 0; i < 30; i++) {
      const serie = composerSerie('erreurs', 'katakana', ['さ', ...erreurs], { mots, son: true, hasard: des(i) }).map((q) => q.kana)
      for (const k of erreurs.slice(0, TAILLE)) expect(serie).toContain(k)
      for (const k of serie) expect(serie.filter((x) => x === k).length).toBeLessThan(3)
      expect(serie).not.toContain('さ')
    }
    expect(composerSerie('erreurs', 'katakana', ['シ'], { mots, son: true }).filter((q) => 'ツソン'.includes(q.kana)).length).toBeGreaterThan(1)
  })
})

describe('lecture des mots', () => {
  it('s’écrit en lettres latines', () => {
    for (const [mot, lu] of Object.entries({
      アルバイト: 'arubaito', ギター: 'gitā', パーティー: 'pātī', コップ: 'koppu', マッチ: 'matchi', フォーク: 'fōku', シャワー: 'shawā', ニュース: 'nyūsu',
      きって: 'kitte', こんや: "kon'ya", げんいん: "gen'in", おんな: 'onna', こんにちは: 'konnichiwa', はは: 'haha', つづく: 'tsuzuku',
    })) expect(lettres(mot), mot).toBe(lu)
  })
  it('ne laisse aucun kana dans les mots du site', () => {
    for (const m of mots) for (const t of [m.ecriture, m.lecture]) if (/^([ぁ-ゖ]+|[ァ-ヺー]+)$/.test(t)) expect(lettres(t), t).toMatch(/^[a-zāīūēō']+$/)
  })
})

describe('à revoir', () => {
  it('garde le dernier raté en tête, et retire ce qui est réussi dans une autre série', () => {
    expect(noterKana(['シ', 'ツ'], 'ツ', false, false)).toEqual(['ツ', 'シ'])
    expect(noterKana(['シ', 'ツ'], 'シ', true, false)).toEqual(['ツ'])
    expect(noterKana(['シ', 'ツ'], 'シ', true, true)).toEqual(['シ', 'ツ'])
  })
})

describe('mots d’exemple', () => {
  it('contiennent le kana, seul', () => {
    for (const e of ECRITURES) for (const { kana } of tous(e)) expect(exemple(kana, mots)?.mot ?? kana).toContain(kana)
    expect(exemple('シ', mots)!.mot).not.toContain('シャ')
  })
})

describe('écrire de mémoire', () => {
  const trace = (k: string) => traits[k].map(pointsDe)
  it('accepte chaque kana bien écrit', () => {
    for (const k of Object.keys(traits)) trace(k).forEach((t, i, l) => expect(juger(t, l, i, 'memoire'), `${k} trait ${i + 1}`).toBe('juste'))
  })
  it('refuse le kana confondu', () => {
    const passe = (voulu: string, dessine: string) => trace(voulu).every((_, i, l) => trace(dessine)[i] && juger(trace(dessine)[i], l, i, 'memoire') === 'juste')
    for (const [a, b] of ['シツ', 'ツシ', 'ソン', 'ンソ', 'クワ', 'ワク', 'ヌメ', 'ウワ', 'さき', 'ぬめ', 'るろ', 'はほ']) expect(passe(a, b), `${b} pour ${a}`).toBe(false)
  })
})
