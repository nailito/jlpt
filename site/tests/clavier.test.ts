import { expect, it } from 'vitest'
import { entreeValide, toucheDe, type Appui } from '../src/logique/clavier'

const touche = (code: string, key = '', plus: Partial<Appui> = {}) =>
  toucheDe({ code, key, repeat: false, metaKey: false, ctrlKey: false, altKey: false, ...plus })

it('répond avec les chiffres du haut, même sans Maj sur un clavier français', () => {
  expect(['&', 'é', '"', '\''].map((key, i) => touche(`Digit${i + 1}`, key))).toEqual([0, 1, 2, 3])
  expect(touche('Digit1', '1')).toBe(0)
  expect(touche('Digit0', 'à')).toBe('passer')
})
it('accepte le pavé numérique et les deux touches Entrée', () => {
  expect([touche('Numpad4', '4'), touche('Numpad0', '0')]).toEqual([3, 'passer'])
  expect([touche('Enter', 'Enter'), touche('NumpadEnter', 'Enter')]).toEqual(['continuer', 'continuer'])
})
it('laisse les autres touches, les raccourcis et une touche tenue', () => {
  for (const c of ['Digit5', 'Numpad9', 'Space', 'KeyA', 'Tab']) expect(touche(c)).toBeNull()
  for (const m of ['metaKey', 'ctrlKey', 'altKey', 'repeat'] as const) expect(touche('Digit1', '1', { [m]: true })).toBeNull()
})
it('ignore les flèches du pavé numérique quand il ne donne pas de chiffres', () => {
  expect(touche('Numpad4', 'ArrowLeft')).toBeNull()
})
it('valide une réponse écrite avec Entrée, jamais pendant une conversion ni touche tenue', () => {
  const entree = { key: 'Enter', keyCode: 13, isComposing: false, repeat: false }
  expect(entreeValide(entree)).toBe(true)
  // Safari termine la conversion avant d'envoyer la touche : seul le code 229 la trahit.
  for (const e of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }, { key: 'a' }]) expect(entreeValide({ ...entree, ...e })).toBe(false)
})
