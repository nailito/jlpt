import { describe, expect, it } from 'vitest'
import { apresReponse, cartesDues, choisirBloc, composerBloc, tailleBloc, type Contexte, type Element } from '../src/logique/blocs'
import { cleEcoute, cleLire, type Carte, type Etat } from '../src/logique/cartes'
import { entree, JOUR, mots, point, question, T0 } from './outils'

const carte = (cle: string, etat: Etat, due: number | null, intervalle = 5): Carte =>
  ({ cle, etat, due, intervalle, rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0 })
const ctx = (c: Partial<Contexte> & { liste?: Carte[] }): Contexte =>
  ({ maintenant: new Date(T0), mots: mots(100), grammaire: [], questions: [], journal: [], son: true, audio: true, niveauVise: 4, ...c, cartes: new Map((c.liste ?? []).map((x) => [x.cle, x])) })
const dues = (n: number, de = 0) => mots(100).slice(de, de + n).map((m) => carte(cleLire(m.id), 'en_revision', T0 - 1000))
const neufs = (n: number, de = 50) => mots(100).slice(de, de + n).map((m) => carte(cleLire(m.id), 'a_apprendre', null))
const fait = (typeBloc: 'revisions' | 'nouveaux' | 'tri', t: number) => entree('mot:z|z', 'su', t, { typeBloc })

describe('choix du bloc', () => {
  it('commence par le tri au premier lancement', () => expect(choisirBloc(ctx({}))).toBe('tri'))
  it('passe aux révisions dès 10 cartes dues, même si le bloc précédent en était un', () => {
    expect(choisirBloc(ctx({ liste: [...dues(10), ...neufs(5)], journal: [fait('revisions', T0 - 1000)] }))).toBe('revisions')
  })
  it('évite de répéter le même type', () => {
    expect(choisirBloc(ctx({ liste: [...dues(3), ...neufs(5)], journal: [fait('revisions', T0 - 2000), fait('nouveaux', T0 - 1000)] }))).not.toBe('nouveaux')
  })
  it('prend le type le moins fait sur 7 jours, sans compter plus ancien', () => {
    const journal = [fait('nouveaux', T0 - 8 * JOUR), fait('nouveaux', T0 - 8 * JOUR), fait('tri', T0 - 3 * JOUR), fait('revisions', T0 - 1000)]
    expect(choisirBloc(ctx({ liste: [...dues(3), ...neufs(5)], journal }))).toBe('nouveaux')
  })
  it('répète le type s’il est le seul possible', () => expect(choisirBloc(ctx({ journal: [fait('tri', T0)] }))).toBe('tri'))
  it('arrête le tri quand 40 mots attendent', () => expect(choisirBloc(ctx({ liste: neufs(40), journal: [fait('nouveaux', T0)] }))).toBe('nouveaux'))
  it('ne propose rien quand tout est fait', () => {
    expect(choisirBloc(ctx({ mots: mots(1), liste: [carte(cleLire(mots(1)[0].id), 'verifie', null)] }))).toBeNull()
  })
})

describe('contenu du bloc', () => {
  it('met les nouveautés en pause au-delà de 60 cartes dues', () => {
    expect(composerBloc('nouveaux', ctx({ liste: [...dues(61), ...neufs(5, 80)] }))).toEqual([])
    expect(composerBloc('nouveaux', ctx({ liste: [...dues(60), ...neufs(5, 80)] }))).toHaveLength(12)
  })
  it('montre 4 mots puis les teste deux fois, jamais deux fois de suite', () => {
    for (let i = 0; i < 50; i++) {
      const b = composerBloc('nouveaux', ctx({ liste: neufs(9) }))
      expect(b.map((x) => x.genre)).toEqual([...Array(4).fill('voir'), ...Array(8).fill('question')])
      const q = b.slice(4).map((x) => x.cle)
      for (const c of new Set(q)) expect(q.filter((x) => x === c)).toHaveLength(2)
      for (let k = 1; k < q.length; k++) expect(q[k]).not.toBe(q[k - 1])
    }
  })
  it('ne trie plus les mots et les règles des niveaux déclarés acquis', () => {
    const c = { mots: [...mots(3, 5), ...mots(3, 4), ...mots(3, 3)], grammaire: [point('g5', 5), point('g4', 4), point('g3', 3)],
      questions: ['g5', 'g4', 'g3'].map((g) => question(`f-${g}`, { type: 'forme', lien: `gram:${g}` })) }
    const cles = (acquis?: 5 | 4) => composerBloc('tri', ctx({ ...c, acquis })).map((e) => e.cle)
    expect(cles()).toHaveLength(12)
    expect(cles(5).filter((k) => /m5-|g5/.test(k))).toEqual([])
    expect(cles(5)).toHaveLength(8)
    expect(cles(4).sort()).toEqual(['gram:g3', ...mots(3, 3).map((m) => cleLire(m.id))].sort())
  })
  it('garde les cartes déjà créées d’un niveau déclaré ensuite acquis', () => {
    expect(composerBloc('nouveaux', ctx({ liste: neufs(4), acquis: 5 }))).toHaveLength(12)
  })
  it('commence par les mots N5', () => {
    const tous = [...mots(5, 4), ...mots(5, 5)]
    expect(composerBloc('tri', ctx({ mots: tous })).slice(0, 5).every((e) => e.cle.startsWith('mot:m5'))).toBe(true)
  })
  it('change l’ordre des mots à chaque remise à zéro, pareil sur tous les appareils et toujours N5 d’abord', () => {
    const tous = [...mots(60, 4), ...mots(60, 5)]
    const cles = (graine?: string, liste: Carte[] = []) => composerBloc('tri', ctx({ mots: tous, graine, liste })).map((e) => e.cle)
    const [a, b] = ['2027-01-11T12:00:00.000Z', '2027-01-11T12:00:01.000Z']
    expect(cles(a)).toEqual(cles(a))
    expect(new Set([cles(), cles(a), cles(b)].map((l) => l.join())).size).toBe(3)
    expect(new Set([...cles(a), ...cles(b)]).size).toBeGreaterThan(cles(a).length)
    expect([...cles(a), ...cles(b)].every((c) => c.startsWith('mot:m5'))).toBe(true)
    const lecon = (graine: string) => composerBloc('nouveaux', ctx({ graine, liste: neufs(40) })).slice(0, 4).map((e) => e.cle)
    expect(lecon(a)).toEqual(lecon(a))
    expect(lecon(a)).not.toEqual(lecon(b))
  })
  it('écarte l’oral sans le son, et ne demande jamais un mot sous deux formes', () => {
    const [a, b] = mots(2)
    const liste = [carte(cleLire(a.id), 'en_revision', T0 - 5), carte(cleEcoute(a.id), 'a_ecouter', T0 - 9), carte(cleEcoute(b.id), 'a_ecouter', T0 - 1)]
    expect(cartesDues(ctx({ liste })).map((c) => c.cle)).toEqual([cleEcoute(a.id), cleEcoute(b.id)])
    expect(cartesDues(ctx({ liste, son: false })).map((c) => c.cle)).toEqual([cleLire(a.id)])
  })
  it('compte une carte prévue ce soir, pas un délai de quelques minutes', () => {
    const [a, b] = mots(2)
    const liste = [carte(cleLire(a.id), 'en_revision', T0 + 6 * 3_600_000, 5), carte(cleLire(b.id), 'en_revision', T0 + 600_000, 0.01)]
    expect(cartesDues(ctx({ liste })).map((c) => c.cle)).toEqual([cleLire(a.id)])
  })
  it('ignore une carte dont le mot n’existe plus', () => expect(cartesDues(ctx({ liste: [carte('mot:parti|x', 'en_revision', 0)] }))).toEqual([]))
})

describe('taille et retours', () => {
  const j = (n: number, duree: number) => Array.from({ length: n }, (_, i) => entree('mot:a|a', 'su', T0 + i, { duree }))
  it('s’ajuste à la vitesse réelle, dans des limites', () => {
    expect(tailleBloc('revisions', [])).toBe(10)
    expect(tailleBloc('revisions', j(20, 9_000))).toBe(15)
    expect(tailleBloc('revisions', j(20, 0))).toBe(25)
    expect(tailleBloc('revisions', j(20, 3_000_000))).toBe(5)
  })
  it('redemande une carte ratée à la fin, deux fois au plus', () => {
    const q: Element = { genre: 'question', cle: 'a' }
    let f: Element[] = [q, { genre: 'question', cle: 'b' }]
    expect(apresReponse(f, 0, false)).toBe(f)
    f = apresReponse(f, 0, true); expect(f).toHaveLength(3)
    f = apresReponse(f, 2, true); expect(f).toHaveLength(4)
    f = apresReponse(f, 3, true); expect(f).toHaveLength(4)
  })
})
