import { expect, it } from 'vitest'
import { debutDuLendemain, feuilleDuMois, jourDe, joursActifs, joursAvant, prochainesSessions } from '../src/logique/jours'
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
it('compte les jours avant l’examen', () => {
  expect(joursAvant('2027-07-04', new Date(2026, 11, 25, 12))).toBe(191)
})

it('propose les deux prochaines sessions, premiers dimanches de juillet et de décembre', () => {
  expect(prochainesSessions(new Date(2026, 11, 26, 12))).toEqual(['2027-07-04', '2027-12-05'])
  expect(prochainesSessions(new Date(2027, 6, 4, 8))).toEqual(['2027-07-04', '2027-12-05'])
  expect(prochainesSessions(new Date(2027, 6, 5, 12))).toEqual(['2027-12-05', '2028-07-02'])
})
