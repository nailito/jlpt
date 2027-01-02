import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { commencer, corriger, ecouter, fichierOral, finie, repondre, type PartieOrale } from '../src/logique/oral/moteur'
import type { EvaluationOrale as Evaluation } from '../src/logique/oral/types'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { parcoursPour, seancesDe } from '../src/logique/parcours/moteur'
import { versionParcours } from '../src/logique/parcours/reprise'
import type { PointGrammaire } from '../src/logique/types'

const { places, grammaire, points } = vi.hoisted(() => {
  const lire = (nom: string) => JSON.parse(process.getBuiltinModule('node:fs').readFileSync('public/contenu/' + nom + '.json', 'utf8'))
  return { places: {} as Record<string, unknown>, grammaire: lire('lecons-grammaire') as ContenuGrammaire,
    points: new Map<string, PointGrammaire>(lire('grammaire').map((p: PointGrammaire) => [p.id, p])) }
})
vi.mock('../src/ecrans/useLecons', () => ({
  ADRESSES: { grammaire: '#/lecons/grammaire' }, lireToutesPlaces: () => places, ecrirePlace: () => {},
  useSonsParcours: () => ({ contenu: {}, erreur: false, reessayer: () => {} }),
  useGrammaire: () => ({ contenu: grammaire, erreur: false }),
}))
vi.mock('../src/ecrans/contexte', () => ({
  useApplication: () => ({ progression: {}, guide: { phase: 'fini' }, grammaireParId: points }),
  useProgression: () => ({ journal: [], reglages: {} }), useAcquis: () => new Set(),
}))
vi.mock('../src/ecrans/Guide', () => ({ Guide: () => null, GuideBravo: () => null }))
vi.mock('../src/ecrans/Regle', () => ({ TouteLaRegle: () => null }))
vi.mock('../src/ecrans/navigation', () => ({ Sortie: () => null, Remplace: () => null, sortirVers: () => {}, useRetour: () => {}, useTitre: () => {} }))
const { default: EvaluationOrale, Correction, Lecteur, Question } = await import('../src/ecrans/journee/EvaluationOrale')
const { default: MaJournee } = await import('../src/ecrans/journee/MaJournee')
const { Ecriture } = await import('../src/ecrans/Ecriture')

const essai: Evaluation = {
  id: 'essai',
  repliques: [
    { qui: 'F', jp: '｛駅|えき｝で｛会|あ｝いますか。', fr: 'On se voit à la gare ?' },
    { qui: 'M', jp: 'いいえ、｛図書館|としょかん｝がいいです。', fr: 'Non, je préfère la bibliothèque.' },
    { qui: 'F', jp: '｛何時|なんじ｝ですか。', fr: 'À quelle heure ?' },
    { qui: 'M', jp: '｛三時|さんじ｝です。', fr: 'À quinze heures.' },
  ],
  questions: [
    { demande: 'Où se retrouvent-ils ?', choix: ['Dans un café', 'Dans un parc', 'Parmi les livres'], juste: 2, preuves: [0, 1], explication: 'EXPLICATION-LIEU' },
    { demande: 'Quand se retrouvent-ils ?', choix: ['En milieu d’après-midi', 'Le matin', 'Le soir'], juste: 0, preuves: [3], explication: 'EXPLICATION-HEURE' },
  ],
}
const jouer = (...choix: (number | null)[]) => choix.reduce<PartieOrale>((p, c, i) => repondre(p, i, c), ecouter(commencer(essai)))
const rendre = (e: ReactElement) => renderToStaticMarkup(createElement(Ecriture, { mode: 'lu', appui: false, children: e }))
const question = (partie: PartieOrale) => rendre(createElement(Question, { partie, repondre: () => {} }))
const correction = (partie: PartieOrale) => rendre(createElement(Correction, { partie, son: null, refaire: () => {}, retour: 'Retour au bilan', fermer: () => {} }))
const nu = (html: string) => html.replace(/<(rt|rp)>.*?<\/\1>/g, '').replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' ')

describe('Test d’écoute : réponses', () => {
  it('ne répond pas avant une écoute entière', () => {
    const p = commencer(essai)
    expect(repondre(p, 0, 2)).toBe(p)
    expect(repondre(p, 0, null)).toBe(p)
    expect(repondre(ecouter(p), 0, 2).reponses).toEqual([2])
  })
  it('garde un ordre tiré une seule fois, avec tous les choix', () => {
    const p = commencer(essai, () => 0)
    expect(p.ordres).toEqual([[1, 2, 0], [1, 2, 0]])
    expect(repondre(repondre(ecouter(p), 0, 1), 1, 1).ordres).toBe(p.ordres)
  })
  it('ignore un double envoi, un choix absent et une réponse en trop', () => {
    const une = jouer(2)
    expect(repondre(une, 0, 2)).toBe(une)
    expect(repondre(une, 1, 7)).toBe(une)
    const deux = jouer(2, 0)
    expect(repondre(deux, 2, 0)).toBe(deux)
  })
  it('ne donne aucun résultat avant la seconde réponse', () => {
    expect(corriger(commencer(essai))).toBeNull()
    expect(corriger(jouer(2))).toBeNull()
    expect(finie(jouer(2, 0))).toBe(true)
  })
  it.each([[[2, 0], 2], [[2, 1], 1], [[null, 0], 1], [[null, null], 0], [[0, 2], 0]] as const)('%j donne %i sur 2', (choix, justes) => {
    expect(corriger(jouer(...choix))!.justes).toBe(justes)
  })
  it('relie chaque réplique aux questions qu’elle prouve', () => {
    expect(corriger(jouer(2, 0))!.repliques.map(r => r.questions)).toEqual([[0], [0], [], [1]])
  })
  it('nomme le fichier du chapitre', () => expect(fichierOral('g5-1')).toBe('lecon-oral-g5-1'))
})

describe('Test d’écoute : avant la correction', () => {
  const fuites = ['EXPLICATION', 'Réplique', 'Bonne réponse', 'Juste', 'Faux', 'data-juste', 'data-etat', 'data-preuve', 'lang="ja"', ...essai.repliques.map(r => r.fr)]
  it.each([['avant l’écoute', commencer(essai)], ['première question', jouer()], ['après une réponse juste', jouer(2)], ['après une réponse fausse', jouer(0)], ['après « Je ne sais pas »', jouer(null)]])('%s : rien ne fuit', (_, p) => {
    const html = question(p)
    for (const f of fuites) expect(html).not.toContain(f)
    expect(html).not.toMatch(/[぀-ヿ㐀-鿿]/)
  })
  it('affiche la même page après une réponse juste, fausse ou absente', () => {
    const ordres = commencer(essai, () => 0).ordres
    const pages = [2, 0, null].map(c => question({ ...jouer(c), ordres }))
    expect(new Set(pages).size).toBe(1)
  })
  it('ne distingue pas les choix, et les bloque avant l’écoute', () => {
    const boutons = question(jouer()).match(/<button[^>]*mj-reponse[^>]*>/g)!
    expect(boutons).toHaveLength(3)
    expect(new Set(boutons).size).toBe(1)
    expect(question(commencer(essai)).match(/<button[^>]*>/g)!.every(b => b.includes('disabled'))).toBe(true)
  })
  it('ne rend aucune correction sur une partie inachevée', () => expect(correction(jouer(2))).toBe(''))
  it('ouvre le test sans contenu du dialogue, et prévient quand il manque', () => {
    const ouvrir = (id: string) => renderToStaticMarkup(createElement(EvaluationOrale, { id, retour: 'Retour', fermer: () => {}, evaluations: [essai] }))
    for (const f of fuites) expect(ouvrir('essai')).not.toContain(f)
    expect(ouvrir('essai')).toContain('VOICEVOX Nemo')
    expect(ouvrir('absent')).toContain('pas encore disponible')
  })
  it('propose de réessayer quand le son échoue', () => {
    const html = renderToStaticMarkup(createElement(Lecteur, { etat: 'erreur', jouer: () => {}, pause: () => {}, reessayer: () => {}, ecoute: false }))
    expect(html).toContain('role="alert"')
    expect(html).toContain('Réessayer')
  })
})

describe('Test d’écoute : correction', () => {
  it('montre score, réponses, explications, dialogue lu et traduit, preuves', () => {
    const html = correction(jouer(0, null)), vu = nu(html)
    for (const t of ['0 sur 2', 'Dans un café', 'Parmi les livres', 'Je ne sais pas', 'Sans réponse', 'En milieu d’après-midi', 'EXPLICATION-LIEU', 'EXPLICATION-HEURE',
      'À entendre dans les répliques 1 et 2.', 'À entendre dans la réplique 4.', 'Réponse à la question 2', 'Refaire le test', 'Retour au bilan']) expect(vu).toContain(t)
    for (const r of essai.repliques) expect(vu).toContain(r.fr)
    expect(html).toContain('<rt>としょかん</rt>')
    expect(html.match(/data-preuve/g)).toHaveLength(3)
  })
  it('ne répète pas la bonne réponse quand elle est donnée', () => {
    const vu = nu(correction(jouer(2, 0)))
    expect(vu).toContain('2 sur 2')
    expect(vu).not.toContain('Bonne réponse')
  })
})

describe('Test d’écoute : entrées dans le chapitre', () => {
  const { lecons } = grammaire
  const afficher = (id: string, action: string, page?: number, reponses = {}) => {
    for (const cle of Object.keys(places)) delete places[cle]
    const seance = seancesDe(id).at(-1)
    if (page) for (const cle of [id, seance?.cle ?? id]) places[cle] = { bloc: 'b', date: '2026-12-31T00:00:00Z', etape: page - 1, parcours: versionParcours(id), detail: { page, rang: 0, reponses } }
    return renderToStaticMarkup(createElement(MaJournee, { lecon: lecons.find(l => l.id === id)!, lecons, action, debut: action === 'suivre' ? String(seance?.numero ?? 'debut') : undefined }))
  }
  const entree = 'Tester mon écoute'
  it.each(lecons.filter(l => l.niveau === 4 || l.niveau === 5).map(l => l.id))('%s : depuis le résumé et la compréhension corrigée, jamais avant', id => {
    expect(afficher(id, '')).toContain(`href="#/lecon/${id}/oral"`)
    const p = parcoursPour(id), page = p.titres.length - 3
    expect(afficher(id, 'suivre', page - 1)).not.toContain(entree)
    expect(afficher(id, 'suivre', page)).not.toContain(entree)
    const reponses: Record<string, string[]> = {}
    for (let x; (x = p.fileJournee(page, reponses)[p.aRepondre(page, reponses)]);) reponses[x.id] = x.question.type === 'choix' ? [String(x.question.juste)] : []
    expect(afficher(id, 'suivre', page, reponses)).toContain(entree)
  })
})
