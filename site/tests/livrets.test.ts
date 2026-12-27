import 'fake-indexeddb/auto'
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Base } from '../src/donnees/base'
import { ajouterLivret, lireLivret, listerLivrets } from '../src/donnees/livrets'
import { Progression } from '../src/donnees/progression'
import { creerCalcul, type Rejouer } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { creerExamen, lancerLeSon, noter, ouvrirEpreuve, rendreCopie, resultatsExamens } from '../src/logique/examen'
import { EPREUVES } from '../src/logique/epreuves'
import { bonneReponse, LIVRETS, NOMS_LIVRETS, ouvrirPaquet, pageAuMoment, pageDe, pageDuTexte, QUESTIONS_LIVRETS, type NomLivret, type PageLivret } from '../src/logique/livrets'
import { suisJePret } from '../src/logique/questions'
import type { Entree } from '../src/logique/types'
import { entree, T0 } from './outils'

let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })
const MOI = '11111111-1111-4111-8111-111111111111'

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
function compte(reponse: (methode: string, chemin: string) => Response) {
  const vues: string[] = []
  const c = createClient('https://exemple.test', 'sb_publishable_test', { auth: { persistSession: false }, global: { fetch: async (u, o) => {
    const { pathname } = new URL(String(u))
    vues.push(`${o!.method} ${pathname}`)
    return reponse(o!.method!, pathname)
  } } })
  vi.spyOn(c.auth, 'getSession').mockResolvedValue({ data: { session: { user: { id: MOI } } }, error: null } as never)
  return { c, vues }
}
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } })

describe('forme des livrets', () => {
  it('a le nombre de questions des livrets officiels', () => {
    const total = (n: NomLivret) => EPREUVES.map((e) => LIVRETS[n][e].length)
    expect(Object.fromEntries(NOMS_LIVRETS.map((n) => [n, total(n)]))).toEqual({
      '2018-n3': [35, 39, 28], '2012-n3': [33, 39, 27], '2018-n4': [35, 35, 28], '2012-n4': [34, 35, 28], '2018-n5': [35, 32, 24], '2012-n5': [33, 32, 24],
    })
    expect(QUESTIONS_LIVRETS.size).toBe(576)
  })
  it('est la même que dans le script qui prépare les livrets', () => {
    const py = readFileSync('../contenu/livrets.py', 'utf8')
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

describe('espace privé', () => {
  it('range le livret dans le dossier du compte, puis le lit hors ligne', async () => {
    const base = new Base('livret-ajout')
    const { c, vues } = compte((m) => (m === 'POST' ? json({ Id: 'a', Key: 'b' }) : json({}, 500)))
    expect(await ajouterLivret(base, c, fichier())).toBe('2018-n3')
    expect(vues).toEqual([`POST /storage/v1/object/livrets/${MOI}/2018-n3.livret`])
    expect((await lireLivret(base, null, '2018-n3')).nom).toBe('2018-n3')
    expect(await listerLivrets(base, null)).toEqual([{ nom: '2018-n3', compte: false }])
  })
  it('n’envoie pas un mauvais fichier, et dit quand l’espace n’existe pas', async () => {
    const base = new Base('livret-refus')
    const { c, vues } = compte(() => json({ statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }, 400))
    await expect(ajouterLivret(base, c, new Blob(['non']))).rejects.toThrow(/pas un livret/)
    expect(vues).toEqual([])
    await expect(ajouterLivret(base, c, fichier())).rejects.toThrow(/espace privé/)
    expect(await base.livrets.count()).toBe(0)
  })
  it('télécharge une seule fois un livret du compte', async () => {
    const base = new Base('livret-charge')
    const { c, vues } = compte((m) => (m === 'POST' ? json([{ name: '2012-n4.livret' }, { name: 'autre' }]) : new Response(fichier('2012-n4'))))
    expect(await listerLivrets(base, c)).toEqual([{ nom: '2012-n4', compte: true }])
    await lireLivret(base, c, '2012-n4')
    await lireLivret(base, c, '2012-n4')
    expect(vues.filter((v) => v.startsWith('GET'))).toHaveLength(1)
  })
  it('part avec le compte quand on se déconnecte', async () => {
    const base = new Base('livret-efface')
    const p = await Progression.ouvrir(base, rejouer)
    await base.livrets.put({ nom: '2018-n3', fichier: fichier() })
    await p.effacer()
    expect(await base.livrets.count()).toBe(0)
  })
})
