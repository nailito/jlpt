import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { sansLectures, solution } from '../src/logique/journee'
import { grouper, groupes } from '../src/logique/parcours/groupes'
import { parcoursPour } from '../src/logique/parcours/moteur'
import { Ecoute, Mots, Traduction } from '../src/ecrans/journee/Ecoute'

vi.mock('../src/ecrans/useLecons', () => ({
  useSonsParcours: () => ({ contenu: {}, erreur: false, reessayer: () => {} }),
}))
const lire = (f: string) => JSON.parse(readFileSync('public/contenu/' + f, 'utf8'))
const { lecons }: ContenuGrammaire = lire('lecons-grammaire.json')
const index: Record<string, string[]> = lire('sons-parcours.json')

function dans(id: string, jp: string) {
  return jp.split(/(?<=[。、])/).flatMap(s => grouper(id, parcoursPour(id).motsDe(s))).flatMap(g => g.groupe ? [g.groupe] : [])
}

describe('Traductions dans la phrase', () => {
  it.each([
    ['g4-11', '歩きながら聞いたらいいですよ。', '聞いたらいいです', /écouter/],
    ['g4-11', '先生に聞いたらいいですよ。', '聞いたらいいです', /demander/],
    ['g4-14', '雨が降るそうです。', '降るそうです', /pleuvoir/],
    ['g4-14', '天気予報によると夜から雪が降るそうです。', '降るそうです', /neiger/],
    ['g4-14', '天気予報によると雪が夜から降るそうです。', '降るそうです', /neiger/],
    ['g4-23', '明日三時にうかがってもよろしいですか。', 'うかがってもよろしい', /passer vous voir/],
    ['g4-23', 'お名前をうかがってもよろしいですか。', 'うかがってもよろしい', /demander/],
    ['g4-14', '雨が降ってきました。', '降ってきました', /pleu|pluie/i],
    ['g4-14', 'おなかがすいてきました。', 'すいてきました', /faim/i],
    ['g4-12', '雨のために、試合は中止です。', '雨のために', /cause|raison/i],
    ['g5-10', '道が混んでいましたから、バスが遅れました。', '混んでいました', /encombr|embouteill|bouch/i],
    ['g5-10', '病気だから、休みます。', '病気だから', /parce que|comme|puisque/i],
  ] as const)('%s permet de toucher le groupe entier dans %s', (id, jp, forme, sens) => {
    const groupe = dans(id, jp).find(([s]) => s === forme)
    expect(groupe?.[2]).toMatch(sens)
    const lecon = lecons.find(l => l.id === id)!
    const html = renderToStaticMarkup(createElement(Ecoute, { page: 2, lecon, children: createElement(Mots, { jp }) }))
    const boutons = [...html.matchAll(/<button\b[^>]*>(.*?)<\/button>/g)]
    const japonais = boutons.map(m => m[1].replace(/<rt>.*?<\/rt>|<[^>]*>/g, ''))
    expect(japonais).toContain(forme)
    expect(html.includes('<rt>')).toBe(/\p{Script=Han}/u.test(jp))
    expect(html).not.toContain('role="dialog"')
  })

  it('choisit le sens de 母に selon la direction du cadeau', () => {
    const sens = (jp: string) => dans('g5-12', jp).find(([s]) => s === '母に')?.[2]
    expect(sens('母に時計をもらいました。')).toBe('de ma mère')
    expect(sens('母に花をあげます。')).toBe('à ma mère')
  })

  it('montre le changement de lecture de 来る à 来て dans la demande polie', () => {
    const lecon = lecons.find(l => l.id === 'g5-18')!
    const mots = parcoursPour(lecon.id).motsDe('早く来てください。')
    const bloc = grouper(lecon.id, mots).find(e => e.groupe?.[0] === '来てください')!
    const html = renderToStaticMarkup(createElement(Ecoute, { page: 2, lecon, children: createElement(Traduction,
      { ...bloc, avantReponse: false, fermer: () => {} }) }))
    expect(html).toContain('<ruby>来<rt>く</rt></ruby>る')
    expect(html).toContain('<ruby>来<rt>き</rt></ruby>て')
    expect(html).not.toContain('｛')
  })

  it('distingue la cause, le but et le bénéficiaire dans le même chapitre', () => {
    for (const jp of ['日本で働くために、日本語を勉強しています。', '家族のために、働いています。']) {
      const groupe = dans('g4-12', jp).find(([s]) => s.includes('ため'))
      expect(groupe?.[2]).toMatch(/pour|afin/i)
      expect(groupe?.[2]).not.toMatch(/pluie|à cause/i)
    }
  })

  it('ne transforme pas un connecteur isolé en justification et ne franchit pas un trou', () => {
    expect(dans('g5-10', 'だから、').some(([s]) => s === '病気だから')).toBe(false)
    expect(dans('g4-14', 'きました。').some(([s]) => s === '降ってきました')).toBe(false)
    expect(dans('g4-14', '降って、きました。').some(([s]) => s === '降ってきました')).toBe(false)
  })

  it('chaque groupe est rencontré, expliqué et enregistré dans la bonne leçon', () => {
    const banques = new Map<string, Record<string, [string, string]>>()
    for (const [id, liste] of Object.entries(groupes)) {
      const p = parcoursPour(id), lecon = lecons.find(l => l.id === id)!
      const textes = [
        ...lecon.dialogue.map(d => sansLectures(d.jp)),
        ...Object.values(p.exemples).flat().map(e => e.jp),
        ...p.exercices.flatMap(x => [x.question, x.reprise]).flatMap(q =>
          q ? [solution(q), ...(q.type === 'construire' ? q.variantes : [])] : []),
      ]
      const rencontres = new Set(textes.flatMap(jp => dans(id, jp)).map(g => JSON.stringify(g)))
      const sons = index[id].map(f => {
        if (!banques.has(f)) banques.set(f, lire('sons-parcours/' + f))
        return banques.get(f)!
      })
      for (const g of liste) {
        const [mot, lecture, sens, explication] = g, nom = id + ' ' + mot
        expect(rencontres.has(JSON.stringify(g)), nom).toBe(true)
        expect(lecture, nom).toMatch(/^[ぁ-ゖー]+$/)
        expect(sens.trim(), nom).not.toBe('')
        expect(explication.trim(), nom).not.toBe('')
        expect(sons.some(b => b[mot]?.[1].length > 1000), nom).toBe(true)
        const html = renderToStaticMarkup(createElement(Ecoute, { page: 2, lecon, children: createElement(Traduction,
          { mots: p.motsDe(mot), groupe: g, avantReponse: false, fermer: () => {} }) }))
        expect(html, nom).not.toMatch(/[｛｝]/)
        expect(html, nom).toContain('aria-label="Écouter ' + mot + '"')
      }
    }
  })
})
