import { expect, it } from 'vitest'
import type { Contexte } from '../src/logique/blocs'
import { dicteeJuste, melangerDictee } from '../src/logique/dictee'
import { sansEcoute } from '../src/logique/pauseEcoute'
import { choisirTextes, cleQuestion, suisJePret } from '../src/logique/questions'
import { entree, question, T0 } from './outils'

const q = question('d', { type: 'ecoute_dictee', morceaux: ['駅の', '前で', '会い', 'ました'], pieges: ['後ろで'], audio: 'd5-eki' })
const dictees = Array.from({ length: 50 }, (_, i) => question(`d${i}`, { type: 'ecoute_dictee', audio: `d${i}` }))
const ctx = (c: Partial<Contexte>): Contexte =>
  ({ maintenant: new Date(T0), mots: [], grammaire: [], questions: dictees, journal: [], son: true, audio: true, niveauVise: 4, cartes: new Map(), ...c })

it('n’accepte que la phrase entendue, en entier', () => {
  expect(dicteeJuste(q, ['駅の', '前で', '会い', 'ました'])).toBe(true)
  for (const r of [[], ['駅の', '前で', '会い'], ['前で', '駅の', '会い', 'ました'], ['駅の', '後ろで', '会い', 'ました'], [...q.morceaux!, '後ろで']]) expect(dicteeJuste(q, r)).toBe(false)
})
it('montre tous les morceaux, jamais déjà en ordre', () => {
  for (const h of [Math.random, () => 0, () => 0.999]) {
    const m = melangerDictee(q, h)
    expect([...m].sort()).toEqual([...q.morceaux!, ...q.pieges!].sort())
    expect(m.join('')).not.toContain(q.morceaux!.join(''))
  }
})
it('vient par cinq dans l’écoute, et attend pendant la pause de l’écoute', () => {
  expect(choisirTextes('ecoute', ctx({}))).toHaveLength(5)
  expect(choisirTextes('ecoute', ctx({ audio: false }))).toEqual([])
  expect(sansEcoute([{ genre: 'qcm', cle: cleQuestion('d') }], 0, new Map([[q.id, q]]))).toEqual([])
})
it('ne dit pas si l’écoute est prête : elle n’est pas à l’examen', () => {
  const journal = dictees.map((x, i) => entree(cleQuestion(x.id), 'juste', T0 + i, { typeBloc: 'ecoute' }))
  expect(suisJePret(dictees, journal, dictees[0].niveau).parties.find((p) => p.competence === 'ecoute')).toMatchObject({ reponses: 0, etat: 'trop_tot' })
})
