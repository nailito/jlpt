import { expect, it } from 'vitest'
import { placerBulle } from '../src/logique/positionGuide'

const vue = { left: 0, top: 0, width: 375, height: 667 }
const bulle = { width: 343, height: 200 }
const rect = (left: number, top: number, width = 100, height = 44) => ({ left, top, width, height })

it('centre la bulle tant qu’il n’y a pas de cible', () => {
  expect(placerBulle(null, bulle, vue)).toEqual({ position: 'centre' })
})
it('se place sous la cible avec 16 px d’écart, flèche sur son milieu', () => {
  expect(placerBulle(rect(200, 100), bulle, vue)).toEqual({ position: 'dessous', left: 16, top: 160, pointe: 234, maxHauteur: null })
})
it('passe au-dessus quand la place manque dessous (barre d’onglets)', () => {
  expect(placerBulle(rect(100, 610, 90, 50), bulle, vue)).toMatchObject({ position: 'dessus', top: 394, pointe: 129, maxHauteur: null })
})
it('garde la flèche à distance des coins', () => {
  expect(placerBulle(rect(0, 100, 20), bulle, vue)).toMatchObject({ pointe: 24 })
  expect(placerBulle(rect(355, 100, 20), bulle, vue)).toMatchObject({ pointe: 319 })
})
it('suit la cible sur grand écran', () => {
  expect(placerBulle(rect(600, 100), { width: 400, height: 200 }, { ...vue, width: 1200 })).toMatchObject({ left: 450, pointe: 200 })
})
it('rétrécit la bulle plutôt que de couvrir la cible, sans flèche', () => {
  const r = placerBulle(rect(100, 150), bulle, { ...vue, height: 420 })
  expect(r).toEqual({ position: 'dessous', left: 16, top: 210, pointe: null, maxHauteur: 194 })
})
it('s’ancre à l’opposé quand la cible remplit presque l’écran', () => {
  expect(placerBulle(rect(16, 20, 343, 500), bulle, vue)).toMatchObject({ position: 'dessous', top: 451, pointe: null, maxHauteur: null })
  expect(placerBulle(rect(16, 150, 343, 500), bulle, vue)).toMatchObject({ position: 'dessus', top: 16, pointe: null })
})
it('reste à l’écran, sans flèche, quand la cible est partie au défilement', () => {
  expect(placerBulle(rect(100, 900), bulle, vue)).toMatchObject({ position: 'dessus', top: 451, pointe: null })
  expect(placerBulle(rect(100, -300), bulle, vue)).toMatchObject({ position: 'dessous', top: 16, pointe: null })
})
it('tient compte du zoom et du clavier (vue décalée)', () => {
  expect(placerBulle(rect(120, 320), { width: 268, height: 150 }, { left: 100, top: 300, width: 300, height: 400 })).toMatchObject({ left: 116, top: 380, pointe: 54 })
})
it('borne la hauteur à un écran très bas', () => {
  expect(placerBulle(rect(100, 900), bulle, { ...vue, height: 180 })).toMatchObject({ top: 16, maxHauteur: 148 })
})
