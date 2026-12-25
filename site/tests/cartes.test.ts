import { beforeAll, describe, expect, it } from 'vitest'
import { creerCalcul, estAcquise, type Rejouer } from '../src/logique/cartes'
import { entree, JOUR, T0 } from './outils'

let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })
const CLE = 'mot:届ける|とどける'

describe('cartes', () => {
  const serie = () => [entree(CLE, 'su', T0), entree(CLE, 'difficile', T0 + 5 * JOUR), entree(CLE, 'rate', T0 + 9 * JOUR), entree(CLE, 'su', T0 + 10 * JOUR)]

  it('donne le même état quel que soit l’ordre d’arrivée', () => {
    const s = serie()
    expect(rejouer(CLE, [...s].reverse())).toEqual(rejouer(CLE, s))
    expect(rejouer(CLE, [s[2], s[0], s[3], s[1]])).toEqual(rejouer(CLE, s))
  })
  it('ne compte qu’une fois une réponse reçue deux fois', () => {
    const s = serie()
    expect(rejouer(CLE, [...s, s[1], s[3]])).toEqual(rejouer(CLE, s))
  })
  it('compte les réponses de deux appareils', () => {
    const s = serie()
    expect(rejouer(CLE, [...s, entree(CLE, 'su', T0 + 12 * JOUR, { appareil: 'tel' })])!.due).toBeGreaterThan(rejouer(CLE, s)!.due!)
  })
  it('revérifie un mot connu entre 3 et 21 jours, toujours à la même date', () => {
    const jours = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const c = rejouer(`mot:${i}|a`, [entree(`mot:${i}|a`, 'connu', T0)])!
      expect(c.due! - T0).toBeGreaterThanOrEqual(3 * JOUR)
      expect(c.due! - T0).toBeLessThanOrEqual(21 * JOUR)
      jours.add((c.due! - T0) / JOUR)
    }
    expect(jours.size).toBe(19)
  })
  it('sort un mot connu et confirmé, garde un mot connu puis raté', () => {
    const connu = entree(CLE, 'connu', T0)
    const ok = rejouer(CLE, [connu, entree(CLE, 'su', T0 + 10 * JOUR)])!
    expect([ok.etat, ok.due, estAcquise(ok)]).toEqual(['verifie', null, true])
    const ko = rejouer(CLE, [connu, entree(CLE, 'rate', T0 + 10 * JOUR)])!
    expect(ko.etat).toBe('en_revision')
    expect(ko.due! - (T0 + 10 * JOUR)).toBeLessThan(JOUR)
  })
  it('un tri tardif ne défait pas une carte travaillée', () => {
    const s = serie()
    expect(rejouer(CLE, [...s, entree(CLE, 'connu', T0 + 11 * JOUR)])).toEqual(rejouer(CLE, s))
  })
  it('la leçon ne compte pas comme révision : la carte revient le lendemain à 4 h', () => {
    const c = rejouer(CLE, [entree(CLE, 'a_apprendre', T0), entree(CLE, 'su', T0 + 1000, { typeBloc: 'nouveaux' }), entree(CLE, 'su', T0 + 60_000, { typeBloc: 'nouveaux' })])!
    expect([c.etat, new Date(c.due!).getTime()]).toEqual(['apprise', new Date(2027, 0, 12, 4).getTime()])
  })
  it('une réussite éloigne plus qu’une difficulté, qui éloigne plus qu’un échec', () => {
    const due = (r: 'su' | 'difficile' | 'rate') => rejouer(CLE, [entree(CLE, 'su', T0), entree(CLE, r, T0 + 5 * JOUR)])!.due!
    expect(due('su')).toBeGreaterThan(due('difficile'))
    expect(due('difficile')).toBeGreaterThan(due('rate'))
  })
  it('ajoute la carte à l’oreille à partir de 7 jours', () => {
    expect(rejouer(CLE, [entree(CLE, 'su', T0)])!.ecouteDepuis).toBeNull()
    let t = T0
    const s = [entree(CLE, 'su', t)]
    while (rejouer(CLE, s)!.intervalle < 7) s.push(entree(CLE, 'su', (t = rejouer(CLE, s)!.due!)))
    expect(rejouer(CLE, s)!.ecouteDepuis).toBe(t)
    expect(rejouer(`${CLE}#ecoute`, s.map((e) => ({ ...e, element: `${CLE}#ecoute` })))!.ecouteDepuis).toBeNull()
  })
  it('signale une carte après 6 échecs', () => {
    const s = Array.from({ length: 6 }, (_, i) => entree(CLE, 'rate', T0 + i * JOUR))
    expect(rejouer(CLE, s.slice(0, 5))!.difficile).toBe(false)
    expect(rejouer(CLE, s)!.difficile).toBe(true)
  })
  it('mesure la mémoire sur les révisions espacées d’au moins un jour', () => {
    const c = rejouer(CLE, [entree(CLE, 'su', T0), entree(CLE, 'su', T0 + 60_000), entree(CLE, 'su', T0 + 3 * JOUR), entree(CLE, 'rate', T0 + 9 * JOUR)])!
    expect([c.controles, c.controlesReussis]).toEqual([2, 1])
  })
  it('ignore un signalement', () => {
    expect(rejouer(CLE, [entree(CLE, 'signale', T0)])).toBeNull()
  })
})
