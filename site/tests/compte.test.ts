import { expect, test } from 'vitest'
import { adresseDe, messageAuth, pseudoDe, pseudoValable, refusCreation, refusMotDePasse } from '../src/logique/compte'

test('un pseudo devient une adresse, même avec une majuscule ou une espace ajoutée par le clavier', () => {
  expect(adresseDe(' Nailito ')).toBe('nailito@jlpt.invalid')
  expect(pseudoDe('nailito@jlpt.invalid')).toBe('nailito')
})

test('une vraie adresse reste telle quelle', () => {
  expect(adresseDe('a@b.fr')).toBe('a@b.fr')
  expect(pseudoDe('a@b.fr')).toBe('a@b.fr')
})

test('pseudos acceptés et refusés', () => {
  for (const p of ['lea', ' Lea ', 'ken_ji-2', 'a'.repeat(20)]) expect(pseudoValable(p)).toBe(true)
  for (const p of ['le', 'léa', 'le a', 'lea@x.fr', 'a'.repeat(21), '']) expect(pseudoValable(p)).toBe(false)
})

test('chaque refus a son message', () => {
  const m = (e: Partial<{ name: string; code: string; message: string }>) => messageAuth({ message: '', ...e })
  expect(m({ code: 'user_already_exists' })).toBe('Ce pseudo est déjà pris.')
  expect(m({ message: 'code_invalide' })).toBe('Ce code d’invitation n’est pas le bon.')
  expect(m({ message: 'pseudo_invalide' })).toBe('Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.')
  expect(m({ code: 'weak_password' })).toBe('Le mot de passe doit avoir au moins 8 caractères.')
  expect(m({ code: 'over_request_rate_limit' })).toBe('Trop d’essais. Réessaie dans quelques minutes.')
  expect(m({ code: 'invalid_credentials' })).toBe('Pseudo ou mot de passe incorrect.')
  expect(m({ code: 'signup_disabled' })).toBe('La création de compte est fermée pour l’instant.')
  expect(m({ name: 'AuthRetryableFetchError' })).toBe('Pas de réseau. Réessaie une fois connecté.')
  expect(m({ message: 'autre' })).toBe('Ça n’a pas marché. Réessaie.')
})

test('prévient avant d’envoyer un pseudo ou un mot de passe refusé', () => {
  expect(refusCreation('léa', 'motdepasse')).toMatch(/^Pseudo/)
  expect(refusCreation('lea', '1234567')).toMatch(/8 caractères/)
  expect(refusCreation(' Lea ', '12345678')).toBeNull()
  expect(refusMotDePasse('1234567')).toBe('Le mot de passe doit avoir au moins 8 caractères.')
  expect(refusMotDePasse('12345678')).toBeNull()
})
