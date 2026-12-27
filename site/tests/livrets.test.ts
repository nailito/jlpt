import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Base } from '../src/donnees/base'
import { lireLivret } from '../src/donnees/livrets'
import { Progression } from '../src/donnees/progression'
import { creerCalcul, type Rejouer } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { creerExamen, lancerLeSon, noter, ouvrirEpreuve, rendreCopie, resultatsExamens } from '../src/logique/examen'
import { EPREUVES } from '../src/logique/epreuves'
import { bonneReponse, LIVRETS, NOMS_LIVRETS, ouvrirPaquet, pageAuMoment, pageDe, pageDuTexte, questionExpliquee, QUESTIONS_LIVRETS, type NomLivret, type PageLivret } from '../src/logique/livrets'
import { suisJePret } from '../src/logique/questions'
import type { Entree } from '../src/logique/types'
import { entree, T0 } from './outils'

let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })

/** Faux livret de même forme qu'un vrai : une page par épreuve, réponse 2 partout. */
function fichier(nom: NomLivret = '2018-n3', plus: object = {}): Blob {
  const contenu = (e: (typeof EPREUVES)[number]) => ({ pages: [{ image: 0, questions: [1, LIVRETS[nom][e].length] }], reponses: LIVRETS[nom][e].map(() => 2) })
  const tete = new TextEncoder().encode(JSON.stringify({
    format: 'jlpt-livret', version: 1, nom, fichiers: [['image/webp', 3], ['audio/mpeg', 2]],
    epreuves: { vocabulaire: contenu('vocabulaire'), grammaire: contenu('grammaire'), ecoute: { ...contenu('ecoute'), son: 1, duree: 100, temps: LIVRETS[nom].ecoute.map((_, i) => [i, i + 1]), dialogues: [] } }, ...plus,
  }))
  const taille = new DataView(new ArrayBuffer(4))
  taille.setUint32(0, tete.length)
  return new Blob(['JLPT', taille.buffer, tete, 'img', 'so'])
}
describe('forme des livrets', () => {
  it('a le nombre de questions des livrets officiels', () => {
    const total = (n: NomLivret) => EPREUVES.map((e) => LIVRETS[n][e].length)
    expect(Object.fromEntries(NOMS_LIVRETS.map((n) => [n, total(n)]))).toEqual({
      '2018-n3': [35, 39, 28], '2012-n3': [33, 39, 27], '2018-n4': [35, 35, 28], '2012-n4': [34, 35, 28], '2018-n5': [35, 32, 24], '2012-n5': [33, 32, 24],
    })
    expect(QUESTIONS_LIVRETS.size).toBe(576)
  })
  it('est la même que dans le script qui prépare les livrets', () => {
    const py = readFileSync('../contenu/livrets_forme.py', 'utf8')
    for (const n of NOMS_LIVRETS) {
      const ligne = JSON.parse(py.match(new RegExp(`'${n}': (\\[\\[.*\\]\\]),`))![1])
      expect(ligne.map((x: number[]) => x.reduce((a, b) => a + b))).toEqual(EPREUVES.map((e) => LIVRETS[n][e].length))
    }
  })
  it('donne trois choix aux expressions et aux réponses rapides, quatre ailleurs', () => {
    expect(LIVRETS['2018-n3'].ecoute.map((q) => q.choix.length).join('')).toBe('4'.repeat(15) + '3'.repeat(13))
  })
})

describe('fichier', () => {
  it('se lit, avec ses images et son audio', async () => {
    const p = await ouvrirPaquet(fichier())
    expect(p.nom).toBe('2018-n3')
    expect(await p.fichiers[0].text()).toBe('img')
    expect(p.fichiers[1].type).toBe('audio/mpeg')
    expect(await p.fichiers[1].text()).toBe('so')
    expect(bonneReponse(p, 'livret-2018-n3-g12')).toBe(2)
  })
  it('refuse un autre fichier, un livret inconnu ou coupé', async () => {
    for (const b of [new Blob(['']), new Blob(['%PDF-1.7 bonjour']), new Blob(['JLPT\0\0\0\x05salut']), fichier('2018-n3', { nom: '2018-n1' })]) await expect(ouvrirPaquet(b)).rejects.toThrow(/pas un livret/)
    const b = fichier()
    await expect(ouvrirPaquet(b.slice(0, b.size - 1))).rejects.toThrow(/incomplet/)
  })
})

describe('explications', () => {
  const x = (choix: string[], plus: object) => ({ choix, raisons: choix.map((_, i) => (i === 1 ? '' : `raison ${i + 1}`)), explication: 'Parce que', ...plus })
  const ouvrir = async (epreuve: 'vocabulaire' | 'grammaire' | 'ecoute', rang: number, e: object) => {
    const explications = { vocabulaire: [], grammaire: [], ecoute: [], [epreuve]: Object.assign([], { [rang]: e }) }
    return questionExpliquee(await ouvrirPaquet(fichier('2018-n5', { explications })), LIVRETS['2018-n5'][epreuve][rang])!
  }
  it('met le bon choix en premier, avec les numéros et les raisons du livret', async () => {
    const { question, choisi, fr } = await ouvrir('vocabulaire', 0, x(['か', 'き', 'く', 'け'], { lien: 'mot:木|き' }))
    expect(question.choix).toEqual(['2. き', '1. か', '3. く', '4. け'])
    expect(question.raisons).toEqual(['raison 1', 'raison 3', 'raison 4'])
    expect([question.lien, choisi(3), fr.lignes]).toEqual(['mot:木|き', '3. く', []])
  })
  it('écrit et traduit les choix entendus, dans l’ordre du son', async () => {
    const dialogue = [['F', 'いつ', 'Quand ?'], ['M', '1. あ', 'A'], ['M', '2. い', 'I'], ['M', '3. う', 'U']]
    const { question: q, fr } = await ouvrir('ecoute', 18, x(['あ', 'い', 'う'], { dialogue }))
    expect(q.ordre!.map((i) => q.choix[i])).toEqual(['あ', 'い', 'う'])
    expect(q.choix.map((c, i) => [c, fr.choix![i]])).toEqual([['い', 'I'], ['あ', 'A'], ['う', 'U']])
    expect(fr.question).toBe('Quand ?')
    expect(q.script).toBe('F: いつ\nM: 1. あ\nM: 2. い\nM: 3. う')
  })
  it('traduit la question dite à la fin d’un dialogue', async () => {
    const { fr } = await ouvrir('ecoute', 0, x(['1', '2', '3', '4'], { dialogue: [['N', 'あ', 'Début'], ['N', 'い', 'Où va-t-il ?']] }))
    expect(fr).toMatchObject({ lignes: ['Début', 'Où va-t-il ?'], question: 'Où va-t-il ?' })
  })
  it('laisse un livret sans explications comme avant', async () => {
    expect(questionExpliquee(await ouvrirPaquet(fichier()), LIVRETS['2018-n3'].vocabulaire[0])).toBeNull()
  })
})

describe('pages et son', () => {
  const pages = [{ image: 0, questions: [] as [] }, { image: 1, questions: [1, 2] as [number, number] }, { image: 2, questions: [] as [] }, { image: 3, questions: [3, 3] as [number, number] }]
  const son = { pages, reponses: [1, 1, 1], son: 4, duree: 300, temps: [[100, 120], [132, 150], [250, 280]] as [number, number][], dialogues: [] }
  it('trouve la page d’une question', () => { expect([1, 2, 3].map((n) => pageDe(pages, n))).toEqual([1, 1, 3]) })
  it('trouve le texte imprimé à part de ses questions', () => {
    const l: PageLivret[] = [{ image: 0, questions: [1, 2] }, { image: 1, questions: [], avec: [3, 4] }, { image: 2, questions: [3, 4] }]
    expect([2, 3, 4].map((n) => pageDuTexte(l, n))).toEqual([-1, 1, 1])
  })
  it('tourne la page avec le son, consignes comprises', () => {
    expect([0, 99, 100, 140, 161, 162, 249, 250, 299].map((t) => pageAuMoment(son, t))).toEqual([0, 0, 1, 1, 1, 2, 2, 3, 3])
  })
})

describe('examen avec un livret', () => {
  const parId = new Map()
  function passer(choix: (i: number) => number | undefined) {
    let x = creerExamen([], [], 3, undefined, '2018-n3')
    const journal: Entree[] = []
    EPREUVES.forEach((e, n) => {
      x = ouvrirEpreuve(x, T0 + n)
      x.tirage[e].forEach((id, i) => { const c = choix(i); if (c) x.reponses[id] = c })
      journal.push(...rendreCopie(x, e, parId, new Map(), T0 + n, () => 2).map((l) => entree(l.element, l.resultat, T0 + n, l)))
      x = { ...x, rendues: [...x.rendues, e], fin: null }
    })
    return { x, journal }
  }
  it('a les durées officielles, et le temps du son à l’écoute', () => {
    const x = ouvrirEpreuve(creerExamen([], [], 4, undefined, '2012-n4'), T0)
    expect(x.fin).toBe(T0 + 30 * 60_000)
    expect(ouvrirEpreuve({ ...x, rendues: ['vocabulaire'] }, T0).fin).toBe(T0 + 60 * 60_000)
    expect(lancerLeSon(100, T0)).toEqual({ son: T0, fin: T0 + 160_000 })
  })
  it('corrige avec les réponses du livret et se retrouve dans les résultats', () => {
    const { x, journal } = passer((i) => (i === 0 ? undefined : i === 1 ? 3 : 2))
    expect(journal.every((e) => lireEntree(e))).toBe(true)
    const [r] = resultatsExamens([], journal)
    expect(r).toMatchObject({ id: x.id, niveau: 3, livret: '2018-n3' })
    expect(r.copies.map((c) => c.reponses.length)).toEqual([35, 39, 28])
    expect(r.copies[0].reponses.slice(0, 3).map((c) => [c.question.id, c.juste, c.vide])).toEqual([['livret-2018-n3-v1', false, true], ['livret-2018-n3-v2', false, false], ['livret-2018-n3-v3', true, false]])
    expect(noter(r)!.recu).toBe(true)
  })
  it('ne change ni les cartes ni l’entraînement', async () => {
    const { journal } = passer(() => 1)
    const p = await Progression.ouvrir(new Base('livret-cartes'), rejouer)
    await p.fusionner(journal, 0)
    expect(p.etat.cartes.size).toBe(0)
    expect(suisJePret([], journal, 'N3' as never)).toEqual(suisJePret([], [], 'N3' as never))
  })
})

describe('fichiers du site', () => {
  /** Le site sert ces fichiers ; « coupe » : plus de connexion. */
  function servir(f: Blob) {
    const etat = { fichier: f, coupe: false, vues: [] as string[] }
    vi.stubGlobal('fetch', async (u: string, o?: RequestInit) => {
      if (etat.coupe) throw new TypeError('Failed to fetch')
      etat.vues.push(`${o?.method ?? 'GET'} ${u}`)
      return new Response(o?.method === 'HEAD' ? null : etat.fichier, { headers: { 'Content-Length': String(etat.fichier.size) } })
    })
    return etat
  }
  afterEach(() => { vi.unstubAllGlobals() })

  it.each(NOMS_LIVRETS)('%s est complet', async (nom) => {
    const p = await ouvrirPaquet(new Blob([readFileSync(`public/livrets/${nom}.livret`)]))
    expect(p.nom).toBe(nom)
    if (p.explications) for (const q of EPREUVES.flatMap((e) => LIVRETS[nom][e])) {
      const { question } = questionExpliquee(p, q)!
      expect([q.id, question.choix.length, question.raisons.every((r) => r)]).toEqual([q.id, q.choix.length, true])
    }
  })
  it('se télécharge une seule fois, puis marche hors ligne', async () => {
    const base = new Base('livret-charge')
    const etat = servir(fichier('2012-n4'))
    for (let i = 0; i < 2; i++) expect((await lireLivret(base, '2012-n4')).nom).toBe('2012-n4')
    etat.coupe = true
    expect((await lireLivret(base, '2012-n4')).nom).toBe('2012-n4')
    expect(etat.vues).toEqual(['GET /livrets/2012-n4.livret', 'HEAD /livrets/2012-n4.livret'])
    await expect(lireLivret(base, '2018-n4')).rejects.toThrow(/connexion/)
  })
  it('remplace un livret qui a changé', async () => {
    const base = new Base('livret-change')
    const etat = servir(fichier('2018-n5'))
    expect((await lireLivret(base, '2018-n5')).explications).toBeUndefined()
    etat.fichier = fichier('2018-n5', { explications: { vocabulaire: [], grammaire: [], ecoute: [] } })
    expect((await lireLivret(base, '2018-n5')).explications).toBeDefined()
  })
  it('part avec le compte quand on se déconnecte', async () => {
    const base = new Base('livret-efface')
    const p = await Progression.ouvrir(base, rejouer)
    await base.livrets.put({ nom: '2018-n3', fichier: fichier() })
    await p.effacer()
    expect(await base.livrets.count()).toBe(0)
  })
})
