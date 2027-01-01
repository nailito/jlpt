import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { separerTraduction } from '../src/logique/correction-mot'
import { retourDe, sansLectures } from '../src/logique/journee'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { aParcours, parcoursPour } from '../src/logique/parcours/moteur'

const { lecons, regles }: ContenuGrammaire = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8'))
const nu = (s: string) => sansLectures(s).replace(/[*~]/g, '')
const questions = lecons.filter(l => aParcours(l.id)).flatMap(l => parcoursPour(l.id).exercices.flatMap(ex =>
  [ex.question, ...(ex.reprise ? [ex.reprise] : [])].map((q, i) => ({ id: l.id + ' ' + ex.id + (i ? 'r' : ''), regle: ex.regle, q }))))

describe('Corrections des leçons guidées', () => {
  it('explique chaque réponse en plus d’une petite phrase', () => {
    expect(questions.length).toBeGreaterThan(1200)
    expect(questions.filter(({ q }) => nu(retourDe(q, []).notes.join(' ')).length < 60).map(x => x.id)).toEqual([])
  })
  it('donne la règle travaillée', () => {
    expect(questions.filter(x => x.regle && !regles[x.regle]).map(x => x.id)).toEqual([])
  })
  it('traduit chaque phrase proposée, puis dit ce qui va ou non', () => {
    const phrases = questions.filter(({ q }) => q.type === 'choix' && q.choix[0].endsWith('。'))
    expect(phrases.length).toBeGreaterThan(250)
    expect(phrases.flatMap(({ id, q }) => q.type !== 'choix' ? [] : q.choix.flatMap((_, i) => {
      const { traduction, suite } = separerTraduction(i === q.juste ? q.pourquoi : retourDe(q, [String(i)]).notes[0])
      return traduction && suite.length >= 30 ? [] : [id + ' ' + i]
    }))).toEqual([])
  })
})

describe('Corrections des leçons N3', () => {
  const n3 = lecons.filter(l => l.niveau === 3)
  it('explique la question sur le dialogue avec la réplique qui y répond', () => {
    expect(n3).toHaveLength(30)
    expect(n3.filter(({ question: q, dialogue }) => !q.repliques?.length || q.repliques.some(n => !dialogue[n]) || q.raisons?.length !== 2
      || nu(q.pourquoi!).length < 60 || q.raisons.some(r => nu(r).length < 50)).map(l => l.id)).toEqual([])
  })
  it('explique l’ordre des morceaux de chaque phrase, à tous les niveaux', () => {
    expect(Object.entries(regles).filter(([, r]) => nu(r.ordre.pourquoi).length < 60).map(([id]) => id)).toEqual([])
  })
})
