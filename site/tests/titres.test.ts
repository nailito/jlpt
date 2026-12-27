import { expect, it } from 'vitest'
import { titreDe, titreOnglet } from '../src/logique/titres'

it('nomme chaque page dans l’onglet', () => {
  expect(['aujourdhui', 'lecons', 'progres', 'reglages', 'erreurs', 'examen'].map((p) => titreOnglet(titreDe(p) ?? null)))
    .toEqual(['JLPT', 'Leçons · JLPT', 'Progrès · JLPT', 'Réglages · JLPT', 'Erreurs · JLPT', 'Examen blanc · JLPT'])
})
it('laisse une leçon et un bloc donner leur propre nom', () => {
  expect([titreDe('lecon'), titreDe('bloc')]).toEqual([undefined, undefined])
  expect(titreOnglet('Les jours de la semaine (1)')).toBe('Les jours de la semaine (1) · JLPT')
})
