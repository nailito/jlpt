import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { avancer, bilan, commencer, completer, finie, phrasesJustes, repondre, repondue, tirerMelange, type Partie } from '../src/logique/consolidations/moteur'
import type { CasConsolidation, OptionConsolidation, SerieConsolidation } from '../src/logique/consolidations/types'

// Seulement des exemples propres à ces tests : ils ne dépendent pas des séries publiées.
vi.mock('../src/logique/consolidations/n4', () => ({ default: [] }))
vi.mock('../src/logique/consolidations/n5', () => ({ default: [] }))
vi.mock('../src/ecrans/contexte', () => ({
  pluriel: (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`,
  // Rien n’est lu ni écrit dans la progression.
  useApplication: () => ({}), useProgression: () => { throw Error('hors progression') },
}))
const { default: Consolidations, Fin, Question } = await import('../src/ecrans/Consolidations')

const cas = (id: string): CasConsolidation => ({
  id, situation: `Situation ${id}.`, phrase: '｛雨|あめ｝が（　）、｛行|い｝きます。', traduction: `Traduction ${id}.`, explication: `Explication ${id}.`,
  choix: [
    { texte: '｛降|ふ｝っても', juste: true, retour: 'Retour un.' }, { texte: '｛降|ふ｝るけど', juste: true, retour: 'Retour deux.' },
    { texte: '｛降|ふ｝るから', juste: false, retour: 'Retour trois.' }, { texte: '｛降|ふ｝るなら', juste: false, retour: 'Retour quatre.' },
  ],
})
const serie = (id: string, niveau: 4 | 5, n = 4): SerieConsolidation => ({ id, niveau, titre: `Titre ${id}`, questions: Array.from({ length: n }, (_, i) => cas(`${id}-${i}`)) })
/** Un hasard toujours pareil. */
const graine = (x = 7) => () => (x = (x * 16807) % 2147483647) / 2147483647
const bon = (p: Partie, n = 0) => p.file[p.rang].choix.filter((c) => c.juste)[n]
const mauvais = (p: Partie) => p.file[p.rang].choix.find((c) => !c.juste)!
const jouer = (p: Partie, c: OptionConsolidation | null) => avancer(repondre(p, c))
const nu = (html: string) => html.replace(/<(rt|rp)>.*?<\/\1>/g, '').replace(/<[^>]+>/g, '')

describe('une série', () => {
  const questions = serie('a', 4).questions

  it('mélange les choix une fois, sans les changer ensuite ni toucher aux données', () => {
    const avant = JSON.stringify(questions)
    const p = commencer(questions, graine())
    expect(p.file.some((q) => q.choix[0] !== q.cas.choix[0])).toBe(true)
    for (const q of p.file) expect(new Set(q.choix)).toEqual(new Set(q.cas.choix))
    const ratee = repondre(p, mauvais(p))
    expect(ratee.file[0].choix).toBe(p.file[0].choix)
    expect(ratee.file[4].choix).toBe(p.file[0].choix)
    expect(JSON.stringify(questions)).toBe(avant)
  })
  it('accepte chacune des réponses justes, sans reprise', () => {
    for (const n of [0, 1]) {
      let p = commencer(questions, graine())
      while (!finie(p)) p = jouer(p, bon(p, n))
      expect(p.file).toHaveLength(4)
      expect(bilan(p)).toEqual({ premier: { justes: 4, total: 4 }, reprise: { justes: 0, total: 0 } })
    }
  })
  it('reprend seulement les erreurs, à la fin, sans changer le score du premier essai', () => {
    let p = commencer(questions, graine())
    p = jouer(p, bon(p))
    p = jouer(p, mauvais(p))
    p = jouer(p, bon(p))
    p = jouer(p, null)
    expect(finie(p)).toBe(false)
    expect(p.file.slice(4).map((q) => [q.cas.id, q.reprise])).toEqual([['a-1', true], ['a-3', true]])
    p = jouer(p, bon(p))
    p = jouer(p, mauvais(p))
    // Une reprise ratée ne revient pas encore.
    expect(finie(p)).toBe(true)
    expect(bilan(p)).toEqual({ premier: { justes: 2, total: 4 }, reprise: { justes: 1, total: 2 } })
  })
  it('garde la première réponse, et n’avance pas sans réponse', () => {
    const p = commencer(questions, graine())
    expect(avancer(p)).toBe(p)
    const q = repondre(p, mauvais(p))
    expect(repondue(q)).toBe(true)
    expect(repondre(q, bon(q))).toBe(q)
    const vide = commencer([])
    expect(finie(vide)).toBe(true)
    expect(repondre(vide, null)).toBe(vide)
  })
})

describe('la série mélangée', () => {
  it('prend quatre questions différentes, d’abord dans des séries différentes', () => {
    for (let i = 1; i < 30; i++) {
      const tirees = tirerMelange(['a', 'b', 'c', 'd', 'e'].map((id) => serie(id, 5)), graine(i)).map((c) => c.id)
      expect(new Set(tirees.map((id) => id[0])).size).toBe(4)
      const deux = tirerMelange([serie('a', 5, 1), serie('b', 5)], graine(i)).map((c) => c.id)
      expect(new Set(deux).size).toBe(4)
      expect(deux).toContain('a-0')
    }
    expect(tirerMelange([])).toEqual([])
  })
})

it('complète la phrase, celle qui a été choisie en premier', () => {
  const p = commencer(serie('a', 4).questions, graine()), posee = p.file[0]
  expect(completer('a（　）b', '$&')).toBe('a$&b')
  for (const n of [0, 1]) {
    const phrases = phrasesJustes(posee, bon(p, n))
    expect(phrases).toHaveLength(2)
    expect(phrases[0]).toContain(bon(p, n).texte)
  }
  expect(phrasesJustes(posee, mauvais(p))).toHaveLength(2)
  expect(phrasesJustes(posee, null).join()).not.toContain('（　）')
})

describe('à l’écran', () => {
  const rien = () => {}
  const question = (partie: Partie) => renderToStaticMarkup(createElement(Question, { titre: 'Un titre', partie, quitter: rien, repondre: rien, continuer: rien }))
  const liste = (niveau: 4 | 5, series: SerieConsolidation[]) => renderToStaticMarkup(createElement(Consolidations, { niveau, series, fermer: rien }))

  it('propose les séries du niveau choisi, et le mélange s’il y a assez de questions', () => {
    const html = liste(4, [serie('quatre', 4), serie('cinq', 5)])
    expect(html).toContain('Titre quatre')
    expect(html).not.toContain('Titre cinq')
    expect(html).toContain('Situations mélangées')
    expect(html).toMatch(/aria-pressed="true">N4/)
    expect(liste(5, [serie('cinq', 5, 3)])).not.toContain('Situations mélangées')
    expect(liste(5, [])).toContain('Aucune situation')
  })
  it('ne révèle rien avant la réponse', () => {
    const p = commencer(serie('a', 4).questions, graine()), html = question(p)
    for (const s of ['Retour ', 'Traduction', 'Explication', 'data-etat="juste"', 'data-etat="faux"', 'data-role="correction"', 'Continuer', 'a-0<']) expect(html).not.toContain(s)
    expect(html).toContain('Situation a-0.')
    expect(html).toContain('Je ne sais pas')
    expect(html).toContain('Question 1 sur 4')
    // Toutes les lectures se voient, sans bouton qui écrirait dans le journal.
    expect(html).toContain('<rt>ふ</rt>')
    expect(html).not.toContain('mot-connu')
  })
  it('corrige une erreur avec son retour et toutes les phrases justes', () => {
    const p = commencer(serie('a', 4).questions, graine()), choisi = mauvais(p), html = question(repondre(p, choisi))
    expect(html).toContain(choisi.retour)
    for (const c of p.file[0].choix.filter((c) => c !== choisi)) expect(html).not.toContain(c.retour)
    for (const jp of ['雨が降っても、行きます。', '雨が降るけど、行きます。']) expect(nu(html)).toContain(jp)
    for (const s of ['Les phrases justes', 'Traduction a-0.', 'Explication a-0.', 'Faux']) expect(html).toContain(s)
    expect(html.match(/data-etat="juste"/g)).toHaveLength(2)
    expect(html.match(/data-etat="faux"/g)).toHaveLength(1)
    expect(html).not.toContain('Je ne sais pas')
  })
  it('valide une réponse juste et montre l’autre', () => {
    const p = commencer(serie('a', 4).questions, graine()), html = question(repondre(p, bon(p, 1)))
    expect(html).toContain('data-verdict="juste"')
    expect(html).toContain('Juste aussi')
    for (const jp of ['雨が降っても、行きます。', '雨が降るけど、行きます。']) expect(nu(html).split(jp)).toHaveLength(2)
    expect(html).toContain(bon(p, 1).retour)
    expect(html).not.toMatch(/data-etat="faux"/)
  })
  it('corrige « Je ne sais pas » sans réponse attribuée', () => {
    const html = question(repondre(commencer(serie('a', 4).questions, graine()), null))
    expect(html).toContain('Sans réponse')
    expect(html).not.toContain('Ta réponse')
    expect(html).not.toContain('Juste aussi')
    expect(html).toContain('Bonne réponse')
    expect(nu(html).indexOf('雨が降っても、行きます。')).toBeLessThan(nu(html).indexOf('雨が降るけど、行きます。'))
    expect(html).toContain('Les phrases justes')
  })
  it('annonce la reprise, puis le score du premier essai', () => {
    let p = commencer(serie('a', 4).questions, graine())
    p = jouer(p, null)
    for (let i = 0; i < 3; i++) p = jouer(p, bon(p))
    expect(question(p)).toContain('Reprise 1 sur 1')
    expect(question(p)).not.toContain('Traduction')
    p = jouer(p, bon(p))
    const html = renderToStaticMarkup(createElement(Fin, { titre: 'Un titre', partie: p, quitter: rien, recommencer: rien }))
    expect(html).toContain('3 sur 4 du premier coup')
    expect(html).toContain('1 bonne réponse sur 1')
    expect(html).toContain('Recommencer')
  })
})
