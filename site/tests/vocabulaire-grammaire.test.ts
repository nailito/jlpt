import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lecons as index } from '../src/donnees/lexique-grammaire.json'
import { reponsesLecture } from '../src/logique/lecture'
import { sensAppris } from '../src/logique/sens-appris'
import { cleLire, creerCalcul, cleGrammaire } from '../src/logique/cartes'
import { cleLecon } from '../src/logique/lecons'
import { marquerSueGrammaire, type ContenuGrammaire } from '../src/logique/lecons-grammaire'
import { dialogues, nombreSeances } from '../src/logique/parcours/catalogue'
import { lirePlaces, type Place } from '../src/logique/reprise'
import type { Mot, Resultat } from '../src/logique/types'
import { chapitreCommence, motsAvantLecon } from '../src/logique/vocabulaire-grammaire'
import { entree, JOUR, T0 } from './outils'

const lire = <T,>(n: string): T => JSON.parse(readFileSync(`public/contenu/${n}.json`, 'utf8'))
const mots = lire<Mot[]>('mots'), { lecons } = lire<ContenuGrammaire>('lecons-grammaire')
const parId = new Map(mots.map((m) => [m.id, m]))
const guidees = lecons.filter((l) => l.niveau > 3)
const lecon = (id: string) => lecons.find((l) => l.id === id)!
const source = (id: string) => { const l = index[id as keyof typeof index]; return [...l.dialogue, ...l.exemples].flat() }
const ids = (id: string, appris: string[] = [], catalogue = mots) => motsAvantLecon(lecon(id), catalogue, new Set(appris)).map((m) => m.id)
/** Un chapitre dont un des textes contient ce mot. */
const avec = (mot: string) => guidees.find((l) => source(l.id).includes(mot))!.id

describe('mots avant une leçon', () => {
  it('couvre les 42 chapitres guidés, dans l’ordre des textes, sans doublon ni mot trop avancé', () => {
    expect(guidees.map((l) => l.id).sort()).toEqual(Object.keys(dialogues).sort())
    expect(guidees).toHaveLength(42)
    for (const l of guidees) {
      const res = ids(l.id)
      // Sans rien d'appris, aucun texte n'a deux lectures du même mot : tout mot permis y est, à sa première place.
      expect(res, l.id).toEqual([...new Set(source(l.id))].filter((id) => parId.get(id)!.niveau >= l.niveau))
      expect(res.length, l.id).toBeGreaterThan(0)
      expect(ids(l.id, res), l.id).toEqual([])
      expect(ids(l.id, res.slice(1)), l.id).toEqual(res.slice(0, 1))
    }
  })
  it('commence par le dialogue', () => expect(ids('g5-15').slice(0, 5)).toEqual(['私|わたし', '学生|がくせい', 'はい|はい', '大学|だいがく', '先生|せんせい']))
  it('ne demande rien au N3 ni pour une leçon inconnue', () => {
    for (const l of lecons.filter((x) => x.niveau === 3)) expect(motsAvantLecon(l, mots, new Set())).toEqual([])
    expect(motsAvantLecon({ id: 'g5-99', niveau: 5 }, mots, new Set())).toEqual([])
    expect(motsAvantLecon({ id: 'toString', niveau: 5 }, mots, new Set())).toEqual([])
  })
  it('garde les mots N5 et N4 au N4, seulement les N5 au N5', () => {
    const niveaux = (n: number) => new Set(guidees.filter((l) => l.niveau === n).flatMap((l) => motsAvantLecon(l, mots, new Set())).map((m) => m.niveau))
    expect(niveaux(5)).toEqual(new Set([5]))
    expect(niveaux(4)).toEqual(new Set([5, 4]))
  })
  it('ignore un mot absent du catalogue et ne modifie pas ce qu’il reçoit', () => {
    const appris = new Set(['学生|がくせい']), avant = structuredClone(mots)
    expect(motsAvantLecon(lecon('g5-15'), mots.filter((m) => m.id !== '私|わたし'), appris)[0].id).toBe('はい|はい')
    expect(appris.size).toBe(1)
    expect(mots).toEqual(avant)
  })
})

describe('plusieurs lectures', () => {
  it.each([['明日|あした', '明日|あす'], ['私|わたし', '私|わたくし'], ['本当|ほんとう', '本当|ほんと'], ['九|く', '九|きゅう'], ['七|しち', '七|なな']])(
    'ne redemande pas %s quand %s est appris', (mot, jumeau) => {
      expect(ids(avec(mot))).toContain(mot)
      expect(ids(avec(mot), [jumeau])).not.toContain(mot)
    })
  it.each([['開く|あく', '開く|ひらく'], ['今日|きょう', '今日|こんにち'], ['人|ひと', '人|にん'], ['年|ねん', '年|とし'], ['後|あと', '後|ご'], ['夜|よる', '夜|よ']])(
    'demande %s même quand %s est appris : le sens ou l’emploi change', (mot, autre) => {
      expect(parId.has(autre)).toBe(true)
      const chapitre = guidees.find((l) => ids(l.id).includes(mot))!.id
      expect(ids(chapitre, [autre])).toContain(mot)
    })
  it('ne montre qu’une des deux lectures quand le texte a les deux', () => {
    const l = index['g5-15'], dialogue = l.dialogue
    try {
      l.dialogue = [['私|わたくし'], ...dialogue]
      const res = ids('g5-15')
      expect(res[0]).toBe('私|わたくし')
      expect(res).not.toContain('私|わたし')
    } finally { l.dialogue = dialogue }
  })
  it('ne confond pas deux mots qui se lisent pareil', () => {
    const chapitre = avec('会う|あう')
    expect(parId.has('合う|あう')).toBe(true)
    expect(ids(chapitre, ['合う|あう'])).toContain('会う|あう')
  })
})

describe('chapitre commencé', () => {
  const place = (plus: Partial<Place> = {}): Place => ({ etape: 0, date: new Date(T0).toISOString(), bloc: 'b', ...plus })
  const note = (id: string, resultat: Resultat, t = T0) => entree(cleLecon(id), resultat, t, { typeBloc: 'grammaire' })
  it('ne l’est pas sans trace', () => { for (const l of guidees) expect(chapitreCommence(l.id, [], {})).toBe(false) })
  it('l’est avec une place, du chapitre ou d’une séance, même d’une ancienne version', () => {
    for (const { id } of guidees) {
      for (const p of [place(), place({ parcours: 2, etape: 2 }), place({ parcours: 4, detail: { page: 3 } }), place({ parcours: 6 })]) expect(chapitreCommence(id, [], { [id]: p })).toBe(true)
      for (let i = 1; i <= nombreSeances(id); i++) {
        expect(chapitreCommence(id, [], { [`${id}/${i}`]: place() })).toBe(true)
        expect(chapitreCommence(id, [note(`${id}/${i}`, 'termine')], {})).toBe(true)
      }
      expect(chapitreCommence(id, [note(id, 'termine')], {})).toBe(true)
      expect(chapitreCommence(id, marquerSueGrammaire(lecon(id), new Map(), 'b').map((x) => entree(x.element, x.resultat, T0, x)), {})).toBe(true)
    }
  })
  it('ne l’est pas après un test raté, sauf s’il avait été entamé ou fini', () => {
    const rate = note('g5-2', 'a_apprendre', T0 + JOUR)
    expect(chapitreCommence('g5-2', [rate], {})).toBe(false)
    expect(chapitreCommence('g5-2', [note('g5-2', 'connu'), rate], {})).toBe(false)
    expect(chapitreCommence('g5-2', [note('g5-2', 'termine'), rate], {})).toBe(true)
    expect(chapitreCommence('g5-2', [note('g5-2/1', 'termine'), rate], {})).toBe(true)
    expect(chapitreCommence('g5-2', [rate], { 'g5-2': place() })).toBe(true)
    expect(chapitreCommence('g5-2', [rate, note('g5-2', 'connu', T0 + 2 * JOUR)], {})).toBe(true)
  })
  it('distingue g5-1 de g5-10, et la grammaire des kanji', () => {
    expect(chapitreCommence('g5-1', [note('g5-10', 'termine'), note('g5-10/1', 'termine'), note('n5-1', 'termine')], { 'g5-10': place(), 'g5-10/2': place() })).toBe(false)
    expect(chapitreCommence('g5-10', [note('g5-1', 'termine')], { 'g5-1': place() })).toBe(false)
  })
  it('ne prend pas une règle vue ailleurs pour le chapitre, et suit la remise à zéro des places', () => {
    expect(chapitreCommence('g5-15', [entree(cleGrammaire('wa-desu'), 'su', T0)], {})).toBe(false)
    const texte = JSON.stringify({ 'g5-15': place() })
    expect(chapitreCommence('g5-15', [], lirePlaces(texte))).toBe(true)
    expect(chapitreCommence('g5-15', [], lirePlaces(texte, new Date(T0 + JOUR).toISOString()))).toBe(false)
  })
})

it('une réponse de préparation programme le mot sans valider sa lecture', async () => {
  const mot = '電車|でんしゃ', cle = cleLire(mot)
  const journal = [entree(cle, 'rate', T0, { typeBloc: 'grammaire' }), entree(cle, 'su', T0 + 1000, { typeBloc: 'grammaire' })]
  const contexte = { journal, mots, questions: [] }
  expect(sensAppris(contexte).has(mot)).toBe(true)
  expect(reponsesLecture({ ...contexte, vise: 5 }).has(mot)).toBe(false)
  const calcul = await creerCalcul()
  expect(calcul(cle, journal)?.due).toBeGreaterThan(T0)
})

it('choisit les sens en contexte sans faire apprendre les auxiliaires', () => {
  expect(ids('g5-16')).toContain('傘|かさ')
  expect(ids('g5-1')).toContain('箸|はし')
  expect(ids('g5-12')).not.toContain('上げる|あげる')
  expect(ids('g4-15')).toContain('風邪|かぜ')
  expect(ids('g4-19')).not.toContain('いただく|いただく')
  expect(ids('g4-13')).not.toContain('どう|どう')
})
