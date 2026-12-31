import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { champs, estJuste, retourDe, sansLectures, solution, type QuestionJournee, type Reponses } from '../src/logique/journee'
import { aParcours, parcoursPour, seancesDe } from '../src/logique/parcours/moteur'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'

const lire = (nom: string) => JSON.parse(readFileSync('public/contenu/' + nom, 'utf8'))
const { lecons }: ContenuGrammaire = lire('lecons-grammaire.json')
const index: Record<string, string[]> = lire('sons-parcours.json')

function assembler(phrase: string, mots: string[]): string[] | undefined {
  if (!phrase) return []
  for (const mot of mots) if (phrase.startsWith(mot)) {
    const suite = assembler(phrase.slice(mot.length), mots.filter(m => m !== mot))
    if (suite) return [mot, ...suite]
  }
}

function bonnes(q: QuestionJournee): string[][] {
  if (q.type === 'ecrire') {
    expect(champs(q.phrase)).toEqual([[q.reponses[0]]])
    expect(q.reponses[1]).toMatch(/^[ぁ-ゖー]+$/)
    expect(estJuste(q, [''])).toBe(false)
    return q.reponses.map(m => [m])
  }
  if (q.type === 'trous') {
    const cases = champs(q.phrase)
    expect(cases.length).toBeGreaterThan(0)
    expect(q.choix).toHaveLength(cases.length)
    let combinaisons: string[][] = [[]]
    cases.forEach((options, i) => {
      expect(q.choix[i]).toEqual(expect.arrayContaining(options))
      expect(new Set(q.choix[i]).size).toBe(q.choix[i].length)
      combinaisons = combinaisons.flatMap(r => options.map(v => [...r, v]))
    })
    return combinaisons
  }
  if (q.type === 'construire') {
    expect(new Set(q.mots).size).toBe(q.mots.length)
    return [q.phrase, ...q.variantes].map(phrase => {
      const rep = assembler(phrase.slice(0, -1), q.mots)
      expect(rep, phrase).toBeDefined()
      return rep!
    })
  }
  if (q.type === 'choix') {
    expect(q.choix[q.juste]).toBeTruthy()
    expect(new Set(q.choix).size).toBe(q.choix.length)
  }
  return [[String(q.juste)]]
}

it('réserve le nouveau parcours aux leçons préparées', () => {
  expect(lecons.filter(l => aParcours(l.id)).map(l => l.id).sort()).toEqual(lecons.filter(l => l.niveau === 4 || l.id === 'g5-1').map(l => l.id).sort())
  expect(aParcours('inconnu')).toBe(false)
})

for (const l of lecons.filter(l => aParcours(l.id))) describe(l.titre, () => {
  const p = parcoursPour(l.id)
  const bilan = p.titres.length - 1
  const sons = p.pilote ? Object.assign({}, ...index[l.id].map(n => lire('sons-parcours/' + n))) : lire('sons-journee.json')
  const verifierSon = (s: string) => expect((p.pilote ? sons[s]?.[1] : sons[s])?.length, s).toBeGreaterThan(1000)
  function verifier(jp: string, phrase = true) {
    for (const m of p.motsDe(jp)) {
      if (/^[。、？！「」…・]+$/.test(m)) continue
      expect(p.lexique[m], jp + ' / ' + m).toBeDefined()
    }
    if (phrase) for (const s of jp.split(/(?<=。)/).filter(Boolean)) verifierSon(s)
  }

  it('couvre le dialogue, les règles, les pages, les lectures et les enregistrements', () => {
    expect(p.titres[1]).toBe(l.titre)
    expect(new Set(p.regles)).toEqual(new Set(l.regles))
    expect(p.temps).toHaveLength(l.dialogue.length + 1)
    expect(p.temps.every((t, i) => i ? t > p.temps[i - 1] : t === 0)).toBe(true)
    if (p.pilote) {
      expect(p.pilote.dialogue.onglets).toHaveLength(Math.ceil(l.dialogue.length / 2))
      expect(p.pilote.fin.exercices.slice(-p.pilote.nbObjectifs).every(x => x.question.type === 'construire')).toBe(true)
    }
    for (const [mot, [lu, sens]] of Object.entries(p.lexique)) {
      expect(lu && sens, mot).toBeTruthy()
      verifierSon(mot)
    }
    for (const ligne of l.dialogue) verifier(sansLectures(ligne.jp), false)
    expect(new Set(p.exercices.map(x => x.regle).filter(Boolean))).toEqual(new Set(l.regles))
    for (let i = 2; i < bilan; i++) {
      if (i !== bilan - 3) expect(p.series[i]?.length, p.titres[i]).toBeGreaterThan(0)
      for (const e of p.exemples[i] ?? []) verifier(e.jp)
    }
  })

  it('permet toutes les réponses prévues et leurs variantes', () => {
    for (const ex of p.exercices) for (const q of [ex.question, ex.reprise]) if (q) {
      expect(estJuste(q, [])).toBe(false)
      expect(retourDe(q, []).notes.join('').length, ex.nom).toBeGreaterThan(10)
      if (p.pilote && q.type === 'trous') for (const mot of q.choix.flat()) expect(p.lexique[mot], mot).toBeDefined()
      if (q.type === 'construire') for (const mot of q.mots) verifier(mot, false)
      if (ex.page === bilan - 2) expect(q.type === 'choix' && l.dialogue[q.preuve!], ex.nom).toBeTruthy()
      for (const bonne of bonnes(q)) {
        expect(estJuste(q, bonne), ex.nom).toBe(true)
        verifier(solution(q, bonne))
      }
    }
  })

  it('conserve les erreurs du premier essai, reprend chaque page et limite les reprises', () => {
    const reponses: Reponses = {}
    for (const [page, exercices] of Object.entries(p.series)) {
      const session = { page: +page, rang: 0, reponses }
      for (const x of p.fileJournee(+page, reponses)) reponses[x.id] = []
      const file = p.fileJournee(+page, reponses)
      expect(file).toHaveLength(exercices.length + exercices.filter(x => x.reprise).length)
      expect(p.reprendre(JSON.parse(JSON.stringify(session)))).toEqual(session)
      for (const x of file.slice(exercices.length)) reponses[x.id] = bonnes(x.question)[0]
      expect(p.fileJournee(+page, reponses)).toHaveLength(file.length)
    }
    const resultats = p.resultats(reponses)
    expect(resultats.every(x => !x.juste && x.acquis === !!x.reprise)).toBe(true)
    expect(p.reprendre({ page: bilan, rang: 0, reponses }).page).toBe(2)
  })
})

describe('Produire une forme sans choix proposés', () => {
  it('distingue appeler et lire même si les deux verbes se prononcent pareil', () => {
    const p = parcoursPour('g4-1')
    const q = p.series[2][0].question
    expect(q.type).toBe('ecrire')
    for (const s of ['呼んで', 'よんで', '　ヨンデ。', 'ﾖﾝﾃﾞ']) expect(estJuste(q, [s])).toBe(true)
    for (const s of ['読んで', '呼ぶ', '呼って', 'んで', 'で', '呼んでください']) expect(estJuste(q, [s])).toBe(false)
    expect(retourDe(q, ['読んで']).notes.join('')).toContain('lire')
    expect(p.exemples[2].some(e => e.jp.includes('呼んで'))).toBe(false)
    expect(p.resultats({ '2.0': ['読んで'], '2.0r': ['えらんで'] })[0]).toMatchObject({ juste: false, acquis: true })
  })

  it('accepte les deux causatifs-passifs, sans accepter le causatif seul', () => {
    const p = parcoursPour('g4-21')
    const q = p.exercices.find(x => x.question.phrase.includes('[待たされました]'))!.question
    for (const s of ['待たされました', '待たせられました', 'またせられました']) expect(estJuste(q, [s])).toBe(true)
    expect(estJuste(q, ['待たせました'])).toBe(false)
  })

  for (const id of lecons.filter(l => l.niveau === 4).map(l => l.id)) it(id + ' fait produire chaque règle et la teste à l’écoute', () => {
    const p = parcoursPour(id)
    const regles = p.exercices.filter(x => x.question.type === 'ecrire').map(x => x.regle)
    expect(new Set(regles)).toEqual(new Set(p.regles))
    expect(new Set(p.pilote!.comprehension.map(x => x.regle))).toEqual(new Set(p.regles))
    for (const ex of p.exercices.filter(x => x.question.type === 'ecrire')) {
      expect(ex.reprise?.type).toBe('ecrire')
      expect(ex.reprise?.phrase).not.toEqual(ex.question.phrase)
    }
  })
})

it('découpe les 23 chapitres N4 sans perdre de règle ni de page', () => {
  const chapitres = lecons.filter(l => l.niveau === 4)
  expect(chapitres).toHaveLength(23)
  for (const l of chapitres) {
    const p = parcoursPour(l.id), seances = seancesDe(l.id)
    expect(seances).toHaveLength(l.regles.length + 1)
    for (const x of p.exercices) {
      const q = x.question
      if (q.type === 'ecrire') {
        const exemples = p.exemples[x.page] ?? [], ecrites = [q, x.reprise].flatMap(e => e?.type === 'ecrire' ? [e.reponses[0]] : [])
        const vues = ecrites.filter(m => exemples.some(e => e.jp.includes(m)))
        // Deux formes en concurrence : les exemples montrent les deux, l'élève doit trancher.
        expect(vues, x.regle!).toEqual(['connecteurs', 'made-ni', 'aida-ni'].includes(x.regle!) ? ecrites : [])
      } else if (q.type === 'construire') {
        expect([q.phrase, ...q.variantes]).not.toContain(q.mots.join('') + '。')
      }
    }
    let page = 2
    for (const s of seances) {
      expect(s.debut).toBe(page)
      expect(s.fin - s.debut + 2).toBeLessThanOrEqual(8)
      if (s !== seances.at(-1)) {
        expect(p.pilote!.pages[s.fin - 2]).not.toHaveProperty('texte')
        expect(p.series[s.debut][0].regle).toBe(p.regles[seances.indexOf(s)])
      }
      page = s.fin + 1
    }
    expect(page).toBe(p.titres.length - 1)
    expect(seances.at(-1)!.debut).toBe(page - 3)
  }
  expect(seancesDe('g5-1')).toEqual([])
})

it('ne recopie jamais au mini-test une phrase déjà lue dans la séance, et change de situation à la reprise', () => {
  const nue = (s: string) => s.replace(/｛(.*?)\|.*?｝/g, '$1').replace(/[、。[\]]/g, '')
  const phrases = (q: QuestionJournee) => q.type === 'construire' ? [q.phrase, ...q.variantes] : q.type === 'choix' ? [q.choix[q.juste]] : [q.phrase]
  for (const l of lecons.filter(l => l.niveau === 4 && l.id !== 'g4-1' && l.id !== 'g4-21')) {
    const p = parcoursPour(l.id)
    for (const s of seancesDe(l.id).slice(0, -1)) {
      const vues = new Set<string>()
      for (let page = s.debut; page < s.fin; page++) {
        for (const e of p.exemples[page] ?? []) vues.add(nue(e.jp))
        for (const x of p.series[page]) if (x.question.type === 'ecrire') for (const q of [x.question, x.reprise!]) vues.add(nue(q.phrase))
      }
      for (const x of p.series[s.fin]) {
        expect(x.reprise?.type, x.regle!).toBe(x.question.type)
        const demandees = [x.question, x.reprise!].flatMap(phrases).map(nue)
        expect(new Set(demandees).size, x.regle!).toBe(demandees.length)
        for (const d of demandees) expect(vues.has(d), x.regle + ' : ' + d).toBe(false)
      }
    }
  }
})

it.each([
  ['g4-1', '返さなければ', '返さなくては'], ['g4-6', '暇なので', 'ひまですので'], ['g4-9', '行くなら', '行くのなら'],
  ['g4-9', '便利だし', '便利ですし'], ['g4-12', '買うために', '買うため'], ['g4-13', '来るかどうか', '来るか来ないか'],
  ['g4-16', '読んでいる', '読んでる'], ['g4-23', 'お持ちします', 'お持ちいたします'],
])('%s accepte aussi bien %s que %s au clavier', (id, prevue, autre) => {
  const questions = parcoursPour(id).exercices.flatMap(x => [x.question, x.reprise]).filter(q => q?.type === 'ecrire' && q.reponses[0] === prevue)
  expect(questions.length).toBeGreaterThan(0)
  for (const q of questions) expect(estJuste(q!, [autre])).toBe(true)
})

it.each([
  ['g4-7', '七時/まで/ここで/待ちます', 'ここで七時まで待ちます。'],
  ['g4-12', '家族の/ために/毎日/働きます', '毎日家族のために働きます。'],
])('%s accepte un autre ordre naturel pour %s', (id, mots, phrase) => {
  const q = parcoursPour(id).exercices.map(x => x.question).find(q => q.type === 'construire' && q.phrase === mots.replaceAll('/', '') + '。')!
  expect(q.type === 'construire' && q.variantes).toContain(phrase)
})
