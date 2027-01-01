import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { aIntrus, champs, cleNouvelEssai, estJuste, retourDe, sansLectures, solution, type QuestionJournee, type Reponses } from '../src/logique/journee'
import { aParcours, parcoursPour, seancesDe } from '../src/logique/parcours/moteur'
import { nombreSeances } from '../src/logique/parcours/catalogue'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'

const lire = (nom: string) => JSON.parse(readFileSync('public/contenu/' + nom, 'utf8'))
const { lecons }: ContenuGrammaire = lire('lecons-grammaire.json')
const index: Record<string, string[]> = lire('sons-parcours.json')
/** Tous les chapitres du nouveau parcours, puis ceux qui viennent des sources éditoriales. */
const riches = lecons.filter(l => aParcours(l.id) && l.id !== 'g5-1')
const ateliers = riches.filter(l => l.id !== 'g4-1' && l.id !== 'g4-21')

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
  expect(lecons.filter(l => aParcours(l.id)).map(l => l.id).sort()).toEqual(lecons.filter(l => l.niveau !== 3).map(l => l.id).sort())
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

  for (const id of riches.map(l => l.id)) it(id + ' fait produire chaque règle et la teste à l’écoute', () => {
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

it('découpe les 18 chapitres N5 et les 23 chapitres N4 sans perdre de règle ni de page', () => {
  expect([5, 4].map(n => riches.filter(l => l.niveau === n).length)).toEqual([18, 23])
  for (const l of riches) {
    const p = parcoursPour(l.id), seances = seancesDe(l.id)
    expect(seances).toHaveLength(nombreSeances(l.id))
    const traitees = seances.slice(0, -1).map(s => p.series[s.debut][0].regle)
    expect([...new Set(traitees)]).toEqual(p.regles)
    expect(seances.map(s => s.numero).sort((a, b) => a - b)).toEqual(seances.map((_, i) => i + 1))
    for (const x of p.exercices) {
      const q = x.question
      if (q.type === 'ecrire') {
        const exemples = p.exemples[x.page] ?? [], ecrites = [q, x.reprise].flatMap(e => e?.type === 'ecrire' ? [e.reponses[0]] : [])
        const vues = ecrites.filter(m => exemples.some(e => e.jp.includes(m)))
        // Deux formes en concurrence : les exemples montrent les deux, l'élève doit trancher.
        expect(vues, x.regle!).toEqual(exemples.length > 0 && ['connecteurs', 'made-ni', 'aida-ni', 'ageru-morau'].includes(x.regle!) ? ecrites : [])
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
        expect(p.regles).toContain(p.series[s.debut][0].regle)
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
  for (const l of ateliers) {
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
  ['g5-15', '会社員じゃありません', '会社員ではないです'], ['g5-17', '海へ', 'うみに'], ['g5-3', '八時から', '8時から'], ['g5-5', 'バスより', 'ばすより'],
  ['g5-10', '雨ですから', '雨だから'], ['g5-9', '読んでいません', '読んでないです'], ['g5-10', '八時ごろ', '８時ごろ'],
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

describe('bilan : première réponse, variante, correction', () => {
  const p = parcoursPour('g4-2')
  const trouver = (r: Reponses, id: string) => p.resultats(r).find(x => x.id === id)!
  const avec = p.exercices.find(x => x.reprise)!, sans = p.exercices.find(x => !x.reprise)!
  const bonne = (q: QuestionJournee) => bonnes(q)[0]
  /** Répond encore, comme l'écran. */
  const encore = (r: Reponses, ex: typeof avec, rep: string[]) => ({ ...r, [cleNouvelEssai(ex, r)]: rep })

  it('la même question refaite est corrigée, jamais réussie', () => {
    const r = encore({ [sans.id]: [] }, sans, bonne(sans.question))
    expect(trouver(r, sans.id)).toMatchObject({ juste: false, acquis: false, corrige: true })
    // Une place enregistrée avant ce changement.
    expect(trouver({ [sans.id]: [], [sans.id + 'r']: bonne(sans.question) }, sans.id)).toMatchObject({ acquis: false, corrige: true })
  })
  it('la variante réussie du premier coup compte', () => {
    const r = encore({ [avec.id]: [] }, avec, bonne(avec.reprise!))
    expect(trouver(r, avec.id)).toMatchObject({ juste: false, acquis: true, corrige: false })
  })
  it('la variante ratée puis répétée est corrigée, et reste une seule ligne', () => {
    let r = encore({ [avec.id]: [] }, avec, [])
    expect(trouver(r, avec.id)).toMatchObject({ acquis: false, corrige: false })
    r = encore(r, avec, bonne(avec.reprise!))
    r = encore(r, avec, bonne(avec.reprise!))
    expect(trouver(r, avec.id)).toMatchObject({ acquis: false, corrige: true })
    expect(r[avec.id + 'r']).toEqual([])
    expect(p.resultats(r).filter(x => x.acquis || x.corrige)).toHaveLength(1)
    expect(p.fileJournee(avec.page, r).filter(x => x.id.startsWith(avec.id))).toHaveLength(2)
  })
})

it('reprend la finale de Préparer une fête après l’ajout de deux intrus', () => {
  const p = parcoursPour('g4-7')
  const reponses = { '13.0': ['みんなが', '来る', '前に', '部屋を', '片付けて', 'おきます'] }
  const anciennePlace = { page: 13, rang: 1, reponses }
  const s = p.reprendre(anciennePlace)
  expect(s).toEqual(anciennePlace)
  const file = p.fileJournee(s.page, s.reponses)
  expect(file[0].juste).toBe(true)
  expect(file[s.rang].regle).toBe('te-aru')
  const q = file[s.rang].question
  if (q.type !== 'construire') throw Error('te-aru')
  expect(q.mots).toEqual(expect.arrayContaining(['あります', 'おきます']))
  expect(estJuste(q, ['お皿は', 'もう', 'テーブルの上に', '並べて', 'おきます'])).toBe(false)
})

it('les finales choisies ont un morceau en trop, refusé et expliqué', () => {
  const attendus: Record<string, string> = {
    'ka-ne-yo': 'よ', 'kore-kono': 'これ', 'wa-ga': 'は', masu: 'ました', mo: 'は', 'ga-suki': 'を', 'aru-iru': 'います', 'i-adj': 'でした', 'yori-hou': 'いちばん',
    'forme-dico': '見ます', 'forme-te': '読む', 'te-lien': '新しいと', 'ku-ni-verbe': 'きれいな', tai: '行く', 'ni-iku': '買うに', 'forme-nai': 'ない', 'te-kudasai': '行って',
    'te-kara': '食べた', 'mou-mada': 'もう', 'kara-cause': 'けど', 'goro-gurai': 'ごろ', toki: 'な', tari: 'します', 'ageru-morau': 'もらいました', 'nanika-nanimo': '何も',
    'no-ga': 'が', 'amari-zenzen': '食べます', dake: 'も',
    'hou-ga-ii': '休んで', sugiru: '働いて', 'n-desu': 'なんです', tsumori: '登ろう', 'you-to-omou': 'つもりです', 'ta-koto-ga-aru': '登る',
    connecteurs: 'それで、', potentiel: '走ります', node: 'のに', 'te-shimau': 'おきました', 'te-oku': 'あります', 'te-aru': 'おきます',
    'to-condition': '曲がっても', 'to-iu': 'の', nara: 'と', 'yasui-nikui': 'にくいです', shi: '安いのに', tara: '降ると', 'te-mo': '悪かったら',
    ba: '話しても', 'tara-ii': 'しても', nagara: 'してから', 'tame-ni': '入った', 'you-ni-but': 'ので',
    'you-ni-iu': 'と', 'ka-dou-ka': 'なら', 'sou-da-apparence': 'なる', 'sou-da-ouidire': '降った', 'te-iku-kuru': 'いきましょうか',
    hazu: 'はずがありません', kamoshirenai: 'はずです', 'you-da': 'そうです', tokoro: '乗った', 'ta-bakari': 'だけです',
    'te-miru': 'おいてください', 'hajimeru-owaru': '終わりました', noni: 'ので', 'hodo-nai': '安いです', 'shika-nai': '料理だけ',
    'te-itadakemasen-ka': 'あげませんか', passif: '取って', mama: 'つけない', 'te-hoshii': '入れたいんです',
    'keigo-respect': 'まいりましたか', 'keigo-humble': 'いらっしゃいます',
    'koto-ni-suru': 'ことになりました', 'you-ni-naru': 'ようになりました', 'made-ni': 'まで', 'te-ageru-kureru': 'くれました', 'aida-ni': '間',
  }
  const vus: Record<string, string> = {}
  for (const l of ateliers) for (const { regle, question: q } of parcoursPour(l.id).pilote!.fin.exercices) {
    if (q.type !== 'construire') continue
    const solutions = bonnes(q), bon = solutions[0], reste = q.mots.filter(m => !bon.includes(m))
    expect(aIntrus(q), regle!).toBe(reste.length > 0)
    if (!reste.length && l.niveau === 5) continue
    expect(reste, regle!).toHaveLength(1)
    const [intrus] = reste
    vus[regle!] = intrus
    expect(estJuste(q, q.mots.filter(m => m !== intrus)), regle!).toBe(false)
    for (const ordre of solutions) {
      expect(ordre, regle!).not.toContain(intrus)
      expect(retourDe(q, ordre).notes).toHaveLength(1)
      // L'intrus est refusé avec une explication, qu'il remplace un morceau ou s'ajoute à la réponse.
      for (let i = 0; i <= ordre.length; i++) {
        const ajout = [...ordre.slice(0, i), intrus, ...ordre.slice(i)]
        expect(estJuste(q, ajout)).toBe(false)
        expect(retourDe(q, ajout).notes).toHaveLength(2)
        if (i < ordre.length) {
          const remplacement = [...ordre.slice(0, i), intrus, ...ordre.slice(i + 1)]
          expect(estJuste(q, remplacement)).toBe(false)
          expect(retourDe(q, remplacement).notes).toHaveLength(2)
        }
      }
    }
  }
  expect(vus).toEqual(attendus)
})

it.each([
  ['nasai', '起きなさい', '起きるな', 'interdiction', 2],
  ['nasai', 'つくな', 'つきなさい', 'mentir', 2],
  ['causatif-passif', '練習させられました', '練習させました', 'ta mère', 6],
  ['causatif-passif', '掃除させられました', '掃除させました', 'ton père', 6],
] as const)('Des parents sévères, %s distingue %s de %s dans chaque ordre accepté', (regle, bon, intrus, indice, total) => {
  const x = parcoursPour('g4-21').pilote!.fin.exercices.find(x => x.regle === regle && x.question.type === 'construire')!
  const q = [x.question, x.reprise].find(q => q?.type === 'construire' && q.mots.includes(bon))
  if (q?.type !== 'construire') throw Error(bon)
  expect(aIntrus(q)).toBe(true)
  expect(q.mots).toContain(intrus)
  const ordres = bonnes(q)
  expect(ordres).toHaveLength(total)
  for (const ordre of ordres) {
    expect(ordre).not.toContain(intrus)
    expect(estJuste(q, ordre)).toBe(true)
    const faux = ordre.map(m => m === bon ? intrus : m)
    expect(estJuste(q, faux)).toBe(false)
    expect(retourDe(q, faux).notes[0]).toContain(indice)
    expect(retourDe(q, ordre).notes).toEqual([q.pourquoi])
  }
})

it('chaque nuance a trois choix, mélangés à l’écran sans déplacer les réponses enregistrées', () => {
  const places = [0, 0, 0]
  let total = 0
  for (const l of ateliers) for (const x of parcoursPour(l.id).exercices.filter(x => x.nom === 'La nuance')) {
    for (const q of [x.question, x.reprise!]) {
      if (q.type !== 'choix') throw Error(x.regle!)
      expect(q.choix, x.regle!).toHaveLength(3)
      expect([...q.ordre!].sort()).toEqual([0, 1, 2])
      // Les deux premiers rangs sont ceux d'avant le troisième choix.
      expect(q.juste).toBeLessThan(2)
      expect(retourDe(q, ['2']).notes).toHaveLength(2)
      expect(retourDe(q, [String(q.juste)]).notes).toHaveLength(1)
      places[q.ordre!.indexOf(q.juste)]++
      total++
    }
  }
  expect(total).toBe(186)
  for (const n of places) expect(n).toBeGreaterThan(45)
})

it('repose une construction dont la phrase a changé, sans toucher aux autres réponses', () => {
  const p = parcoursPour('g4-18')
  const ex = p.exercices.find(x => x.regle === 'hodo-nai' && x.nom === 'Construire la phrase')!
  const nuance = p.exercices.find(x => x.regle === 'hodo-nai' && x.nom === 'La nuance')!
  const s = p.reprendre({ page: ex.page, rang: 1, reponses: { [nuance.id]: ['0'], [ex.id]: ['今日は', '昨日', 'ほど', '暑くないです'] } })
  expect(s).toEqual({ page: ex.page, rang: 1, reponses: { [nuance.id]: ['0'] } })
})

it('les phrases à écrire en révision ne recopient pas la leçon', () => {
  const { regles }: ContenuGrammaire = lire('lecons-grammaire.json')
  // Le lexique écrit les particules comme elles se prononcent.
  const nue = (s: string) => s.replace(/[はわをおへえ、。！？「」…\s]/g, '')
  for (const l of lecons.filter(l => aParcours(l.id))) {
    const p = parcoursPour(l.id)
    const enKana = (jp: string) => nue(p.motsDe(jp).map(m => p.lexique[m]?.[0] ?? m).join(''))
    const vues = new Set([...l.dialogue.map(d => sansLectures(d.jp)), ...Object.values(p.exemples).flat().map(e => e.jp),
      ...p.exercices.flatMap(x => [x.question, x.reprise]).flatMap(q => q && q.type !== 'choix' ? [solution(q)] : [])].map(enKana))
    for (const id of l.regles) for (const e of [regles[id].produire, regles[id].rappel]) {
      const phrase = nue(e.phrase.replace(/｛.+?\|(.+?)｝/g, '$1').replace('（　）', e.reponses[0]))
      for (const v of vues) if (v.length > 3) expect(v.includes(phrase) || (phrase.includes(v) && v.length > phrase.length * .7), id + ' : ' + phrase + ' / ' + v).toBe(false)
    }
  }
})
