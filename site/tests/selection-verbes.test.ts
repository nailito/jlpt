import { describe, expect, it } from 'vitest'
import { choisirVerbe } from '../src/logique/conjugaison/selection'
import type { Forme, Tentative, Verbe } from '../src/logique/conjugaison/types'

/** Des familles propres à ces tests : elles ne dépendent pas du moteur. */
const FAMILLES: Record<string, [string, string, Verbe['groupe']][]> = {
  utsuru: [['買う', 'かう', 'godan'], ['待つ', 'まつ', 'godan'], ['帰る', 'かえる', 'godan'], ['誘う', 'さそう', 'godan'], ['配る', 'くばる', 'godan']],
  mubunu: [['飲む', 'のむ', 'godan'], ['遊ぶ', 'あそぶ', 'godan'], ['死ぬ', 'しぬ', 'godan'], ['畳む', 'たたむ', 'godan']],
  ku: [['書く', 'かく', 'godan'], ['聞く', 'きく', 'godan'], ['巻く', 'まく', 'godan']],
  gu: [['泳ぐ', 'およぐ', 'godan'], ['急ぐ', 'いそぐ', 'godan'], ['防ぐ', 'ふせぐ', 'godan']],
  su: [['話す', 'はなす', 'godan'], ['貸す', 'かす', 'godan'], ['移す', 'うつす', 'godan']],
  ichidan: [['食べる', 'たべる', 'ichidan'], ['見る', 'みる', 'ichidan'], ['着る', 'きる', 'ichidan'], ['避ける', 'さける', 'ichidan']],
  iku: [['行く', 'いく', 'godan']],
  suru: [['する', 'する', 'irregulier']],
  kuru: [['来る', 'くる', 'irregulier']],
}
const verbes: Verbe[] = Object.values(FAMILLES).flat().map(([jp, kana, groupe]) => ({ jp, kana, sens: jp, groupe }))
const nomDe = new Map(Object.entries(FAMILLES).flatMap(([f, l]) => l.map(([jp]) => [jp, f] as const)))
const famille = (v: Verbe) => nomDe.get(v.jp)!
const de = (...noms: string[]) => verbes.filter((v) => noms.includes(famille(v)))
const rep = (verbe: string, juste = true, forme: Forme = 'te'): Tentative => ({ forme, verbe, famille: nomDe.get(verbe)!, juste, contexte: false })
/** Un hasard toujours pareil. */
const graine = (x: number) => () => (x = (x * 16807) % 2147483647) / 2147483647
const GRAINES = Array.from({ length: 200 }, (_, i) => 1000 + i * 7919)
const tirages = (h: Tentative[], candidats = verbes, forme: Forme = 'te') => GRAINES.map((g) => choisirVerbe(forme, candidats, h, famille, graine(g)))
const part = (l: Verbe[], f: string) => l.filter((v) => famille(v) === f).length / l.length
function jouer(n: number, juste: (v: Verbe, i: number) => boolean, g = 42, depart: Tentative[] = [], candidats = verbes) {
  const h = [...depart], hasard = graine(g)
  for (let i = 0; i < n; i++) {
    const v = choisirVerbe('te', candidats, h.slice(-200), famille, hasard)
    h.push(rep(v.jp, juste(v, i)))
  }
  return h.slice(depart.length)
}

describe('reprise d’une famille ratée', () => {
  it('ne revient pas tout de suite', () => {
    for (const v of tirages([rep('話す'), rep('買う', false)])) expect(famille(v)).not.toBe('utsuru')
  })
  it('revient après une ou deux autres questions, avec un autre verbe', () => {
    const une = tirages([rep('買う', false), rep('話す')]), deux = tirages([rep('買う', false), rep('話す'), rep('書く')])
    expect(part(une, 'utsuru')).toBeGreaterThan(0.3)
    expect(part(une, 'utsuru')).toBeLessThan(0.7)
    expect(part(deux, 'utsuru')).toBe(1)
    for (const v of [...une, ...deux]) expect(v.jp).not.toBe('買う')
  })
  it('reprend le même verbe quand la famille n’en a qu’un', () => {
    expect(new Set(tirages([rep('来る', false), rep('話す'), rep('書く')]).map((v) => v.jp))).toEqual(new Set(['来る']))
  })
  it('commence par l’erreur la plus ancienne', () => {
    expect(part(tirages([rep('泳ぐ', false), rep('買う', false), rep('話す'), rep('書く')]), 'gu')).toBe(1)
  })
  it('ne compte que la forme demandée, mais toutes les questions posées entre-temps', () => {
    expect(part(tirages([rep('買う', false, 'nai'), rep('話す'), rep('書く')]), 'utsuru')).toBeLessThan(0.4)
    expect(part(tirages([rep('買う', false), rep('話す', true, 'nai'), rep('書く', true, 'ta')]), 'utsuru')).toBe(1)
  })
  it('passe aux autres familles quand celle-ci n’a aucun candidat', () => {
    for (const v of tirages([rep('買う', false), rep('話す'), rep('書く')], de('ku', 'su', 'gu'))) expect(famille(v)).not.toBe('utsuru')
  })
})

describe('retour à la normale', () => {
  const toutes = ['飲む', '書く', '泳ぐ', '話す', '食べる', '行く', 'する', '来る'].map((v) => rep(v))
  const apres = (...suite: boolean[]) => part(tirages([...suite.map((j, i) => rep(['買う', '待つ', '帰る', '誘う'][i], j)), ...toutes]), 'utsuru')
  it('garde une avance après une réussite, puis la perd après deux', () => {
    const normale = apres(true, true, true)
    expect(apres(false, true)).toBeGreaterThan(normale)
    expect(apres(false, true, true)).toBe(normale)
    expect(normale).toBeGreaterThan(0)
  })
  it('redevient prioritaire après une nouvelle erreur', () => expect(apres(true, true, true, false)).toBe(1))
})

describe('variété', () => {
  it('ne pose jamais deux fois de suite le même verbe ni la même famille', () => {
    for (const juste of [() => true, () => false, (_: Verbe, i: number) => i % 3 > 0]) for (const g of [1, 42, 977]) {
      const h = jouer(200, juste, g)
      for (let i = 1; i < h.length; i++) {
        expect(h[i].verbe).not.toBe(h[i - 1].verbe)
        expect(h[i].famille).not.toBe(h[i - 1].famille)
      }
    }
  })
  it('évite aussi le verbe qu’on vient de voir sous une autre forme', () => {
    for (const v of tirages([rep('買う', true, 'nai')])) expect(v.jp).not.toBe('買う')
  })
  it('parcourt toutes les familles, pièges et irréguliers compris, même quand tout est faux', () => {
    for (const g of [1, 42, 977]) {
      expect(new Set(jouer(40, () => true, g).map((t) => t.famille)).size).toBe(9)
      expect(new Set(jouer(60, () => false, g).map((t) => t.famille)).size).toBe(9)
    }
  })
  it.each([2, 4, 5, 6])('avec %i familles, les découvre toutes même quand tout est faux', (n) => {
    const candidats = de(...Object.keys(FAMILLES).slice(0, n))
    for (const g of [1, 42, 977]) expect(new Set(jouer(40, () => false, g, [], candidats).map((t) => t.famille)).size).toBe(n)
  })
  it('laisse une place aux autres après deux reprises de suite', () => {
    const h = [rep('買う', false), rep('飲む', false), rep('書く', false), rep('待つ', false), rep('遊ぶ', false)]
    for (const v of tirages(h)) expect(['utsuru', 'mubunu', 'ku']).not.toContain(famille(v))
  })
  it('finit par poser chaque verbe, courant ou non', () => {
    expect(new Set(jouer(400, () => true).map((t) => t.verbe)).size).toBe(verbes.length)
  })
  it('préfère une famille jamais vue', () => {
    const vues = ['買う', '飲む', '書く', '泳ぐ', '話す', '食べる', '行く', 'する'].map((v) => rep(v))
    expect(part(tirages(vues), 'kuru')).toBeGreaterThan(2 / 9)
  })
  it('insiste sur une famille difficile sans la laisser tout prendre', () => {
    for (const g of [1, 42, 977]) {
      const h = jouer(200, (v) => famille(v) !== 'gu', g), gu = h.filter((t) => t.famille === 'gu').length / h.length
      expect(gu).toBeGreaterThan(1.5 / 9)
      expect(gu).toBeLessThan(0.45)
    }
  })
})

describe('choix du verbe', () => {
  it('découvre une famille surtout par ses verbes courants', () => {
    const l = tirages([], de('utsuru'))
    expect(l.filter((v) => ['買う', '待つ', '帰る'].includes(v.jp)).length).toBeGreaterThan(l.length * 0.8)
  })
  it('donne plus de place à un faux ichidan qu’à un verbe aussi courant', () => {
    const l = tirages([], de('utsuru')).map((v) => v.jp)
    expect(l.filter((v) => v === '帰る').length).toBeGreaterThan(l.filter((v) => v === '買う').length)
  })
})

describe('cas limites', () => {
  it('se contente d’un seul verbe ou d’une seule famille', () => {
    const [seul] = de('kuru')
    expect(choisirVerbe('te', [seul], [rep('来る', false)], famille, graine(1))).toBe(seul)
    for (const v of tirages([rep('書く', false)], de('ku'))) expect(v.jp).not.toBe('書く')
  })
  it('accepte les deux bouts du hasard', () => {
    for (const h of [() => 0, () => 0.999999, () => 1]) expect(verbes).toContain(choisirVerbe('te', verbes, [], famille, h))
  })
  it('donne toujours le même verbe pour le même hasard, sans rien modifier', () => {
    const h = Object.freeze(jouer(30, (_, i) => i % 2 > 0).map((t) => Object.freeze(t))) as Tentative[], c = Object.freeze([...verbes]) as Verbe[]
    expect(choisirVerbe('te', c, h, famille, graine(5))).toBe(choisirVerbe('te', c, h, famille, graine(5)))
  })
  it('refuse une liste vide', () => expect(() => choisirVerbe('te', [], [], famille)).toThrow())
})
