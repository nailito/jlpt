import { describe, expect, it } from 'vitest'
import { cleLecon, etatsLecons, prochaineLecon } from '../src/logique/lecons'
import { aParcours, nombreSeances } from '../src/logique/parcours/catalogue'
import { parcoursPour, seancesDe } from '../src/logique/parcours/moteur'
import { seancesAnterieures, versionParcours } from '../src/logique/parcours/reprise'
import { entree, JOUR, T0 } from './outils'

const chapitres = [...Array.from({ length: 23 }, (_, i) => 'g4-' + (i + 1)), ...Array.from({ length: 18 }, (_, i) => 'g5-' + (i + 2))]
const faite = (cle: string, jour = 0) => entree(cleLecon(cle), 'termine', T0 + jour * JOUR, { typeBloc: 'grammaire' })

describe('séances d’un chapitre', () => {
  it('le petit catalogue annonce le vrai nombre de séances', () => {
    for (const id of chapitres) expect(nombreSeances(id), id).toBe(seancesDe(id).length)
    expect([nombreSeances('g5-1'), nombreSeances('g3-1'), aParcours('g3-1')]).toEqual([0, 0, false])
  })
  it('finies sur deux appareils, elles terminent le chapitre', () => {
    const toutes = seancesDe('g4-2').map((s, i) => faite(s.cle, i))
    expect(etatsLecons(toutes).get('g4-2')).toBe('faite')
    expect(etatsLecons([...toutes].reverse()).get('g4-2')).toBe('faite')
    for (const manque of toutes) expect(etatsLecons(toutes.filter((e) => e !== manque)).has('g4-2')).toBe(false)
  })
  it('un chapitre N5 fini avant le découpage en séances reste fini', () => {
    expect(etatsLecons([faite('g5-2')]).get('g5-2')).toBe('faite')
    expect(etatsLecons([faite('g5-2/1')]).has('g5-2')).toBe(false)
    expect(etatsLecons(seancesDe('g5-2').map((x) => faite(x.cle))).get('g5-2')).toBe('faite')
  })
  it('la leçon conseillée ensuite est la suivante', () => {
    const lecons = ['g4-1', 'g4-2', 'g4-3'].map((id) => ({ id, niveau: 4 as const }))
    expect(prochaineLecon(lecons, seancesDe('g4-2').map((s) => faite(s.cle)))?.id).toBe('g4-3')
  })
})

describe('reprise d’un pilote commencé avant le découpage', () => {
  const place = (id: string, page: number, sauf?: string, parcours = versionParcours(id)) => {
    const reponses = Object.fromEntries(parcoursPour(id).exercices.filter((x) => x.page < page && x.id !== sauf).map((x) => [x.id, ['?']]))
    return { etape: page - 1, date: new Date(T0).toISOString(), bloc: 'b', parcours, detail: { page, rang: 0, reponses } }
  }
  it('compte les séances entièrement répondues avant la page gardée', () => {
    for (const id of ['g4-1', 'g4-21']) {
      const seances = seancesDe(id)
      seances.forEach((s, i) => expect(seancesAnterieures(id, place(id, s.debut))).toEqual(seances.slice(0, i).map((x) => x.cle)))
      expect(seancesAnterieures(id, place(id, seances[0].fin))).toEqual([])
    }
  })
  it('ne valide pas une séance sautée ou incomplète', () => {
    const [un, deux] = seancesDe('g4-1')
    const premiere = parcoursPour('g4-1').exercices.find((x) => x.page === un.debut)!
    expect(seancesAnterieures('g4-1', place('g4-1', deux.debut, premiere.id))).toEqual([])
    expect(seancesAnterieures('g4-1', { ...place('g4-1', deux.debut), detail: { page: deux.debut, rang: 0, reponses: {} } })).toEqual([])
  })
  it('ignore les autres versions et les autres leçons', () => {
    expect(seancesAnterieures('g4-1')).toEqual([])
    expect(seancesAnterieures('g4-1', place('g4-1', seancesDe('g4-1')[1].debut, undefined, 2))).toEqual([])
    expect(seancesAnterieures('g4-2', place('g4-2', seancesDe('g4-2')[1].debut))).toEqual([])
  })
})
