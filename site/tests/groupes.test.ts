import { readFileSync } from 'node:fs'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import type { Groupe, Groupes } from '../src/logique/parcours/groupes'

// Des groupes propres à ces tests : ils ne dépendent pas du contenu publié.
const { n4, n5 } = vi.hoisted(() => ({
  n4: {
    'g4-14': [
      ['降ってきました', 'ふってきました', 'Il s’est mis à pleuvoir.', '降る → 降って + くる. Ici, てくる indique le début du phénomène.', '雨が'],
      ['おなかがすいてきました', 'おなかがすいてきました', 'Je commence à avoir faim.', 'すく → すいて + くる.'],
    ],
    'g4-1': [['入ってはいけません', 'はいってはいけません', 'il est interdit d’entrer', '入る + てはいけません']],
    'g4-12': [['雨のために', 'あめのために', 'à cause de la pluie', 'Nom + の + ために. Ici, c’est la cause.']],
  } as Groupes,
  n5: {
    'g5-10': [
      ['混んでいました', 'こんでいました', 'était encombrée', '混む → 混んで + いる, au passé poli.', '道が'],
      ['病気だから', 'びょうきだから', 'parce que je suis malade', 'Après un nom, il faut だ avant から.'],
    ],
  } as Groupes,
}))
vi.mock('../src/logique/parcours/groupes-n4.ts', () => ({ default: n4 }))
vi.mock('../src/logique/parcours/groupes-n5.ts', () => ({ default: n5 }))
vi.mock('../src/ecrans/useLecons', () => ({ useSonsParcours: () => ({ contenu: {}, erreur: false, reessayer: () => {} }) }))

const { grouper, groupes } = await import('../src/logique/parcours/groupes')
const { parcoursPour } = await import('../src/logique/parcours/moteur')
const { Ecoute, Mots, Traduction } = await import('../src/ecrans/journee/Ecoute')
const { lecons }: ContenuGrammaire = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8'))

const decouper = (id: string, jp: string) => parcoursPour(id).motsDe(jp)
const reunis = (id: string, mots: string[]) => grouper(id, mots).filter(e => e.groupe).map(e => e.mots.join(''))
const sens = (mots: string[]) => grouper('test', mots).map(e => e.groupe?.[2])

describe('réunir les mots d’une expression', () => {
  beforeEach(() => { groupes.test = [] })
  const donner = (...liste: Groupe[]) => { groupes.test = liste }

  it.each([
    ['g4-14', '雨が降ってきました。', '降ってきました'],
    ['g4-14', 'おなかがすいてきました。', 'おなかがすいてきました'],
    ['g4-12', '雨のために、', '雨のために'],
    ['g5-10', '道が混んでいました。', '混んでいました'],
    ['g5-10', '病気だから、', '病気だから'],
  ])('%s : %s', (id, jp, attendu) => {
    const mots = decouper(id, jp), elements = grouper(id, mots)
    expect(reunis(id, mots)).toEqual([attendu])
    expect(elements.flatMap(e => e.mots)).toEqual(mots)
    expect(elements.find(e => e.groupe)!.mots.length).toBeGreaterThan(1)
  })

  it('ne sort pas de son chapitre et laisse les autres phrases intactes', () => {
    expect(reunis('g4-13', ['雨が', '降って', 'きました'])).toEqual([])
    expect(reunis('g5-1', ['雨', 'の', 'ため', 'に'])).toEqual([])
    expect(reunis('constructor', ['雨'])).toEqual([])
    expect(reunis('g4-14', ['雪が', '降って', 'きました'])).toEqual([])
    expect(grouper('g4-14', [])).toEqual([])
  })
  it('ne coupe jamais un mot', () => {
    donner(['ため', 'ため', 'but', ''], ['のた', 'のた', 'rien', ''])
    expect(sens(['雨', 'のため', 'に'])).toEqual([undefined, undefined, undefined])
  })
  it('préfère le plus long, même déclaré après', () => {
    donner(['降って', 'ふって', 'court', ''], ['降ってきました', 'ふってきました', 'long', ''])
    expect(sens(['降って', 'きました'])).toEqual(['long'])
    expect(sens(['降って', 'います'])).toEqual(['court', undefined])
  })
  it('revient au plus court si le contexte du plus long manque', () => {
    donner(['降ってきました', 'ふってきました', 'long', '', '雨が'], ['降って', 'ふって', 'court', ''])
    expect(sens(['雪が', '降って', 'きました'])).toEqual([undefined, 'court', undefined])
  })
  it('choisit le sens dont le contexte est le plus précis', () => {
    donner(['してきました', 'してきました', 'général', ''], ['してきました', 'してきました', 'courses', '', '買い物を'], ['してきました', 'してきました', 'question', '', '買い物を', 'か'])
    expect(sens(['宿題を', 'して', 'きました'])).toEqual([undefined, 'général'])
    expect(sens(['買い物', 'を', 'して', 'きました', '。'])).toEqual([undefined, undefined, 'courses', undefined])
    expect(sens(['買い物', 'を', 'して', 'きました', 'か', '。'])).toEqual([undefined, undefined, 'question', undefined, undefined])
  })
  it('ne cherche pas le contexte au-delà d’une ponctuation', () => {
    donner(['来ました', 'きました', 'avant', '', '雨が'], ['行き', 'いき', 'après', '', '', 'ます'])
    expect(sens(['雨が', '、', '来ました'])).toEqual([undefined, undefined, undefined])
    expect(sens(['雨が', '」「', '来ました'])).toEqual([undefined, undefined, undefined])
    expect(sens(['行き', '。', 'ます'])).toEqual([undefined, undefined, undefined])
    expect(sens(['「', '行き', 'ます', '」'])).toEqual([undefined, 'après', undefined, undefined])
  })
  it('ignore les espaces sans les retirer du texte', () => {
    donner(['降って きました', 'ふってきました', 'pluie', '', '雨 が', ' ね '])
    const mots = ['雨が', ' ', '降って', '　', 'きました', 'ね']
    expect(grouper('test', mots).flatMap(e => e.mots)).toEqual(mots)
    expect(sens(mots)).toContain('pluie')
  })
  it('réunit chaque passage d’une phrase, l’un après l’autre', () => {
    donner(['見て', 'みて', 'voir', ''], ['見ています', 'みています', 'regarde', ''])
    expect(sens(['見て', 'います', 'と', '見て'])).toEqual(['regarde', undefined, 'voir'])
  })
})

describe('dans la leçon', () => {
  const rendre = (id: string, ...enfants: ReactNode[]) => renderToStaticMarkup(createElement(Ecoute, { page: 2, lecon: lecons.find(l => l.id === id)!, children: enfants[0] }))
  const mots = (id: string, jp: string, etat?: 'juste' | 'faux') => rendre(id, createElement(Mots, { jp, etat }))
  const bulle = (id: string, jp: string, avantReponse: boolean) => rendre(id, createElement(Traduction,
    { ...grouper(id, decouper(id, jp)).find(e => e.groupe)!, avantReponse, fermer: () => {} }))
  const boutons = (html: string) => html.match(/<button/g)?.length ?? 0
  const nu = (html: string) => html.replace(/<rt>.*?<\/rt>/g, '').replace(/<[^>]+>/g, '')

  it('un seul bouton par groupe, avec les lectures de chaque mot et la ponctuation', () => {
    const html = mots('g4-14', '雨が降ってきました。')
    expect(boutons(html)).toBe(2)
    expect(nu(html)).toBe('雨が降ってきました。')
    expect(html).toContain('<rt>あめ</rt>')
    expect(html).toContain('<rt>ふ</rt>')
  })
  it('garde la couleur de chaque mot, puis celle de la correction', () => {
    expect(mots('g4-14', '雨が降ってきました。')).toMatch(/mj-groupe.*<span data-couleur="vert">きました<\/span>/)
    const juste = mots('g4-14', '雨が降ってきました。', 'juste')
    expect(juste).toMatch(/mj-groupe"[^>]*data-etat="juste"/)
    expect(juste).not.toContain('data-couleur')
  })
  it('laisse une réponse fausse et un morceau incomplet mot à mot', () => {
    expect(mots('g4-14', '雨が降ってきました。', 'faux')).not.toContain('mj-groupe')
    expect(mots('g4-14', '雨が降って')).not.toContain('mj-groupe')
    expect(mots('g4-14', '降ってきました。')).not.toContain('mj-groupe')
  })
  it('réunit les mots autour d’un trou après correction et ne surligne que la réponse', () => {
    const html = rendre('g4-1', createElement(Mots, { jp: ['部屋に入って', 'はいけません', '。'], couleur: false }))
    expect(nu(html)).toBe('部屋に入ってはいけません。')
    expect(html).toContain('mj-groupe')
    expect(html.match(/data-etat="juste"/g)).toHaveLength(1)
    expect(html).toContain('<span data-etat="juste">はいけません</span>')
  })
  it('ne change pas la leçon g5-1', () => {
    groupes['g5-1'] = [['七時に', 'しちじに', 'x', 'x']]
    expect(mots('g5-1', '七時に起きます。')).not.toContain('mj-groupe')
    delete groupes['g5-1']
  })
  it('explique l’expression et laisse écouter chaque mot sans contredire le sens', () => {
    const html = bulle('g4-14', '雨が降ってきました。', false)
    for (const s of ['降ってきました', 'ふってきました', 'Il s’est mis à pleuvoir.', 'début du phénomène']) expect(nu(html)).toContain(s)
    expect(html).toContain('aria-label="Écouter 降ってきました"')
    expect(html).toContain('aria-label="Fermer"')
    for (const mot of ['降って', 'きました']) expect(html).toContain(`aria-label="Écouter ${mot}"`)
    expect(html).not.toContain('est venu')
  })
  it('avant la réponse, ne donne que les mots, ni le sens ni le son du groupe', () => {
    const html = bulle('g4-14', '雨が降ってきました。', true)
    for (const s of ['mis à pleuvoir', 'phénomène', 'ふってきました', 'aria-label="Écouter 降ってきました"']) expect(html).not.toContain(s)
    expect(html).toContain('aria-label="Écouter 降って"')
    expect(html).toContain('après ta réponse')
  })
})
