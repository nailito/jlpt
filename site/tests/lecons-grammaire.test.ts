import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { alternerRappels } from '../src/logique/blocs'
import { cleGrammaire, creerCalcul, type Rejouer } from '../src/logique/cartes'
import { separerTraduction } from '../src/logique/correction-mot'
import { lireEntree } from '../src/logique/entree'
import { cleLecon, prochaineLecon, type Lecon } from '../src/logique/lecons'
import { composerExercices, formesExpliquees, marquerSueGrammaire, melangerMorceaux, ordreJuste, type ContenuGrammaire } from '../src/logique/lecons-grammaire'
import type { PointGrammaire, Question } from '../src/logique/types'
import { entree, T0 } from './outils'
import { lisible, productionJuste } from '../src/logique/production'

const lire = <T,>(n: string): T => JSON.parse(readFileSync(`public/contenu/${n}.json`, 'utf8'))
const { lecons, regles } = lire<ContenuGrammaire>('lecons-grammaire')
const kanji = lire<Lecon[]>('lecons'), questions = lire<Question[]>('questions'), points = lire<PointGrammaire[]>('grammaire')
const finie = (id: string, t: number) => entree(cleLecon(id), 'termine', t, { typeBloc: id[0] === 'g' ? 'grammaire' : 'nouveaux' })
let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })

describe('leçons de grammaire', () => {
  it('après un échec écrit, change de phrase même sans les indications de lecture', () => {
    const texte = (s: string) => s.replace(/｛([^|]+)\|[^｝]+｝/g, '$1').replace(/[\s。、！？]/g, '')
    for (const lecon of lecons.filter(l => alternerRappels(l.niveau))) {
      for (const id of lecon.regles) {
        const { produire, rappel } = regles[id]
        expect(texte(produire.phrase), id).not.toBe(texte(rappel.phrase))
      }
    }
  })

  it('chaque règle a une leçon et une seule', () => {
    expect(lecons.flatMap((l) => l.regles).sort()).toEqual(points.map((p) => p.id).sort())
  })
  it('chaque sorte avance de son côté, même quand l’autre a servi en dernier', () => {
    const journal = [finie('n5-2', T0), finie('g5-3', T0 + 1), finie('n5-3', T0 + 2)]
    expect(prochaineLecon(lecons, journal)?.id).toBe('g5-4')
    expect(prochaineLecon(kanji, journal)?.id).toBe('n5-4')
    expect(prochaineLecon(kanji, [finie('n5-2', T0), finie('g5-3', T0 + 1)])?.id).toBe('n5-3')
  })
})

describe('exercices', () => {
  it('chaque réponse de pratique et de rappel peut être saisie et validée', () => {
    for (const [id, r] of Object.entries(regles)) {
      for (const exercice of [r.produire, r.rappel]) {
        expect(exercice.reponses.length, id).toBeGreaterThan(0)
        for (const reponse of exercice.reponses) {
          expect(lisible(reponse), id).toBe(true)
          expect(productionJuste(reponse, exercice.reponses), id).toBe(true)
        }
        expect(productionJuste('', exercice.reponses), id).toBe(false)
      }
    }
  })
  it('passe quatre fois par chaque règle, et un tour complet avant le suivant', () => {
    for (const l of lecons) {
      const ex = composerExercices(l, questions)
      expect(ex.length, l.id).toBe(l.regles.length * 4)
      const n = l.regles.length
      for (let t = 0; t < 4; t++) expect(ex.slice(t * n, (t + 1) * n).map((e) => e.regle).sort(), l.id).toEqual([...l.regles].sort())
      const trous = ex.filter((e) => e.type === 'trou').map((e) => e.question)
      expect(new Set(trous).size).toBe(trous.length)
      expect(trous.every((q) => q.type === 'forme' && !q.test)).toBe(true)
    }
  })
  it('accepte l’ordre prévu et les autres ordres justes, pas les autres', () => {
    const ordre = { morceaux: ['あした', '駅で', '会います'], autres: [['駅で', 'あした', '会います']], fr: '', pourquoi: '' }
    expect(ordreJuste(ordre, ['あした', '駅で', '会います'])).toBe(true)
    expect(ordreJuste(ordre, ['駅で', 'あした', '会います'])).toBe(true)
    expect(ordreJuste(ordre, ['会います', 'あした', '駅で'])).toBe(false)
  })
  it('une phrase à écrire est traduite, puis sa règle est expliquée', () => {
    for (const [id, r] of Object.entries(regles)) {
      for (const { pourquoi } of [r.produire, r.rappel]) {
        const { traduction, suite } = separerTraduction(pourquoi)
        expect(traduction, `${id} : ${pourquoi}`).toMatch(/^«\s[^»]+[.!?…]\s»$/)
        expect(suite.replace(/｛(.+?)\|.+?｝/g, '$1').length, `${id} : ${suite}`).toBeGreaterThanOrEqual(60)
      }
    }
  })
  it('« Que dis-tu ? » explique en entier la bonne phrase et chaque mauvais choix', () => {
    for (const [id, { dire }] of Object.entries(regles)) {
      expect(dire.raisons.length, id).toBe(dire.choix.length - 1)
      for (const t of [dire.pourquoi, ...dire.raisons]) expect(t.replace(/｛(.+?)\|.+?｝/g, '$1').length, `${id} : ${t}`).toBeGreaterThanOrEqual(60)
    }
  })
  it('ne propose jamais les morceaux déjà dans un bon ordre', () => {
    for (const r of Object.values(regles)) for (let i = 0; i < 20; i++) expect(ordreJuste(r.ordre, melangerMorceaux(r.ordre))).toBe(false)
  })
})

describe('journal', () => {
  const l = lecons[0]
  it('test réussi : les règles jamais vues seront vérifiées une fois, les autres ne bougent pas', () => {
    const [a, ...reste] = l.regles.map(cleGrammaire)
    const vues = new Map([[a, rejouer(a, [entree(a, 'su', T0)])!]])
    const sues = marquerSueGrammaire(l, vues, crypto.randomUUID())
    expect(sues.map((e) => e.element)).toEqual([cleLecon(l.id), ...reste])
    expect(sues.every((e) => lireEntree({ ...e, id: crypto.randomUUID(), appareil: 'a', date: new Date(T0).toISOString() }))).toBe(true)
  })
  it('une règle vue en leçon revient le lendemain, réussie ou ratée', () => {
    const cle = cleGrammaire(l.regles[0])
    for (const r of ['su', 'rate'] as const) expect(rejouer(cle, [entree(cle, r, T0, { typeBloc: 'grammaire' })])?.etat).toBe('apprise')
  })
})

describe('la règle dans une correction', () => {
  const schemas = (...s: string[]) => ({ construire: s.map((schema) => ({ schema, jp: '', fr: '' })) })
  it('explique chaque nom de forme employé, une seule fois', () => {
    expect(formesExpliquees(schemas('Forme simple + はずだ', 'Forme simple + と')).map((f) => f.split(' :')[0])).toEqual(['Forme simple'])
    expect(formesExpliquees(schemas('Forme en たら + どう', 'Nom + だけ'))).toEqual([])
  })
  it('aucune règle ne nomme une forme sans l’expliquer', () => {
    for (const [id, r] of Object.entries(regles)) if (r.construire.some((c) => /forme (simple|du|en (て|ない|よう|ば))/i.test(c.schema))) expect(formesExpliquees(r), id).not.toEqual([])
  })
})
