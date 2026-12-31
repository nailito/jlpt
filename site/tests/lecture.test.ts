import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { tailleBloc } from '../src/logique/blocs'
import { creerCalcul, estAcquise, type Rejouer } from '../src/logique/cartes'
import { lireEntree } from '../src/logique/entree'
import { contexteEpreuve } from '../src/logique/epreuves'
import { AUTRES_LECTURES, aBesoinDunePhrase, etatsLecture, lectureJuste, lecturesDeQuestion, lecturesDuMot, motAcquis, prevoirSaisies } from '../src/logique/lecture'
import { lectureDonnee } from '../src/logique/niveaux'
import { lisible } from '../src/logique/production'
import type { Entree, Mot, Question, Resultat } from '../src/logique/types'
import { entree, JOUR, question, T0 } from './outils'

const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
const questions: Question[] = JSON.parse(readFileSync('public/contenu/questions.json', 'utf8'))
const mot = (id: string) => mots.find((m) => m.id === id)!
const ID = '新聞|しんぶん', CLE = `mot:${ID}`, SAISIE = `q:saisie:${ID}`
const Q = question('lire', { type: 'lecture_kanji', lien: CLE })
const etat = (journal: Entree[], vise: 5 | 4 | 3 = 4, id = ID) => etatsLecture({ journal, mots: [mot(id)], questions: [Q], vise }).get(id)
const jour = (n: number) => T0 + n * JOUR
const choix = (n: number, juste = true) => entree(CLE, juste ? 'su' : 'rate', jour(n))
/** Les deux lignes d'une réponse écrite : la carte et la lecture. */
const ecrite = (n: number, juste: boolean, sens = juste) => [entree(CLE, sens ? 'su' : 'rate', jour(n)), entree(SAISIE, juste ? 'juste' : 'faux', jour(n))]

describe('choisir ou écrire la lecture', () => {
  it('commence par des choix, puis fait écrire après deux jours justes', () => {
    expect(etat([])!.aEcrire).toBe(false)
    expect(etat([choix(0), choix(0)])!.aEcrire).toBe(false)
    expect(etat([choix(0), choix(1)])!.aEcrire).toBe(true)
    expect(etat([choix(0), entree('q:lire', 'juste', jour(1))])!.aEcrire).toBe(true)
    expect(etat([choix(0), choix(1, false), choix(2)])!.aEcrire).toBe(false)
  })
  it('fait écrire un mot déclaré connu dès sa vérification', () => {
    expect(etat([entree(CLE, 'connu', T0)])!.aEcrire).toBe(true)
    expect(etat([entree(CLE, 'a_apprendre', T0)])!.aEcrire).toBe(false)
  })
  it('garde la saisie après une erreur, et revient aux choix après deux à la suite', () => {
    const su = [choix(0), choix(1)]
    expect(etat([...su, ...ecrite(2, false)])!.aEcrire).toBe(true)
    expect(etat([...su, ...ecrite(2, false), ...ecrite(3, true), ...ecrite(4, false)])!.aEcrire).toBe(true)
    const rates = [...su, ...ecrite(2, false), ...ecrite(3, false)]
    expect(etat(rates)!.aEcrire).toBe(false)
    expect(etat([...rates, choix(4)])!.aEcrire).toBe(false)
    expect(etat([...rates, entree(CLE, 'connu', jour(4))])!.aEcrire).toBe(false)
    expect(etat([...rates, choix(4), choix(5)])!.aEcrire).toBe(true)
    // Le compte repart de zéro après ce retour.
    expect(etat([...rates, choix(4), choix(5), ...ecrite(6, false)])!.aEcrire).toBe(true)
  })
  it('ne valide que ce qui a été écrit, jusqu’à la prochaine erreur de lecture', () => {
    expect(etat([0, 1, 2, 3].map((n) => choix(n)))!.validee).toBe(false)
    const l = [choix(0), choix(1), ...ecrite(2, true)]
    expect(etat(l)!.validee).toBe(true)
    expect(etat([...l, ...ecrite(3, true, false)])).toMatchObject({ validee: true, aEcrire: true })
    expect(etat([...l, ...ecrite(3, false)])!.validee).toBe(false)
    // À l'examen, une faute compte ; une question laissée vide ne dit rien.
    const examen = (duree: number) => [entree('q:lire', 'faux', jour(3), { duree }), entree(CLE, 'rate', jour(3), { duree, typeBloc: 'questions' })]
    expect(etat([...l, ...examen(1000)])!.validee).toBe(false)
    expect(etat([...l, ...examen(0)])!.validee).toBe(true)
  })
  it('ne compte pas deux fois une question écrite', () => {
    const faute = (n: number) => [entree('q:lire', 'faux', jour(n), { typeBloc: 'questions' }), entree(CLE, 'rate', jour(n), { typeBloc: 'questions' }), entree(SAISIE, 'faux', jour(n), { typeBloc: 'questions' })]
    expect(etat([choix(0), choix(1), ...faute(2)])!.aEcrire).toBe(true)
    expect(etat([choix(0), choix(1), ...faute(2), ...faute(3)])!.aEcrire).toBe(false)
  })
  it('ne dépend pas de l’ordre d’arrivée', () => {
    const l = [choix(0), choix(1), ...ecrite(2, false), ...ecrite(3, false), choix(4)]
    expect(etat([...l].reverse())).toEqual(etat(l))
  })
  it('laisse de côté les mots en kana et ceux dont la lecture est donnée', () => {
    expect(etat([], 5, '朝|あさ')).toBeUndefined()
    expect(etat([], 4, '朝|あさ')).toBeDefined()
    for (const id of ['挨拶|あいさつ', '沢山|たくさん']) expect(etat([], 3, id), id).toBeUndefined()
  })
})

describe('mots acquis', () => {
  let rejouer: Rejouer
  beforeAll(async () => { rejouer = await creerCalcul() })
  const verifie = [entree(CLE, 'connu', T0 - 20 * JOUR), entree(CLE, 'su', T0)]
  it('demande une lecture écrite, sauf si elle n’est jamais à écrire', () => {
    const carte = rejouer(CLE, verifie)!
    expect(estAcquise(carte)).toBe(true)
    expect(motAcquis(carte, etat(verifie))).toBe(false)
    expect(motAcquis(carte, etat([...verifie, entree(SAISIE, 'juste', T0)]))).toBe(true)
    expect(motAcquis(carte, undefined)).toBe(true)
  })
  it('fait revenir un mot vérifié par choix seuls, puis le laisse partir une fois écrit', () => {
    const prevoir = (j: Entree[]) => prevoirSaisies(new Map([[CLE, rejouer(CLE, j.filter((e) => e.element === CLE))!]]), new Map([[ID, etat(j)!]])).get(CLE)!
    const due = prevoir(verifie).due!
    expect((due - T0) / JOUR).toBeGreaterThanOrEqual(3)
    expect((due - T0) / JOUR).toBeLessThanOrEqual(62)
    expect(prevoir([...verifie, ...ecrite(30, true)]).due).toBeNull()
    expect(prevoir([...verifie, ...ecrite(30, false)]).etat).toBe('en_revision')
  })
  it('étale les vérifications au lieu de tout redemander le même jour', () => {
    const lots = new Map<number, number>()
    for (const m of mots.slice(0, 600)) {
      const cle = `mot:${m.id}`, carte = { ...rejouer(CLE, verifie)!, cle }
      const due = prevoirSaisies(new Map([[cle, carte]]), new Map([[m.id, { aEcrire: true, validee: false, derniere: 0 }]])).get(cle)!.due!
      lots.set(due, (lots.get(due) ?? 0) + 1)
    }
    expect(Math.max(...lots.values())).toBeLessThan(30)
  })
})

describe('lectures acceptées', () => {
  it('veut les voyelles longues, les petits っ et les sons exacts', () => {
    for (const [saisie, bonne] of [['おばさん', 'おばあさん'], ['きて', 'きって'], ['がくせ', 'がくせい'], ['つずく', 'つづく'], ['おうい', 'おおい'], ['びよういん', 'びょういん'], ['かき', 'かぎ']]) {
      expect(lectureJuste(saisie, [bonne]), saisie).toBe(false)
      expect(lectureJuste(bonne, [bonne])).toBe(true)
    }
  })
  it('accepte les lettres latines et les mots à moitié en katakana', () => {
    for (const s of ['けしゴム', 'けしごむ', 'keshigomu']) expect(lectureJuste(s, lecturesDuMot(mot('消しゴム|けしゴム'))), s).toBe(true)
    for (const s of ['ジェットき', 'じぇっとき', 'jettoki']) expect(lectureJuste(s, lecturesDuMot(mot('ジェット機|ジェットき'))), s).toBe(true)
  })
  it('accepte les autres lectures de même sens, pas celles d’un autre sens', () => {
    for (const s of ['あした', 'あす', 'みょうにち']) expect(lectureJuste(s, lecturesDuMot(mot('明日|あした')))).toBe(true)
    expect(lectureJuste('いちにち', lecturesDuMot(mot('一日|ついたち')))).toBe(false)
    expect(lectureJuste('から', lecturesDuMot(mot('空|そら')))).toBe(false)
  })
  it('suit la forme du mot dans la phrase', () => {
    const lire = (phrase: string, bonne: string, id: string) => lecturesDeQuestion(question('x', { phrase, choix: [bonne] }), mot(id))
    expect(lire('とうきょうへ【行きます】。', 'いきます', '行く|いく')).toEqual(['いきます', 'ゆきます'])
    expect(lire('とうきょうへ【行った】。', 'いった', '行く|いく')).toEqual(['いった'])
    expect(lire('ドアは【開きません】。', 'あきません', '開く|あく')).toEqual(['あきません', 'ひらきません'])
    expect(lire('【右側】に', 'みぎがわ', '側|がわ')).toEqual(['みぎがわ'])
    expect(lire('【家】が', 'いえ', '家|いえ')).toEqual(['いえ', 'うち'])
  })
  it('n’a que des mots du site dont la lecture est demandée, et des lectures en hiragana', () => {
    for (const [id, l] of Object.entries(AUTRES_LECTURES)) {
      expect(mot(id) && !lectureDonnee(mot(id), 3), id).toBe(true)
      for (const x of l) expect(x, id).toMatch(/^[ぁ-ゖー]+$/)
    }
  })
  it('peut toujours écrire la bonne réponse, sans confondre un mauvais choix avec une autre lecture', () => {
    for (const m of mots) expect(lisible(m.lecture), m.id).toBe(true)
    for (const q of questions.filter((x) => x.type === 'lecture_kanji' && x.lien && !x.test)) {
      const l = lecturesDeQuestion(q, mot(q.lien!.slice(4)))
      expect(l[0]).toBe(q.choix[0])
      expect(q.choix.slice(1).filter((c) => l.includes(c)), q.id).toEqual([])
    }
  })
  it('montre une phrase pour chaque écriture qui a plusieurs mots', () => {
    const vus = new Map<string, Mot>()
    for (const m of mots.filter((x) => /[㐀-鿿々]/.test(x.ecriture) && x.lireDes !== 0)) {
      if (vus.has(m.ecriture)) expect(aBesoinDunePhrase(m), m.id).toBe(true)
      vus.set(m.ecriture, m)
      if (aBesoinDunePhrase(m)) expect(m.phrase, m.id).toBeDefined()
    }
  })
})

describe('trace dans le journal', () => {
  it('tient dans une ligne valide, pour tous les mots', () => {
    for (const m of mots) for (const r of ['juste', 'faux'] as Resultat[]) expect(lireEntree(entree(`q:saisie:${m.id}`, r, T0)), m.id).not.toBeNull()
  })
  it('ne compte pas deux fois dans la taille d’un bloc, ni dans une autre épreuve', () => {
    const cartes = Array.from({ length: 20 }, (_, i) => entree(CLE, 'su', jour(i), { duree: 15_000 }))
    const saisies = cartes.map((e) => entree(SAISIE, 'juste', Date.parse(e.date), { duree: 1 }))
    expect(tailleBloc('revisions', [...cartes, ...saisies])).toBe(tailleBloc('revisions', cartes))
    const c = { maintenant: new Date(T0), mots, grammaire: [], questions: [Q], cartes: new Map(), journal: saisies, son: true, audio: true, niveauVise: 4 as const }
    expect(contexteEpreuve('grammaire', c).journal).toEqual([])
  })
})
