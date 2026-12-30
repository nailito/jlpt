import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { creerCalcul, cleLire, type Rejouer } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { blocsParJour } from '../src/logique/jours'
import { cleLecon, composerCartes, composerQuiz, etatsLecons, marquerSues, motsDe, prochaineLecon, type Lecon } from '../src/logique/lecons'
import { seConfondent } from '../src/logique/proches'
import type { Entree, Mot, Resultat } from '../src/logique/types'
import { entree, T0 } from './outils'

const lire = <T,>(n: string): T => JSON.parse(readFileSync(`public/contenu/${n}.json`, 'utf8'))
const lecons = lire<Lecon[]>('lecons'), mots = lire<Mot[]>('mots')
const parId = new Map(mots.map((m) => [m.id, m]))
const marque = (id: string, resultat: Resultat, t: number) => entree(cleLecon(id), resultat, t, { typeBloc: 'nouveaux' })
let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })

describe('avancement', () => {
  it('commence par la première leçon', () => expect(prochaineLecon(lecons, [])?.id).toBe('n5-1'))
  it('continue après la dernière faite, même si on a commencé au milieu', () => {
    expect(prochaineLecon(lecons, [marque('n4-3', 'termine', T0)])?.id).toBe('n4-4')
    expect(prochaineLecon(lecons, [marque('n4-3', 'termine', T0), marque('n4-4', 'connu', T0 - 9)])?.id).toBe('n4-5')
  })
  it('revient aux leçons sautées une fois la fin atteinte, puis s’arrête', () => {
    expect(prochaineLecon(lecons, [marque(lecons.at(-1)!.id, 'termine', T0)])?.id).toBe('n5-1')
    expect(prochaineLecon(lecons, lecons.map((l) => marque(l.id, 'termine', T0)))).toBeNull()
  })
  it('passe au N4 quand tout le N5 est déclaré su, et y revient si on annule', () => {
    const n5 = lecons.filter((l) => l.niveau === 5)
    const journal = marquerSues(n5, new Map(), 'b').map((e) => ({ ...e, id: e.element, appareil: 'a', date: new Date(T0).toISOString() }))
    expect(prochaineLecon(lecons, journal)?.id).toBe('n4-1')
    expect(etatsLecons([...journal, marque('n5-2', 'a_apprendre', T0 + 5)]).has('n5-2')).toBe(false)
  })
  it('propose d’abord un niveau qui n’est pas acquis', () => {
    expect(prochaineLecon(lecons, [], 5)?.id).toBe('n4-1')
    expect(prochaineLecon(lecons, [], 4)?.id).toBe('n3-1')
    expect(prochaineLecon(lecons, lecons.filter((l) => l.niveau < 5).map((l) => marque(l.id, 'termine', T0)), 5)?.id).toBe('n5-1')
  })
  it('garde « faite » même si la leçon a aussi été déclarée sue ou annulée', () => {
    expect(etatsLecons([marque('n5-1', 'termine', T0), marque('n5-1', 'connu', T0 + 1), marque('n5-1', 'a_apprendre', T0 + 2)]).get('n5-1')).toBe('faite')
  })
})

describe('journal', () => {
  it('accepte une leçon finie, sue ou annulée, et rien d’autre', () => {
    const e = (resultat: Resultat) => lireEntree(marque('n5-1', resultat, T0))
    expect((['termine', 'connu', 'a_apprendre'] as const).every(e)).toBe(true)
    expect((['su', 'rate', 'juste', 'signale'] as const).some(e)).toBe(false)
  })
  it('compte une leçon finie comme un bloc, pas une leçon déjà sue', () => {
    expect([...blocsParJour([marque('n5-1', 'termine', T0)]).values()]).toEqual([1])
    expect(blocsParJour([marque('n5-1', 'connu', T0)]).size).toBe(0)
  })
  it('déclare connus les mots jamais vus, sans toucher aux autres', () => {
    const l = lecons.find((x) => x.id === 'n5-4')!, [a, ...reste] = motsDe(l).map(cleLire)
    const vus = new Map([[a, rejouer(a, [entree(a, 'su', T0)])!]])
    expect(marquerSues([l], vus, 'b').map((e) => e.element)).toEqual([cleLecon(l.id), ...reste])
    expect(marquerSues([l], vus, 'b').every((e) => lireEntree({ ...e, id: crypto.randomUUID(), bloc: crypto.randomUUID(), appareil: 'a', date: new Date(T0).toISOString() }))).toBe(true)
  })
  it('un mot appris en leçon revient le lendemain, un mot déjà suivi ne bouge pas', () => {
    const cle = cleLire('水|みず'), lecon = (t: number): Entree => entree(cle, 'su', t, { typeBloc: 'nouveaux' })
    expect(rejouer(cle, [lecon(T0)])?.etat).toBe('apprise')
    const suivi = [entree(cle, 'su', T0), entree(cle, 'su', T0 + 9e8)]
    expect(rejouer(cle, [...suivi, lecon(T0 + 10e8)])).toEqual(rejouer(cle, suivi))
  })
})

describe('contenu de chaque leçon', () => {
  it('montre tous les kanji et tous les mots en flashcards', () => {
    for (const l of lecons) expect(composerCartes(l, parId), l.id).toHaveLength(l.kanji.length + motsDe(l).length)
  })
  it('a un quiz d’au moins 4 questions, avec 4 choix différents et une seule bonne réponse', { timeout: 60_000 }, () => {
    for (const l of lecons) for (const vise of [5, 4, 3, 3] as const) {
      const quiz = composerQuiz(l, lecons, parId, vise)
      expect(quiz.length, l.id).toBeGreaterThanOrEqual(4)
      for (const { type, mot, choix } of quiz) {
        const ou = `${l.id} ${type} ${mot.id} ${choix}`
        expect(new Set(choix).size, ou).toBe(4)
        const jumeaux = mots.filter((m) => m.ecriture === mot.ecriture)
        if (type === 'lecture') expect(choix.slice(1).some((c) => jumeaux.some((m) => m.lecture === c)), ou).toBe(false)
        if (type === 'ecriture') expect(choix.slice(1).some((c) => mots.some((m) => m.ecriture === c && m.lecture === mot.lecture)), ou).toBe(false)
        // « quatre » et « quatre (4) », « grande sœur » et « sœur aînée » : jamais deux choix de même sens.
        if (type === 'sens') {
          const s = choix.map((c) => ({ sens: [c] }))
          expect(s.some((a, i) => s.slice(i + 1).some((b) => seConfondent(a, b))), ou).toBe(false)
        }
      }
      // Jamais deux fois la même question.
      expect(new Set(quiz.map((q) => q.type + q.mot.id)).size).toBe(quiz.length)
    }
  })
  it('ne demande que le sens d’un mot dont la lecture est donnée à l’examen', () => {
    const l = lecons.find((x) => motsDe(x).includes('火曜日|かようび'))!
    const types = (vise: 5 | 3) => Array.from({ length: 10 }, () => composerQuiz(l, lecons, parId, vise)).flat().filter((q) => q.mot.id === '火曜日|かようび').map((q) => q.type)
    expect(new Set(types(5))).toEqual(new Set(['sens']))
    expect(new Set(types(3)).size).toBeGreaterThan(1)
  })
})
