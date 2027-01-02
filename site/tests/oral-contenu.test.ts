import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { sansLectures } from '../src/logique/journee'
import n4 from '../src/logique/oral/n4'
import n5 from '../src/logique/oral/n5'
import type { EvaluationOrale } from '../src/logique/oral/types'

const base = 'public/contenu/'
const { lecons }: ContenuGrammaire = JSON.parse(readFileSync(base + 'lecons-grammaire.json', 'utf8'))
const niveaux: [number, EvaluationOrale[]][] = [[4, n4], [5, n5]]
const nu = (t: string) => sansLectures(t).replace(/[\p{P}\s]/gu, '')
const decouverte = new Set(lecons.flatMap(l => l.dialogue.map(r => nu(r.jp))))

describe('Écoutes inédites', () => {
  it('couvre chaque chapitre une seule fois et avec un dialogue distinct', () => {
    for (const [niveau, evaluations] of niveaux) {
      expect(evaluations.map(e => e.id).sort()).toEqual(lecons.filter(l => l.niveau === niveau).map(l => l.id).sort())
    }
    const dialogues = [...n4, ...n5].map(e => e.repliques.map(r => nu(r.jp)).join(''))
    expect(new Set(dialogues).size).toBe(dialogues.length)
  })

  for (const [, evaluations] of niveaux) for (const e of evaluations) {
    it(e.id + ' propose deux questions sur quatre répliques enregistrées', () => {
      expect(statSync(base + 'audio/lecon-oral-' + e.id + '.mp3').size).toBeGreaterThan(5000)
      expect(e.repliques).toHaveLength(4)
      for (const [i, ligne] of e.repliques.entries()) {
        expect(['F', 'M']).toContain(ligne.qui)
        if (i) expect(ligne.qui).not.toBe(e.repliques[i - 1].qui)
        expect(ligne.fr.trim()).not.toBe('')
        expect(ligne.jp).toMatch(/[ぁ-んァ-ン]/u)
        expect(ligne.jp).not.toMatch(/[\r\n]/)
        expect(ligne.jp.replace(/｛[^｛｝|]+\|[ぁ-ゖー]+｝/gu, '')).not.toMatch(/[｛｝|\p{Script=Han}]/u)
        if (nu(ligne.jp).length >= 10) expect(decouverte.has(nu(ligne.jp)), ligne.jp).toBe(false)
      }
      expect(e.questions).toHaveLength(2)
      expect(e.questions[0].demande).not.toEqual(e.questions[1].demande)
      for (const q of e.questions) {
        expect(q.choix).toHaveLength(3)
        expect(new Set(q.choix.map(c => c.trim())).size).toBe(3)
        for (const texte of [q.demande, ...q.choix]) {
          expect(texte.trim()).not.toBe('')
          expect(texte).not.toMatch(/[ぁ-んァ-ン\p{Script=Han}]/u)
        }
        expect([0, 1, 2]).toContain(q.juste)
        expect(q.explication.trim()).not.toBe('')
        expect(q.preuves.length).toBeGreaterThan(0)
        expect(new Set(q.preuves).size).toBe(q.preuves.length)
        for (const i of q.preuves) expect([0, 1, 2, 3]).toContain(i)
      }
    })
  }
})
