import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { lireEntree } from '../src/logique/entree'
import { clesSignalees, ecrireSignalement, lireSignalement } from '../src/logique/signalement'
import type { Question } from '../src/logique/types'
import { entree, T0 } from './outils'

it('garde la question, la réponse et les choix', () => {
  const s = { cle: 'mot:朝|あさ', choisi: 'あき', choix: ['あさ', 'あき', 'あお', 'かさ'] }
  expect(lireSignalement(ecrireSignalement(s))).toEqual(s)
  expect(lireSignalement(ecrireSignalement({ cle: 'gram:wa-desu' }))).toEqual({ cle: 'gram:wa-desu' })
  expect(lireSignalement(ecrireSignalement({ cle: 'a', choisi: '', choix: ['oui'] }))).toEqual({ cle: 'a', choisi: '', choix: ['oui'] })
})
it('enlève les lectures des choix', () => {
  expect(ecrireSignalement({ cle: 'dire:no', choisi: '｛父|ちち｝の｛車|くるま｝', choix: ['｛父|ちち｝の｛車|くるま｝', 'を'] })).toBe('q:dire:no¦父の車¦父の車¦を')
})
it('lit les signalements faits avant', () => {
  expect(lireSignalement('q:forme:wa-desu:1')).toEqual({ cle: 'forme:wa-desu:1' })
  expect(lireSignalement('mot:朝|あさ')).toEqual({ cle: 'mot:朝|あさ' })
})
it('accepte toutes les questions du site, même quand il faut couper les choix', () => {
  const questions: Question[] = JSON.parse(readFileSync('public/contenu/questions.json', 'utf8'))
  for (const q of questions) {
    const e = entree(ecrireSignalement({ cle: q.id, choisi: q.choix[1], choix: q.choix }), 'signale', T0)
    expect(lireEntree(e), q.id).not.toBeNull()
    expect(lireSignalement(e.element).cle).toBe(q.id)
  }
})
it('range les plus récentes d’abord, une seule fois chacune', () => {
  expect(clesSignalees([entree('q:a', 'signale', T0), entree('q:b¦x', 'signale', T0 + 1), entree('q:a¦y', 'signale', T0 + 2)])).toEqual(['a', 'b'])
})
