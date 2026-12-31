import { describe, expect, it } from 'vitest'
import { apresReponse, composerBloc, type Contexte } from '../src/logique/blocs'
import { cleGrammaire, creerCalcul } from '../src/logique/cartes'
import { contexteEpreuve } from '../src/logique/epreuves'
import { lireEntree } from '../src/logique/entree'
import { cleEcrit, type Ecrit } from '../src/logique/questions'
import type { Entree, PointGrammaire } from '../src/logique/types'

const cle = cleGrammaire('g1')
const point: PointGrammaire = { id: 'g1', titre: 't', niveau: 5, sens: 's', formation: 'f', explication: 'e' }
const LECON = new Date(2027, 0, 10, 12).getTime()
const entree = (id: string, date: number, typeBloc: Entree['typeBloc'], resultat: Entree['resultat']): Entree =>
  ({ id, appareil: 'a', date: new Date(date).toISOString(), bloc: id, typeBloc, element: cle, resultat, duree: 0 })

async function revision(entrees: Entree[], maintenant: Date, grammaire = [point]) {
  const carte = (await creerCalcul())(cle, entrees.filter((e) => e.element === cle))!
  const c: Contexte = { maintenant, mots: [], grammaire, questions: [], journal: entrees, son: true, audio: true, niveauVise: 4, cartes: new Map([[cle, carte]]) }
  return composerBloc('revisions', c)
}

describe('rappel différé après une leçon de grammaire', () => {
  const lecon = [entree('1', LECON, 'grammaire', 'su')]
  const lendemain = new Date(2027, 0, 11, 12)

  it('n’est jamais proposé le jour de la leçon', async () => {
    expect(await revision(lecon, new Date(2027, 0, 10, 23))).toEqual([])
  })

  it('demande de produire au premier rappel, dès le lendemain', async () => {
    expect(await revision(lecon, lendemain)).toEqual([{ genre: 'question', cle, rappel: 'rappel' }])
  })

  it('conserve le QCM pour les anciennes réponses sans trace écrite', async () => {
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

describe.each([5, 4] as const)('au N%i, une phrase ratée est redemandée par écrit', (niveau) => {
  const regles = [{ ...point, niveau }]
  const JOUR = 86_400_000
  const loin = new Date(2028, 0, 1, 12)
  const lecon = entree('1', LECON, 'grammaire', 'su')
  /** Ce que l'écran ajoute après une phrase écrite : la phrase, puis la note de la règle, à la même date. */
  const ecrit = (id: string, jour: number, phrase: Ecrit, juste: boolean) => [
    { ...entree(id + 'e', LECON + jour * JOUR, 'revisions', juste ? 'juste' : 'faux'), element: cleEcrit(phrase, 'g1') },
    entree(id, LECON + jour * JOUR, 'revisions', juste ? 'su' : 'rate'),
  ]
  const qcm = (id: string, jour: number, resultat: 'su' | 'rate' = 'su') => entree(id, LECON + jour * JOUR + 60_000, 'revisions', resultat)
  const demande = async (entrees: Entree[], quand = loin) => (await revision(entrees, quand, regles))[0]?.rappel

  it('propose l’autre phrase, même après la réussite du QCM', async () => {
    expect(await demande([lecon, ...ecrit('2', 1, 'rappel', false), qcm('3', 1)])).toBe('produire')
    expect(await demande([lecon, ...ecrit('2', 1, 'rappel', false), qcm('3', 1), qcm('4', 5), qcm('5', 20)])).toBe('produire')
  })
  it('alterne les deux phrases jusqu’à une réussite écrite, puis revient au QCM', async () => {
    const rates = [lecon, ...ecrit('2', 1, 'rappel', false), ...ecrit('3', 4, 'produire', false)]
    expect(await demande(rates)).toBe('rappel')
    expect(await demande([...rates, ...ecrit('4', 8, 'rappel', true)])).toBeUndefined()
    expect(await demande([...rates].reverse())).toBe('rappel')
  })
  it('ne la redemande pas le jour même', async () => {
    const journal = [lecon, ...ecrit('2', 1, 'rappel', false)]
    const plusTard = await revision(journal, new Date(LECON + JOUR + 3_600_000), regles)
    expect(plusTard).toEqual([{ genre: 'question', cle }])
  })
  it('préserve le N3 et les réponses antérieures', async () => {
    const journal = [lecon, ...ecrit('2', 1, 'rappel', false)]
    expect(await revision(journal, loin, [{ ...point, niveau: 3 }])).toEqual([{ genre: 'question', cle }])
    expect(await demande([lecon, entree('2', LECON + JOUR, 'revisions', 'rate')])).toBeUndefined()
  })
  it('garde les mêmes dates de révision : la phrase écrite n’a pas de carte', async () => {
    const calcul = await creerCalcul()
    const journal = [lecon, ...ecrit('2', 1, 'rappel', false), qcm('3', 1)]
    expect(calcul(cle, journal.filter((e) => e.element === cle))).toEqual(calcul(cle, [lecon, entree('2', LECON + JOUR, 'revisions', 'rate'), qcm('3', 1)]))
  })
  it('se lit dans la partie Grammaire et passe la synchronisation', () => {
    const [phrase] = ecrit('2', 1, 'rappel', false)
    const c: Contexte = { maintenant: loin, mots: [], grammaire: regles, questions: [], journal: [phrase], son: true, audio: true, niveauVise: 4, cartes: new Map() }
    expect(contexteEpreuve('grammaire', c).journal).toEqual([phrase])
    expect(contexteEpreuve('vocabulaire', c).journal).toEqual([])
    expect(lireEntree({ ...phrase, id: crypto.randomUUID(), bloc: crypto.randomUUID() })?.element).toBe('q:rappel:g1')
  })
})
