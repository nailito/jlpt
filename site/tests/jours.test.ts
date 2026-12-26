import { expect, it } from 'vitest'
import { debutDuLendemain, dernieresSemaines, feuilleDuMois, jourDe, joursActifs } from '../src/logique/jours'
import { entree, uuid } from './outils'

const fin = (d: Date, bloc = uuid()) => entree('', 'termine', d.getTime(), { bloc })

it('commence la journée à 4 h', () => {
  expect(jourDe(new Date(2027, 2, 1, 3, 59))).toBe('2027-02-28')
  expect(jourDe(new Date(2027, 2, 1, 4, 0))).toBe('2027-03-01')
  expect(debutDuLendemain(new Date(2027, 2, 1, 3, 59))).toEqual(new Date(2027, 2, 1, 4))
})
it('tient compte du changement d’heure', () => {
  expect(jourDe(new Date(2027, 2, 28, 4, 30))).toBe('2027-03-28')
  expect(debutDuLendemain(new Date(2027, 2, 27, 12))).toEqual(new Date(2027, 2, 28, 4))
})
it('remplit la feuille du mois', () => {
  const b = uuid()
  const j = [fin(new Date(2027, 0, 2, 10)), fin(new Date(2027, 0, 3, 2)), fin(new Date(2027, 0, 3, 9), b), fin(new Date(2027, 0, 3, 9), b)]
  expect(feuilleDuMois(j, new Date(2027, 0, 4, 12))).toEqual([
    { jour: '2027-01-01', blocs: 0 }, { jour: '2027-01-02', blocs: 2 }, { jour: '2027-01-03', blocs: 1 }, { jour: '2027-01-04', blocs: 0 },
  ])
  expect(joursActifs(j, new Date(2027, 0, 8, 12))).toBe(2)
  expect(joursActifs(j, new Date(2027, 0, 9, 12))).toBe(1)
})
it('range les dernières semaines à partir du lundi', () => {
  // Le 4 janvier 2027 est un lundi.
  const j = [fin(new Date(2026, 11, 28, 10)), fin(new Date(2027, 0, 6, 10)), fin(new Date(2027, 0, 7, 2))]
  const l = dernieresSemaines(j, new Date(2027, 0, 6, 12), 2)
  expect(l.map((x) => x.jour)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'])
  expect(l.map((x) => x.blocs)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 2])
  expect(dernieresSemaines([], new Date(2027, 0, 10, 12), 1)).toHaveLength(7)
  expect(dernieresSemaines([], new Date(2027, 0, 4, 12), 1)).toEqual([{ jour: '2027-01-04', blocs: 0 }])
})
