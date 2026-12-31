import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleGrammaire } from '../src/logique/cartes'
import { leconRatee, prochaineGrammaire, reglesDuBloc } from '../src/logique/lecon-ratee'
import { cleLecon } from '../src/logique/lecons'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import type { Entree, Resultat } from '../src/logique/types'
import { entree, JOUR, T0, uuid } from './outils'

const { lecons } = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8')) as ContenuGrammaire
const deHazu = lecons.find((l) => l.regles.includes('hazu'))!
const sur = (regle: string, resultat: Resultat, jour: number, plus: Partial<Entree> = {}) => entree(cleGrammaire(regle), resultat, T0 + jour * JOUR, plus)
const finie = (resultat: Resultat, jour: number) => entree(cleLecon(deHazu.id), resultat, T0 + jour * JOUR, { typeBloc: 'grammaire' })
const id = (journal: Entree[]) => leconRatee(lecons, journal)?.lecon.id

describe('leçon mise en avant après une erreur', () => {
  it('rien sans erreur', () => {
    expect(leconRatee(lecons, [])).toBeNull()
    expect(leconRatee(lecons, [sur('hazu', 'su', 0), entree('mot:x|x', 'rate', T0)])).toBeNull()
  })
  it('jamais faite : une erreur suffit, et elle passe avant la suite normale', () => {
    const journal = [entree(cleLecon('g5-1'), 'termine', T0, { typeBloc: 'grammaire' }), sur('hazu', 'rate', 1)]
    expect(leconRatee(lecons, journal)).toEqual({ lecon: deHazu, regles: ['hazu'] })
    expect(prochaineGrammaire(lecons, journal, 4)?.id).toBe(deHazu.id)
    expect(prochaineGrammaire(lecons, journal.slice(0, 1))?.id).toBe('g5-2')
  })
  it('compte aussi une règle ratée au tri ou à l’examen avant d’avoir été apprise', () => expect(id([sur('hazu', 'a_apprendre', 0)])).toBe(deHazu.id))
  it('plusieurs règles ratées : la plus facile d’abord', () => {
    const facile = lecons[2]
    expect(id([sur('hazu', 'rate', 0), sur(facile.regles[0], 'rate', 1)])).toBe(facile.id)
  })
  it('finir la leçon ou réussir son test efface les erreurs d’avant', () => {
    for (const r of ['termine', 'connu'] as const) expect(id([sur('hazu', 'rate', 0), finie(r, 1)])).toBeUndefined()
  })
  it('les séances finies sur deux appareils valent une leçon finie', () => {
    const seances = [1, 2, 3, 4].map((n) => entree(cleLecon(deHazu.id + '/' + n), 'termine', T0 + n * JOUR, { typeBloc: 'grammaire' }))
    expect(id([sur('hazu', 'rate', 0), ...seances])).toBeUndefined()
    expect(id([sur('hazu', 'rate', 0), ...seances.slice(1)])).toBe(deHazu.id)
    expect(id([...seances, sur('hazu', 'rate', 5)])).toBeUndefined()
    expect(id([...seances, sur('hazu', 'rate', 5), sur('hazu', 'rate', 6)])).toBe(deHazu.id)
  })
  it('déjà faite : il faut deux erreurs, dans deux exercices', () => {
    for (const r of ['termine', 'connu'] as const) {
      expect(id([finie(r, 0), sur('hazu', 'rate', 1)])).toBeUndefined()
      const bloc = uuid()
      expect(id([finie(r, 0), sur('hazu', 'rate', 1, { bloc }), sur('hazu', 'rate', 1, { bloc })])).toBeUndefined()
      expect(id([finie(r, 0), sur('hazu', 'rate', 1), sur('hazu', 'su', 2), sur('hazu', 'rate', 3)])).toBe(deHazu.id)
    }
    expect(id([finie('termine', 0), sur('hazu', 'rate', 1), sur('hazu', 'rate', 2), finie('termine', 3)])).toBeUndefined()
  })
  it('réussie deux jours différents, la règle n’est plus en avant', () => {
    expect(id([sur('hazu', 'rate', 0), sur('hazu', 'su', 1), sur('hazu', 'su', 1)])).toBe(deHazu.id)
    expect(id([sur('hazu', 'rate', 0), sur('hazu', 'su', 1), sur('hazu', 'su', 3)])).toBeUndefined()
  })
  it('les exercices de la leçon elle-même ne comptent pas', () => expect(id([sur('hazu', 'rate', 0, { typeBloc: 'grammaire' })])).toBeUndefined())
  it('ne dépend pas de l’ordre du journal, mêlé par la synchronisation', () => {
    const journal = [sur('hazu', 'rate', 0), finie('termine', 1), sur('hazu', 'rate', 2), sur('hazu', 'rate', 4)]
    expect(id([...journal].reverse())).toBe(id(journal))
  })
  it('retrouve les règles ratées d’un exercice, sans doublon', () => {
    const bloc = uuid()
    const journal = [sur('hazu', 'rate', 0, { bloc }), sur('hazu', 'rate', 0, { bloc }), sur('noni', 'rate', 0), sur('no', 'su', 0, { bloc })]
    expect(reglesDuBloc(lecons, journal, bloc)).toEqual([{ lecon: deHazu, regle: 'hazu' }])
  })
})
