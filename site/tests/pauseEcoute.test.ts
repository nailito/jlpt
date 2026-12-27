import { describe, expect, it } from 'vitest'
import { composerBloc, type Contexte, type Element } from '../src/logique/blocs'
import { cleEcoute, cleLire } from '../src/logique/cartes'
import { conseiller } from '../src/logique/epreuves'
import { DUREE_PAUSE, lirePause, sansEcoute } from '../src/logique/pauseEcoute'
import { cleQuestion, questionsTest, resteTest, testFini } from '../src/logique/questions'
import { entree, mots, question, T0 } from './outils'

const lue = question('lue', { type: 'forme' }), dite = question('dite', { type: 'ecoute', audio: 'dite' })
const parId = new Map([lue, dite].map((q) => [q.id, q]))
const qcm = (id: string): Element => ({ genre: 'qcm', cle: cleQuestion(id) })
const carte = (cle: string): Element => ({ genre: 'question', cle })

it('dure 15 minutes, et ignore une heure impossible', () => {
  expect(lirePause(String(T0 + DUREE_PAUSE), T0)).toBe(T0 + DUREE_PAUSE)
  expect(lirePause(String(T0 + DUREE_PAUSE), T0 + DUREE_PAUSE)).toBeNull()
  for (const t of [null, '', 'x', String(T0 + DUREE_PAUSE + 1)]) expect(lirePause(t, T0)).toBeNull()
})

it('retire la question en cours et la suite de l’écoute, pas ce qui est déjà fait', () => {
  const file = [qcm('dite'), qcm('lue'), carte(cleEcoute('a|a')), carte(cleLire('a|a')), qcm('dite')]
  expect(sansEcoute(file, 2, parId)).toEqual([file[0], file[1], file[3]])
  expect(sansEcoute([carte(cleEcoute('a|a')), qcm('dite')], 0, parId)).toEqual([])
})

describe('pendant le test de niveau', () => {
  const test = [
    question('v', { type: 'contexte', niveau: 5, test: true }), question('g', { type: 'forme', niveau: 5, test: true }),
    question('e', { type: 'ecoute', niveau: 5, test: true, audio: 'e' }),
  ]
  const ctx = (faites: string[]): Contexte => ({
    maintenant: new Date(T0), mots: mots(20), grammaire: [], questions: test, cartes: new Map(), son: false, audio: false, niveauVise: 5,
    journal: faites.map((id, i) => entree(cleQuestion(id), 'juste', T0 - 1000 + i, { typeBloc: 'test', bloc: 'b' })),
  })
  it('l’écoute attend sans finir le test', () => {
    expect(composerBloc('test', ctx([]))).toHaveLength(2)
    const c = ctx(['v', 'g'])
    expect(questionsTest(c)).toEqual([])
    expect(testFini(c)).toBe(false)
    expect(resteTest(c)).toMatchObject({ nb: 1, texte: '1 question restante' })
    expect(questionsTest({ ...c, audio: true }).map((q) => q.id)).toEqual(['e'])
    expect(testFini(ctx(['v', 'g', 'e']))).toBe(true)
  })
  it('une autre épreuve est conseillée', () => {
    expect(conseiller(ctx(['v', 'g']))?.epreuve).toBe('vocabulaire')
  })
})
