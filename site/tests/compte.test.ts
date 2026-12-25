import { expect, test } from 'vitest'
import { adresseDe, pseudoDe } from '../src/logique/compte'

test('un pseudo devient une adresse, même avec une majuscule ou une espace ajoutée par le clavier', () => {
  expect(adresseDe(' Nailito ')).toBe('nailito@jlpt.invalid')
  expect(pseudoDe('nailito@jlpt.invalid')).toBe('nailito')
})

test('une vraie adresse reste telle quelle', () => {
  expect(adresseDe('a@b.fr')).toBe('a@b.fr')
  expect(pseudoDe('a@b.fr')).toBe('a@b.fr')
})
