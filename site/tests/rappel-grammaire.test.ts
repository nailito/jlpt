import { describe, expect, it } from 'vitest'
import { apresReponse, composerBloc, type Contexte } from '../src/logique/blocs'
import { cleGrammaire, creerCalcul } from '../src/logique/cartes'
import type { Entree, PointGrammaire } from '../src/logique/types'

const cle = cleGrammaire('g1')
const point: PointGrammaire = { id: 'g1', titre: 't', niveau: 5, sens: 's', formation: 'f', explication: 'e' }
const LECON = new Date(2027, 0, 10, 12).getTime()
const entree = (id: string, date: number, typeBloc: Entree['typeBloc'], resultat: Entree['resultat']): Entree =>
  ({ id, appareil: 'a', date: new Date(date).toISOString(), bloc: id, typeBloc, element: cle, resultat, duree: 0 })

async function revision(entrees: Entree[], maintenant: Date) {
  const carte = (await creerCalcul())(cle, entrees)!
  const c: Contexte = { maintenant, mots: [], grammaire: [point], questions: [], journal: entrees, son: true, audio: true, niveauVise: 4, cartes: new Map([[cle, carte]]) }
  return composerBloc('revisions', c)
}

describe('rappel différé après une leçon de grammaire', () => {
  const lecon = [entree('1', LECON, 'grammaire', 'su')]
  const lendemain = new Date(2027, 0, 11, 12)

  it('n’est jamais proposé le jour de la leçon', async () => {
    expect(await revision(lecon, new Date(2027, 0, 10, 23))).toEqual([])
  })

  it('demande de produire au premier rappel, dès le lendemain', async () => {
    expect(await revision(lecon, lendemain)).toEqual([{ genre: 'question', cle, rappel: true }])
  })

  it('revient au QCM après ce premier rappel', async () => {
    for (const resultat of ['su', 'rate'] as const) {
      const file = await revision([...lecon, entree('2', lendemain.getTime(), 'revisions', resultat)], new Date(2027, 5, 1))
      expect(file).toEqual([{ genre: 'question', cle }])
    }
  })

  it('ne concerne pas une règle vérifiée sans leçon suivie', async () => {
    expect(await revision([entree('1', LECON, 'grammaire', 'connu')], new Date(2027, 5, 1))).toEqual([{ genre: 'question', cle }])
  })

  it('redemande en QCM une production ratée, à la fin du bloc', async () => {
    const file = await revision(lecon, lendemain)
    expect(apresReponse(file, 0, true)).toEqual([file[0], { genre: 'question', cle }])
    expect(apresReponse(file, 0, false)).toBe(file)
  })
})
