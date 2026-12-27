import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Base } from '../src/donnees/base'
import { Progression } from '../src/donnees/progression'
import { choisirBloc, composerBloc, grammaireATrier, phrasesDe, type Contexte } from '../src/logique/blocs'
import { cleGrammaire, cleLire, creerCalcul, type Carte, type Rejouer } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { avisTempsEcoule, chrono, creerExamen, epreuveSuivante, estFinie, noter, ordreChoix, ouvrirEpreuve, pages, PLAN, rappelExamen, rendreCopie, resultatsExamens, texteCommun, tirerExamen, type ExamenEnCours } from '../src/logique/examen'
import { contexteEpreuve, EPREUVES } from '../src/logique/epreuves'
import type { Niveau } from '../src/logique/niveaux'
import { choisirQuestions, choisirTextes, cleQuestion, effets, erreurs, estQuestion } from '../src/logique/questions'
import type { Entree, Question } from '../src/logique/types'
import { entree, JOUR, mots, point, question, T0 } from './outils'

const site: Question[] = JSON.parse(readFileSync('public/contenu/questions.json', 'utf8'))
const parId = new Map(site.map((q) => [q.id, q]))
const NIVEAUX: Niveau[] = [5, 4, 3]
let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })

const vues = (ids: string[], t = T0) => ids.map((id) => entree(cleQuestion(id), 'juste', t, { typeBloc: 'questions' }))
const enEntrees = (l: ReturnType<typeof rendreCopie>, t: number): Entree[] => l.map((x) => entree(x.element, x.resultat, t, x))
/** Passe les trois épreuves, avec le choix donné pour chaque question. */
function passer(x: ExamenEnCours, choix: (q: Question, i: number) => number | undefined, t = T0): { x: ExamenEnCours; journal: Entree[] } {
  const journal: Entree[] = []
  for (const e of EPREUVES) {
    x = ouvrirEpreuve(x, t)
    x.tirage[e].forEach((id, i) => { const c = choix(parId.get(id)!, i); if (c !== undefined) x = { ...x, reponses: { ...x.reponses, [id]: c } } })
    journal.push(...enEntrees(rendreCopie(x, e, parId, new Map(), t + 60_000), t + 60_000))
    x = { ...x, rendues: [...x.rendues, e], fin: null }
    t += 3_600_000
  }
  return { x, journal }
}

describe('tirage d’un examen', () => {
  it.each(NIVEAUX)('suit le plan du N%i, dans l’ordre de l’examen', (niveau) => {
    const t = tirerExamen(site, [], niveau, 'a')
    for (const e of EPREUVES) {
      const l = pages(t[e], parId)
      expect(l.flat().every((q) => q.niveau === niveau && !q.test)).toBe(true)
      const compte = l.reduce<[string, number][]>((r, p) => {
        if (r.at(-1)?.[0] === p[0].type) r.at(-1)![1]++
        else r.push([p[0].type, 1])
        return r
      }, [])
      expect(compte).toEqual(PLAN[niveau][e].exercices)
    }
    const ids = EPREUVES.flatMap((e) => t[e])
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('garde toutes les questions d’un même texte', () => {
    for (const p of pages(tirerExamen(site, [], 3, 'a').grammaire, parId)) if (p[0].groupe) expect(p).toHaveLength(site.filter((q) => q.groupe === p[0].groupe).length)
  })
  it('sert la réserve d’abord : deux examens N3 sans question déjà vue', () => {
    const un = Object.values(tirerExamen(site, [], 3, 'a')).flat()
    const deux = Object.values(tirerExamen(site, vues(un), 3, 'b')).flat()
    expect(deux.filter((id) => un.includes(id))).toEqual([])
    const reserve = site.filter((q) => q.examen && q.niveau === 3).map((q) => q.id)
    expect(reserve.filter((id) => !un.includes(id) && !deux.includes(id))).toEqual([])
    const trois = tirerExamen(site, vues([...un, ...deux]), 3, 'c')
    expect(Object.values(trois).flat().some((id) => parId.get(id)!.examen)).toBe(false)
  })
  it('ne pose pas deux questions seules sur le même mot', () => {
    for (const graine of ['a', 'b', 'c']) for (const niveau of NIVEAUX) {
      const liens = Object.values(tirerExamen(site, [], niveau, graine)).flat().map((id) => parId.get(id)!).filter((q) => !q.groupe && q.lien).map((q) => q.lien)
      expect(new Set(liens).size).toBe(liens.length)
    }
  })
  it('reprend les plus anciennes quand tout a été vu, et laisse les questions douteuses', () => {
    const l = Array.from({ length: 7 }, (_, i) => question(`c${i}`, { niveau: 3, type: 'contexte' }))
    const journal = l.flatMap((q, i) => vues([q.id], T0 - i * JOUR))
    const pool = [...l, ...Array.from({ length: 5 }, (_, i) => question(`n${i}`, { niveau: 3, type: 'contexte' })), question('d', { niveau: 3, type: 'contexte', examen: true })]
    const t = tirerExamen(pool, [...journal, entree('q:d', 'signale', T0)], 3, 'a').vocabulaire
    expect(t).toHaveLength(11)
    expect(t).not.toContain('d')
    expect(t).not.toContain('c0')
  })
})

describe('chrono', () => {
  it('court pendant l’absence et finit à l’heure', () => {
    const x = ouvrirEpreuve(creerExamen(site, [], 3), T0)
    expect(x.fin).toBe(T0 + 30 * 60_000)
    expect(chrono(x.fin!, T0)).toBe('30:00')
    expect(chrono(x.fin!, T0 + 1)).toBe('30:00')
    expect(chrono(x.fin!, x.fin! - 59_500)).toBe('1:00')
    expect(chrono(x.fin!, x.fin! + 5000)).toBe('0:00')
    expect(estFinie(x, x.fin! - 1)).toBe(false)
    expect(estFinie(x, x.fin!)).toBe(true)
    expect(estFinie({ ...x, fin: null }, x.fin!)).toBe(false)
  })
  it('enchaîne les trois épreuves', () => {
    const x = creerExamen(site, [], 4)
    expect(epreuveSuivante(x)).toBe('vocabulaire')
    expect(ouvrirEpreuve({ ...x, rendues: ['vocabulaire'], position: 9 }, T0)).toMatchObject({ position: 0, fin: T0 + 55 * 60_000 })
    expect(epreuveSuivante({ ...x, rendues: [...EPREUVES] })).toBe(null)
  })
})

describe('rappel sur l’accueil', () => {
  const debut = T0
  const ouvert = ouvrirEpreuve(creerExamen(site, [], 4), debut)
  it('nomme l’épreuve ouverte et le temps restant, en minutes entamées', () => {
    expect(rappelExamen(ouvert, debut + 60_000)).toBe('Examen en cours : Vocabulaire et kanji, 24 min')
    expect(rappelExamen(ouvert, debut + 60_001)).toBe('Examen en cours : Vocabulaire et kanji, 24 min')
    expect(rappelExamen(ouvert, debut + 25 * 60_000 - 1)).toBe('Examen en cours : Vocabulaire et kanji, 1 min')
  })
  it('dit quand le temps est écoulé', () => {
    expect(rappelExamen(ouvert, debut + 25 * 60_000)).toBe('Temps écoulé : voir l’examen')
  })
  it('compte les épreuves qui restent', () => {
    expect(rappelExamen({ ...ouvert, fin: null, rendues: ['vocabulaire'] }, debut)).toBe('Examen blanc N4 : il reste 2 épreuves')
    expect(rappelExamen({ ...ouvert, fin: null, rendues: ['vocabulaire', 'grammaire'] }, debut)).toBe('Examen blanc N4 : il reste 1 épreuve')
    expect(rappelExamen({ ...ouvert, livret: '2018-n4', fin: null, rendues: ['vocabulaire'] }, debut)).toBe('Livret officiel N4, 2018 : il reste 2 épreuves')
  })
  it('se tait sans examen, ou quand il est fini', () => {
    expect(rappelExamen(null, debut)).toBe(null)
    expect(rappelExamen({ ...ouvert, fin: null, rendues: [...EPREUVES] }, debut)).toBe(null)
  })
  it('explique une copie rendue par le chrono', () => {
    const ids = ouvert.tirage.vocabulaire
    const avec = (n: number) => ({ ...ouvert, reponses: Object.fromEntries([...ids.slice(0, n), ...ouvert.tirage.grammaire.slice(0, 2)].map((id) => [id, 0])) })
    expect(ids).toHaveLength(28)
    expect(avisTempsEcoule(avec(12), 'vocabulaire')).toBe('Le temps est écoulé. Ta copie de Vocabulaire et kanji a été rendue avec 12 réponses sur 28.')
    expect(avisTempsEcoule(avec(1), 'vocabulaire')).toBe('Le temps est écoulé. Ta copie de Vocabulaire et kanji a été rendue avec 1 réponse sur 28.')
    expect(avisTempsEcoule(avec(0), 'ecoute')).toBe('Le temps est écoulé. Ta copie d’Écoute a été rendue avec 0 réponse sur 28.')
    expect(avisTempsEcoule(avec(0), 'vocabulaire')).toBe('Le temps est écoulé. Ta copie de Vocabulaire et kanji a été rendue avec 0 réponse sur 28.')
  })
})

describe('affichage', () => {
  it('mélange les choix écrits, toujours pareil, et garde l’ordre entendu', () => {
    const q = question('a')
    expect([...ordreChoix(q, 'x')].sort()).toEqual([0, 1, 2, 3])
    expect(ordreChoix(q, 'x')).toEqual(ordreChoix(q, 'x'))
    expect(ordreChoix(question('b', { ordre: [2, 0, 1] }), 'x')).toEqual([2, 0, 1])
    const premiers = site.filter((s) => s.examen && !s.ordre).map((s) => ordreChoix(s, 'x').indexOf(0))
    for (const place of [0, 1, 2, 3]) expect(premiers.filter((p) => p === place).length / premiers.length).toBeGreaterThan(0.15)
  })
  it('numérote tous les trous d’un texte', () => {
    for (const p of pages(site.filter((q) => q.type === 'texte_trous').map((q) => q.id), parId)) {
      const texte = texteCommun(p)!
      expect([...texte.matchAll(/〔(\d)〕/g)].map((m) => Number(m[1]))).toEqual(p.map((_, i) => i + 1))
      // Chaque question a son trou à la place de son numéro.
      p.forEach((q, i) => expect(q.texte!.replace('（　）', `〔${i + 1}〕`)).toBe(texte))
    }
  })
})

describe('copie rendue', () => {
  it('n’écrit que des lignes acceptées par la base en ligne', () => {
    const { journal } = passer(creerExamen(site, [], 3), (_, i) => [0, 1, undefined][i % 3])
    expect(journal.every((e) => lireEntree(e) !== null)).toBe(true)
  })
  it('compte une question sans réponse comme fausse, sans toucher au mot', () => {
    const connu = cleLire('m|m')
    const l = [question('juste', { lien: 'mot:a' }), question('faux', { lien: connu }), question('neuf', { lien: 'mot:c' }), question('prevu', { lien: 'mot:d' }), question('vide', { lien: 'mot:b' })]
    const x: ExamenEnCours = { ...creerExamen([], [], 3), fin: T0 + 10 * 60_000, tirage: { vocabulaire: l.map((q) => q.id), grammaire: [], ecoute: [] }, reponses: { juste: 0, faux: 2, neuf: 1, prevu: 1 } }
    const cartes = new Map([[connu, { etat: 'en_revision' } as Carte], ['mot:d', { etat: 'a_apprendre' } as Carte]])
    const copie = rendreCopie(x, 'vocabulaire', new Map(l.map((q) => [q.id, q])), cartes, T0)
    expect(copie.map((e) => [e.element, e.resultat, e.duree])).toEqual([
      ['q:juste', 'juste', 240_000], ['q:faux', 'faux', 240_000], ['q:neuf', 'faux', 240_000], ['q:prevu', 'faux', 240_000], ['q:vide', 'faux', 0],
      [connu, 'rate', 240_000], ['mot:c', 'a_apprendre', 240_000], [`examen:3:${x.id}:vocabulaire`, 'termine', 0],
    ])
  })
})

describe('résultat', () => {
  it('donne 180 à une copie parfaite et 0 à une copie blanche', () => {
    for (const niveau of NIVEAUX) {
      const parfait = resultatsExamens(site, passer(creerExamen(site, [], niveau), () => 0).journal)
      expect(noter(parfait[0])).toMatchObject({ total: 180, recu: true })
      const blanc = resultatsExamens(site, passer(creerExamen(site, [], niveau), () => undefined).journal)
      expect(noter(blanc[0])).toMatchObject({ total: 0, recu: false })
      expect(blanc[0].copies.flatMap((c) => c.reponses).every((r) => r.vide && !r.juste)).toBe(true)
    }
  })
  it('refuse un total suffisant avec une partie sous le minimum', () => {
    const [r] = resultatsExamens(site, passer(creerExamen(site, [], 3), (q) => (q.type.startsWith('ecoute') ? 1 : 0)).journal)
    const note = noter(r)!
    expect(note.total).toBe(120)
    expect(note.recu).toBe(false)
    expect(note.notes.map((n) => n.nom)).toEqual(['langue', 'lecture', 'ecoute'])
  })
  it('se relit dans l’ordre de l’épreuve, même avec un journal mélangé', () => {
    const { x, journal } = passer(creerExamen(site, [], 4), () => 0)
    const [r] = resultatsExamens(site, [...journal].reverse())
    expect(r.id).toBe(x.id)
    expect(r.copies.map((c) => c.epreuve)).toEqual(EPREUVES)
    for (const c of r.copies) expect(new Set(c.reponses.map((a) => a.question.id))).toEqual(new Set(x.tirage[c.epreuve]))
    expect([...new Set(r.copies[0].reponses.map((a) => a.question.type))]).toEqual(PLAN[4].vocabulaire.exercices.map(([t]) => t))
  })
  it('attend les trois copies, écarte une question signalée et classe les examens', () => {
    const un = passer(creerExamen(site, [], 4), () => 0)
    const deux = passer(creerExamen(site, un.journal, 3), () => 0, T0 + 5 * JOUR)
    expect(resultatsExamens(site, [...un.journal, ...deux.journal]).map((r) => r.niveau)).toEqual([3, 4])
    const debut = un.journal.filter((e) => e.bloc === un.x.blocs.vocabulaire)
    expect(noter(resultatsExamens(site, debut)[0])).toBe(null)
    const q = un.x.tirage.ecoute[0]
    const [r] = resultatsExamens(site, [...un.journal, entree(cleQuestion(q), 'signale', T0 + 9 * JOUR)])
    expect(r.copies[2].reponses).toHaveLength(un.x.tirage.ecoute.length - 1)
  })
  it('ne change pas quand une question est refaite ensuite', () => {
    const { x, journal } = passer(creerExamen(site, [], 4), () => 1)
    const refaites = x.tirage.vocabulaire.map((id) => entree(cleQuestion(id), 'juste', T0 + 9 * JOUR, { typeBloc: 'questions' }))
    expect(noter(resultatsExamens(site, [...journal, ...refaites])[0])!.total).toBe(0)
  })
})

describe('entraînement', () => {
  const contexte = (journal: Entree[] = [], cartes = new Map<string, Carte>()): Contexte =>
    ({ maintenant: new Date(T0 + 40 * JOUR), mots: mots(5), grammaire: [], questions: site, journal, cartes, son: true, audio: true, niveauVise: 3 })

  it('ne pose jamais une question réservée aux examens', () => {
    const cartes = new Map(site.filter((q) => q.lien).map((q) => [q.lien!, { cle: q.lien!, etat: 'en_revision', due: null } as Carte]))
    const reste = site.filter((q) => !q.test)
    const c = { ...contexte([], cartes), questions: reste }
    let journal: Entree[] = []
    for (let i = 0; i < 60; i++) {
      const ctx = { ...c, journal, maintenant: new Date(T0 + i * JOUR) }
      const l = [...choisirQuestions(ctx), ...choisirTextes('lecture', ctx), ...choisirTextes('ecoute', ctx)]
      expect(l.length).toBeGreaterThan(0)
      expect(l.filter((q) => q.examen)).toEqual([])
      journal = [...journal, ...l.map((q) => entree(cleQuestion(q.id), 'juste', T0 + i * JOUR, { typeBloc: q.type.startsWith('ecoute') ? 'ecoute' : q.texte ? 'lecture' : 'questions' }))]
    }
  })
  it('n’utilise pas une phrase réservée dans une leçon ou un tri', () => {
    const q = question('e', { type: 'forme', lien: cleGrammaire('g'), examen: true })
    expect(phrasesDe(cleGrammaire('g'), [q], [])).toEqual([])
    expect(grammaireATrier({ ...contexte(), questions: [q], grammaire: [point('g')] })).toEqual([])
  })
  it('met les fautes de l’examen dans le carnet', () => {
    const { x, journal } = passer(creerExamen(site, [], 3), (_, i) => (i === 0 ? 1 : 0))
    expect(erreurs(site, journal, new Date(T0 + JOUR)).map((e) => e.question.id).sort()).toEqual(EPREUVES.map((e) => x.tirage[e][0]).sort())
  })
  it('n’invente pas de carte ni de bloc à partir de la fin d’une épreuve', () => {
    const { journal } = passer(creerExamen(site, [], 3), () => 0)
    for (const e of EPREUVES) expect(contexteEpreuve(e, contexte(journal)).journal.every((x) => estQuestion(x.element))).toBe(true)
    const c = contexte(journal)
    const bloc = choisirBloc(c)
    expect(bloc && composerBloc(bloc, c).length).toBeGreaterThan(0)
    expect(effets('questions', question('z'), true)).toHaveLength(1)
  })
})

describe('sur l’appareil', () => {
  const ouvrir = (nom: string) => Progression.ouvrir(new Base(nom), rejouer)
  it('garde l’examen commencé et ne rend une copie qu’une fois', async () => {
    const p = await ouvrir('examen-1')
    const x = ouvrirEpreuve(creerExamen(site, [], 3), T0)
    await p.ecrireExamen(x)
    expect(await p.lireExamen()).toEqual(x)
    const suite: ExamenEnCours = { ...x, rendues: ['vocabulaire'], fin: null }
    const copie = rendreCopie(x, 'vocabulaire', parId, new Map(), T0)
    expect(await p.rendreCopie(copie, suite)).toBe(true)
    // Un deuxième onglet resté ouvert sur la même épreuve.
    expect(await p.rendreCopie(copie, suite)).toBe(false)
    expect(p.lire().journal).toHaveLength(copie.length)
    expect(p.lire().cartes.size).toBe(0)
    expect(await p.lireExamen()).toEqual(suite)
  })
  it('oublie l’examen après une remise à zéro ou une déconnexion', async () => {
    const p = await ouvrir('examen-2')
    await p.ecrireExamen(creerExamen(site, [], 3))
    await p.remettreAZero()
    expect(await p.lireExamen()).toBe(null)
    await p.ecrireExamen(creerExamen(site, [], 3, p.lire().reglages.repartirDe))
    expect(await p.lireExamen()).not.toBe(null)
    await p.effacer()
    expect(await p.base.lireMeta('examen')).toBe(undefined)
  })
})
