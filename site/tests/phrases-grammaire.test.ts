import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { phrasesGrammaire } from '../scripts/phrases-grammaire'
import { phrasesDe } from '../src/logique/blocs'
import { cleGrammaire } from '../src/logique/cartes'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { parcoursPour } from '../src/logique/parcours/moteur'
import type { PointGrammaire, Question } from '../src/logique/types'

const site = fileURLToPath(new URL('..', import.meta.url))
const lire = <T>(nom: string): T => JSON.parse(readFileSync(`${site}public/contenu/${nom}.json`, 'utf8')) as T
const { lecons, regles } = lire<ContenuGrammaire>('lecons-grammaire')
const questions = lire<Question[]>('questions')
const sortie = phrasesGrammaire()
const nu = (s: string) => s.replace(/｛([^|｝]+)\|[^｝]*｝/g, '$1').replace(/\s/g, '')
const trous = (s: string) => s.split('（　）').length - 1

describe('les phrases des révisions', () => {
  it('sont exactement celles que phrasesDe propose pour chaque règle', () => {
    const attendues = lire<PointGrammaire[]>('grammaire').flatMap((g) => phrasesDe(cleGrammaire(g.id), questions))
    expect(attendues).toHaveLength(704)
    expect(sortie.revisions).toEqual(Object.fromEntries(attendues.map((q) => [q.id, q.phrase])))
  })

  it('écartent les tests de niveau et les examens', () => {
    for (const q of questions) if (q.test || q.examen) expect(sortie.revisions).not.toHaveProperty([q.id])
  })

  it('gardent leur trou et leurs lectures', () => {
    for (const [id, p] of Object.entries(sortie.revisions)) expect(trous(p), id).toBe(1)
    expect(sortie.revisions['forme:wa-desu:0']).toBe('｛私|わたし｝（　）｛学生|がくせい｝です。')
  })
})

describe('les phrases des leçons', () => {
  it('suivent les 72 chapitres dans l’ordre, avec leur dialogue entier', () => {
    expect(Object.keys(sortie.lecons)).toEqual(lecons.map((l) => l.id))
    expect([5, 4, 3].map((n) => lecons.filter((l) => l.niveau === n).length)).toEqual([19, 23, 30])
    for (const l of lecons) expect(sortie.lecons[l.id].dialogue, l.id).toEqual(l.dialogue.map((r) => r.jp))
  })

  it('reprennent tous les exemples des parcours N5 et N4, Ma journée comprise, et rien d’autre', () => {
    for (const l of lecons.filter((x) => x.niveau > 3)) {
      const vus = Object.values(parcoursPour(l.id).exemples).flat().map((e) => e.jp)
      expect(sortie.lecons[l.id].exemples.map(nu), l.id).toEqual([...new Set(vus.map(nu))])
    }
    expect(sortie.lecons['g5-1'].exemples.slice(0, 3)).toEqual(['パンを｛食|た｝べます。', '｛公園|こうえん｝を｛歩|ある｝きます。', '｛公園|こうえん｝を｛出|で｝ます。'])
  })

  it('donnent au N3 les expressions puis les exemples des fiches, sans la phrase fausse du piège', () => {
    for (const l of lecons.filter((x) => x.niveau === 3)) {
      const { exemples } = sortie.lecons[l.id], cles = exemples.map(nu)
      expect(exemples[0], l.id).toBe(l.expressions[0].jp)
      const attendus = [...l.expressions.map((e) => e.jp), ...l.regles.flatMap((r) => [...regles[r].construire.map((c) => c.jp), regles[r].piege.juste])].map(nu)
      expect(cles, l.id).toEqual([...new Set(attendus)])
      for (const r of l.regles) expect(cles, r).not.toContain(nu(regles[r].piege.faux))
    }
  })

  it('ne se répètent pas dans un chapitre et ne contiennent aucun trou', () => {
    for (const [id, { dialogue, exemples }] of Object.entries(sortie.lecons)) {
      expect(exemples.length, id).toBeGreaterThan(0)
      expect(new Set(exemples.map(nu)).size, id).toBe(exemples.length)
      for (const p of [...dialogue, ...exemples]) expect(p, id).not.toMatch(/（　）|[[\]*~]/)
    }
  })
})

it('les phrases à écrire couvrent les 176 règles, sans la réponse', () => {
  expect(new Set(Object.keys(sortie.ecrits))).toEqual(new Set(Object.keys(regles)))
  expect(Object.keys(sortie.ecrits)).toHaveLength(176)
  for (const [id, { rappel, produire }] of Object.entries(sortie.ecrits)) {
    expect([rappel, produire], id).toEqual([regles[id].rappel.phrase, regles[id].produire.phrase])
    expect([trous(rappel), trous(produire)], id).toEqual([1, 1])
  }
})

it('se lance avec Node seul et donne le même résultat', () => {
  const code = "import {phrasesGrammaire} from './scripts/phrases-grammaire.ts'; console.log(JSON.stringify(phrasesGrammaire()))"
  const texte = execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: site, encoding: 'utf8', maxBuffer: 1e8 })
  expect(JSON.parse(texte)).toEqual(sortie)
})

it('couvre aussi les phrases décomposées dans la fiche de chaque règle N3', () => {
  const sansPonctuation = (s: string) => nu(s).replace(/[。、「」？！]/g, '')
  for (const l of lecons.filter(l => l.niveau === 3)) {
    const { dialogue, exemples } = sortie.lecons[l.id]
    const textes = [...dialogue, ...exemples].map(sansPonctuation)
    for (const id of l.regles) {
      const phrase = sansPonctuation(regles[id].observer.map(m => m.jp).join(''))
      expect(textes.some(t => t.includes(phrase)), id).toBe(true)
    }
  }
})
