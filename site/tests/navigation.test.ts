import { describe, expect, it } from 'vitest'
import { adresseDe, entreeSuivante, lireEtat, pasPrecedent, pasVers, type EtatNavigation } from '../src/logique/navigation'

const debut: EtatNavigation = { cle: 'a', rang: 0, pile: [] }
const gardee = (e: EtatNavigation): EtatNavigation => ({ ...e, garde: true, rang: e.rang + 1 })
const liste = entreeSuivante(debut, '#/aujourdhui', 'b')
const lecon = entreeSuivante(liste, '#/lecons', 'c')

describe('navigation', () => {
  it('donne une adresse à l’accueil ouvert sans rien', () => {
    expect(['', '#', '#/', '#/lecons'].map(adresseDe)).toEqual(['#/aujourdhui', '#/aujourdhui', '#/aujourdhui', '#/lecons'])
  })
  it('ne lit que ses propres états', () => {
    expect([null, undefined, 3, {}, { rang: 1 }, { cle: 'a', rang: '1', pile: [] }, { cle: 'a', rang: 1, pile: [{ adresse: 3, rang: 0 }] }].map(lireEtat)).toEqual(Array(7).fill(null))
    expect(lireEtat(JSON.parse(JSON.stringify(gardee(lecon))))).toEqual(gardee(lecon))
  })
  it('avance d’un rang et retient d’où l’on vient', () => {
    expect(lecon).toEqual({ cle: 'c', rang: 2, pile: [{ adresse: '#/aujourdhui', rang: 0 }, { adresse: '#/lecons', rang: 1 }] })
  })
  it('revient à l’écran précédent, garde comprise', () => {
    expect(pasPrecedent(debut)).toBeNull()
    expect(pasPrecedent(gardee(debut))).toBeNull()
    expect(pasPrecedent(lecon)).toBe(-1)
    expect(pasPrecedent(gardee(lecon))).toBe(-2)
  })
  it('compte la garde laissée sur l’écran précédent', () => {
    const suite = entreeSuivante(gardee(liste), '#/lecons', 'd')
    expect(suite.rang).toBe(3)
    expect(pasPrecedent(suite)).toBe(-1)
    expect(pasVers(suite, '#/aujourdhui')).toBe(-3)
  })
  it('remonte à la dernière visite d’une adresse', () => {
    const encore = entreeSuivante(entreeSuivante(lecon, '#/lecon/n5-1', 'd'), '#/lecons', 'e')
    expect(pasVers(encore, '#/lecons')).toBe(-1)
    expect(pasVers(encore, '#/aujourdhui')).toBe(-4)
    expect(pasVers(encore, '#/progres')).toBeNull()
  })
  it('ne grossit pas sans fin et ne reprend pas ce que l’écran précédent gardait', () => {
    let e: EtatNavigation = { ...debut, vue: { niveau: 3 } }
    for (let i = 0; i < 80; i++) e = entreeSuivante(e, `#/${i}`, String(i))
    expect(e.pile).toHaveLength(50)
    expect(e.pile.at(-1)).toEqual({ adresse: '#/79', rang: 79 })
    expect(e.vue).toBeUndefined()
  })
})
