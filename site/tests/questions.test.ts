import { beforeAll, describe, expect, it } from 'vitest'
import { apresReponse, cartesDues, choisirBloc, composerBloc, type Contexte } from '../src/logique/blocs'
import { cleGrammaire, cleLire, creerCalcul, type Carte, type Etat, type Rejouer } from '../src/logique/cartes'
import { choisirQuestions, choisirTextes, cleQuestion, composerSerie, effets, erreurs, graineTest, estimerNiveau, niveauAcquis, niveauSolide, questionsTest, resteTest, resultatTest, texteCarnet } from '../src/logique/questions'
import type { Entree, Question, TypeQuestion } from '../src/logique/types'
import { entree, JOUR, mots, point, question, T0 } from './outils'

let rejouer: Rejouer
beforeAll(async () => { rejouer = await creerCalcul() })

const carte = (cle: string, etat: Etat, due: number | null = null): Carte =>
  ({ cle, etat, due, intervalle: 5, rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0 })
const ctx = (c: Partial<Contexte> & { liste?: Carte[] }): Contexte =>
  ({ maintenant: new Date(T0), mots: mots(100), grammaire: [], questions: [], journal: [], son: true, audio: true, niveauVise: 4, ...c, cartes: new Map((c.liste ?? []).map((x) => [x.cle, x])) })
const rep = (id: string, juste: boolean, t: number, plus: Partial<Entree> = {}) => entree(cleQuestion(id), juste ? 'juste' : 'faux', t, { typeBloc: 'questions', ...plus })
const lot = (n: number, type: TypeQuestion, de = 0) => Array.from({ length: n }, (_, i) => question(`${type}-${i}`, { type, lien: cleLire(mots(100)[de + i].id) }))
const connues = (n: number) => mots(100).slice(0, n).map((m) => carte(cleLire(m.id), 'en_revision', T0 + 5 * JOUR))

describe('test de niveau', () => {
  const FORME = { lecture_kanji: 1, orthographe: 1, contexte: 1, paraphrase: 1, forme: 2, ordre: 1, lecture: 2, ecoute: 3 }
  /** Une réserve qui contient « fois » tests entiers. */
  const reserve = (fois: number): Question[] => [5, 4, 3].flatMap((niveau) => Object.entries(FORME).flatMap(([type, nb]) =>
    Array.from({ length: nb * fois }, (_, i) => question(`t${niveau}-${type}-${i}`, { type: type as TypeQuestion, niveau: niveau as 3, test: true }))))
  const test = reserve(1)
  const pool = reserve(10)
  const tirage = (graineTest: string, journal: Entree[] = [], niveauVise: 4 | 3 = 4) => questionsTest(ctx({ questions: pool, graineTest, journal, niveauVise }))
  const ids = (l: Question[]) => l.map((q) => q.id).sort()

  it('tire 24 questions dans la réserve, avec la même répartition à chaque niveau', () => {
    expect(pool).toHaveLength(360)
    for (const [vise, niveaux] of [[4, [5, 4]], [3, [4, 3]]] as const) {
      const tire = tirage('a', [], vise)
      expect(tire).toHaveLength(24)
      for (const niveau of niveaux) for (const [type, nb] of Object.entries(FORME)) expect(tire.filter((q) => q.niveau === niveau && q.type === type)).toHaveLength(nb)
      expect(tire.map((q) => q.niveau)).toEqual([...tire.map((q) => q.niveau)].sort((a, b) => b - a))
    }
  })
  it('change de questions d’un tirage à l’autre, et finit par toutes les utiliser', () => {
    expect(tirage('a')).toEqual(tirage('a'))
    const communes = ids(tirage('a')).filter((id) => ids(tirage('b')).includes(id))
    expect(communes.length).toBeLessThan(10)
    const tirages = Array.from({ length: 150 }, (_, i) => [...tirage(`g${i}`), ...tirage(`g${i}`, [], 3)])
    expect(new Set(tirages.flatMap(ids)).size).toBe(360)
  })
  it('garde le même tirage pendant le test, même en répondant dans le désordre', () => {
    const depart = tirage('a')
    const faites = depart.filter((_, i) => i % 3 === 1)
    const journal = faites.map((q, i) => rep(q.id, i % 2 === 0, T0 + i, { typeBloc: 'test' }))
    expect(ids([...faites, ...tirage('a', journal)])).toEqual(ids(depart))
  })
  it('compte un test déjà fait, quel que soit le tirage', () => {
    const journal = tirage('a').map((q, i) => rep(q.id, true, T0 + i, { typeBloc: 'test' }))
    expect(tirage('b', journal)).toEqual([])
    const lignes = resultatTest(pool, journal, 4)
    expect(lignes.reduce((n, l) => n + l.justes, 0)).toBe(24)
    expect(lignes.reduce((n, l) => n + l.total, 0)).toBe(24)
  })
  it('ne remplace pas une question signalée pendant le test', () => {
    const [q, ...reste] = tirage('a')
    expect(ids(tirage('a', [entree(cleQuestion(q.id), 'signale', T0, { typeBloc: 'test' })]))).toEqual(ids(reste))
  })
  it('le tirage dépend de l’appareil qui a commencé le test et de la remise à zéro', () => {
    const debut = [rep('x', true, T0 + 5, { typeBloc: 'test', appareil: 'mac' }), rep('y', true, T0, { typeBloc: 'test', appareil: 'iphone' })]
    expect(graineTest([], 'mac')).not.toBe(graineTest([], 'iphone'))
    expect(graineTest(debut, 'mac')).toBe(graineTest(debut, 'iphone'))
    expect(graineTest(debut, 'mac')).toBe(graineTest([], 'iphone'))
    expect(graineTest([], 'mac', '2027-01-11T12:00:00.000Z')).not.toBe(graineTest([], 'mac'))
  })

  it('reprend où il en était', () => {
    const journal = test.slice(0, 5).map((q, i) => rep(q.id, true, T0 + i, { typeBloc: 'test' }))
    expect(ids(questionsTest(ctx({ questions: test, journal })))).toEqual(ids(test.slice(5).filter((q) => q.niveau !== 3)))
    expect(composerBloc('test', ctx({ questions: test, journal }))).toHaveLength(19)
  })
  it('sans le son, l’écoute attend et le reste se fait', () => {
    const reste = questionsTest(ctx({ questions: test, audio: false }))
    expect(reste).toHaveLength(18)
    const journal = reste.map((q, i) => rep(q.id, true, T0 + i, { typeBloc: 'test' }))
    expect(choisirBloc(ctx({ questions: test, journal, audio: false, mots: [] }))).toBeNull()
    expect(choisirBloc(ctx({ questions: test, journal, mots: [] }))).toBe('test')
  })
  it('passe avant le tri, en alternance avec le reste', () => {
    expect(choisirBloc(ctx({ questions: test }))).toBe('test')
    expect(choisirBloc(ctx({ questions: test, journal: [rep(test[0].id, true, T0 - 1, { typeBloc: 'test' })] }))).toBe('tri')
  })
  it('garde la première réponse et ne compte pas une question signalée', () => {
    const journal = [rep('t5-forme-0', false, T0, { typeBloc: 'test' }), rep('t5-forme-0', true, T0 + JOUR), rep('t5-forme-1', true, T0 + 1, { typeBloc: 'test' }),
      rep('t5-ordre-0', false, T0 + 2, { typeBloc: 'test' }), entree(cleQuestion('t5-ordre-0'), 'signale', T0 + 3, { typeBloc: 'test' })]
    expect(resultatTest(test, journal, 4).find((r) => r.niveau === 5 && r.competence === 'grammaire')).toEqual({ niveau: 5, competence: 'grammaire', justes: 1, faites: 2, total: 2 })
  })
  it('donne le plus haut niveau solide, sans sauter de niveau ni conclure trop tôt', () => {
    const tout = (faux: string[]) => resultatTest(test, test.map((q, i) => rep(q.id, !faux.includes(q.id), T0 + i, { typeBloc: 'test' })), 4)
    expect(niveauSolide(tout([]), 'grammaire')).toBe(3)
    expect(niveauSolide(tout(['t4-forme-0', 't4-forme-1']), 'grammaire')).toBe(5)
    expect(niveauSolide(tout(['t5-forme-0', 't5-forme-1']), 'grammaire')).toBe('aucun')
    expect(niveauSolide(resultatTest(test, [], 4), 'grammaire')).toBeNull()
  })

  const repondre = (qs: Question[], faux: string[] = []) => qs.map((q, i) => rep(q.id, !faux.includes(q.id), T0 + i, { typeBloc: 'test' }))
  const niveaux = (l: { niveau: number }[]) => [...new Set(l.map((x) => x.niveau))]
  const rates = (niveau: number, ...types: TypeQuestion[]) => test.filter((q) => q.niveau === niveau && types.includes(q.type)).map((q) => q.id)
  const VOCABULAIRE = ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase'] as const
  /** Répond question après question, comme sur le site : la suite dépend des réponses. */
  const passer = (niveauVise: 5 | 4 | 3, faux: string[] = []) => {
    const journal: Entree[] = []
    for (let i = 0; i < 60; i++) {
      const q = questionsTest(ctx({ questions: test, niveauVise, journal: [...journal] }))[0]
      if (!q) break
      journal.push(rep(q.id, !faux.includes(q.id), T0 + i, { typeBloc: 'test' }))
    }
    return { journal, niveaux: journal.map((e) => test.find((q) => cleQuestion(q.id) === e.element)!.niveau) }
  }
  it('en visant le N4, pose le N5 puis le N4', () => {
    expect(passer(4).niveaux).toEqual([...Array(12).fill(5), ...Array(12).fill(4)])
    expect(passer(4, test.map((q) => q.id)).niveaux).toEqual(passer(4).niveaux)
  })
  it('en visant le N5, ne pose que le N5', () => {
    expect(passer(5).niveaux).toEqual(Array(12).fill(5))
    expect(niveaux(resultatTest(test, passer(5).journal, 5))).toEqual([5])
  })
  it('en visant le N3, commence par le N4, puis monte au N3 ou descend au N5 selon la partie', () => {
    expect(passer(3).niveaux).toEqual([...Array(12).fill(4), ...Array(12).fill(3)])
    expect(passer(3, test.map((q) => q.id)).niveaux).toEqual([...Array(12).fill(4), ...Array(12).fill(5)])
    const { journal } = passer(3, rates(4, 'forme'))
    expect(journal).toHaveLength(24)
    const l = resultatTest(test, journal, 3)
    expect(l.filter((x) => x.competence === 'grammaire').map((x) => x.niveau)).toEqual([5, 4])
    expect(l.filter((x) => x.competence === 'vocabulaire').map((x) => x.niveau)).toEqual([4, 3])
    expect(niveauSolide(l, 'grammaire')).toBe(5)
  })
  it('garde les réponses quand l’objectif change', () => {
    const { journal } = passer(4)
    expect(questionsTest(ctx({ questions: test, niveauVise: 3, journal })).map((q) => q.niveau)).toEqual(Array(12).fill(3))
    expect(niveaux(resultatTest(test, journal, 3))).toEqual([5, 4, 3])
    // Un N3 déjà commencé se finit, même si le N4 est raté.
    const n4 = test.filter((q) => q.niveau === 4), n3 = test.filter((q) => q.niveau === 3)
    expect(niveaux(questionsTest(ctx({ questions: test, niveauVise: 3, journal: repondre([...n4, n3[0]], rates(4, ...VOCABULAIRE)) })).filter((q) => (VOCABULAIRE as readonly string[]).includes(q.type)))).toEqual([3])
  })
  it('estime le niveau sur le vocabulaire et la grammaire, le plus faible décide', () => {
    const estime = (vise: 5 | 4 | 3, faux: string[] = []) => estimerNiveau(resultatTest(test, passer(vise, faux).journal, vise))
    expect(estime(5)).toBe(5)
    expect(estime(5, rates(5, 'forme'))).toBe('aucun')
    expect(estime(4)).toBe(4)
    expect(estime(4, rates(4, 'forme'))).toBe(5)
    expect(estime(4, rates(5, 'forme'))).toBe('aucun')
    expect(estime(4, rates(5, 'lecture', 'ecoute'))).toBe(4)
    expect(estime(3)).toBe(3)
    expect(estime(3, rates(3, ...VOCABULAIRE))).toBe(4)
    expect(estime(3, rates(4, 'forme'))).toBe(5)
    expect(estime(3, [...rates(4, 'forme'), ...rates(5, 'forme')])).toBe('aucun')
    expect(estimerNiveau(resultatTest(test, passer(4).journal.slice(0, 18), 4))).toBeNull()
  })
  describe('niveau acquis', () => {
    const n5 = mots(12, 5)
    const controles = n5.map((m, i) => question(`c${i}`, { lien: cleLire(m.id) }))
    const acquis = (niveauVise: 5 | 4 | 3, journal: Entree[]) => niveauAcquis({ questions: [...test, ...controles], mots: n5, grammaire: [], journal, niveauVise })
    const controle = (nb: number, juste: boolean, de = 0) => Array.from({ length: nb }, (_, i) => rep(`c${de + i}`, juste, T0 + JOUR + (de + i) * 1000, { typeBloc: 'questions' }))
    it('vient du test fini, sans jamais atteindre le niveau visé', () => {
      expect(acquis(4, [])).toBeUndefined()
      expect(acquis(5, passer(5).journal)).toBeUndefined()
      expect(acquis(4, passer(4).journal)).toBe(5)
      expect(acquis(3, passer(3).journal)).toBe(4)
      expect(acquis(3, passer(3, rates(4, 'forme')).journal)).toBe(5)
      expect(acquis(4, passer(4, rates(5, 'forme')).journal)).toBeUndefined()
    })
    it('se perd quand les questions de contrôle sont ratées', () => {
      const { journal } = passer(4)
      expect(acquis(4, [...journal, ...controle(5, false)])).toBe(5)
      expect(acquis(4, [...journal, ...controle(6, false)])).toBeUndefined()
      expect(acquis(4, [...journal, ...controle(2, false), ...controle(6, true, 2)])).toBe(5)
    })
    it('ne regarde pas les mots déjà travaillés', () => {
      const travail = n5.map((m) => entree(cleLire(m.id), 'su', T0))
      expect(acquis(4, [...passer(4).journal, ...travail, ...controle(8, false)])).toBe(5)
    })
  })
})

describe('effets d’une réponse', () => {
  const q = question('a', { lien: 'mot:犬|いぬ' })
  it('une faute marque la carte ratée, une réussite ne compte pas comme révision', () => {
    expect(effets('questions', q, false)).toEqual([{ element: 'q:a', resultat: 'faux' }, { element: 'mot:犬|いぬ', resultat: 'rate' }])
    expect(effets('questions', q, true)).toEqual([{ element: 'q:a', resultat: 'juste' }])
    expect(effets('test', question('b'), false)).toEqual([{ element: 'q:b', resultat: 'faux' }])
  })
  it('en leçon de grammaire, la réponse va à la fiche', () => {
    expect(effets('grammaire', question('f', { type: 'forme', lien: 'gram:te' }), true)).toEqual([{ element: 'gram:te', resultat: 'su' }])
  })
  it('une fiche apprise revient le lendemain et n’a jamais de carte à l’oreille', () => {
    const c = rejouer('gram:te', [entree('gram:te', 'a_apprendre', T0), entree('gram:te', 'su', T0 + 1000, { typeBloc: 'grammaire' })])!
    expect([c.etat, c.due]).toEqual(['apprise', new Date(2027, 0, 12, 4).getTime()])
    expect(rejouer('gram:te', [entree('gram:te', 'su', T0), entree('gram:te', 'su', T0 + 5 * JOUR), entree('gram:te', 'su', T0 + 20 * JOUR)])!.ecouteDepuis).toBeNull()
  })
})

describe('bloc de questions', () => {
  it('ne porte que sur des mots déjà travaillés', () => {
    const questions = lot(20, 'contexte')
    expect(choisirQuestions(ctx({ questions, liste: connues(4) }))).toEqual([])
    expect(choisirQuestions(ctx({ questions, liste: mots(100).map((m) => carte(cleLire(m.id), 'a_apprendre')) }))).toEqual([])
    expect(choisirQuestions(ctx({ questions, liste: connues(12) }))).toHaveLength(8)
  })
  it('commence par un type jamais vu, puis le plus faible', () => {
    const questions = [...lot(10, 'contexte'), ...lot(10, 'paraphrase', 10), ...lot(10, 'orthographe', 20)]
    const vu = (type: string, juste: boolean) => Array.from({ length: 3 }, (_, i) => rep(`${type}-${i}`, juste, T0 - 3 * JOUR + i))
    const types = (journal: Entree[]) => choisirQuestions(ctx({ questions, journal, liste: connues(30) })).map((q) => q.type)
    expect(types([...vu('contexte', false), ...vu('orthographe', true)]).slice(0, 6)).toEqual([...Array(5).fill('paraphrase'), 'contexte'])
    expect(types([...vu('contexte', true), ...vu('orthographe', false), ...vu('paraphrase', true)])[0]).toBe('orthographe')
  })
  it('écarte les questions signalées, celles du jour et celles du test', () => {
    const questions = lot(8, 'contexte')
    const ids = (journal: Entree[], q = questions) => choisirQuestions(ctx({ questions: q, journal, liste: connues(8) })).map((x) => x.id)
    expect(ids([entree('q:contexte-0', 'signale', T0 - 9 * JOUR, { typeBloc: 'questions' }), rep('contexte-1', true, T0 - 1000)]).sort()).toEqual([2, 3, 4, 5, 6, 7].map((i) => `contexte-${i}`))
    expect(ids([], questions.map((q) => ({ ...q, test: true })))).toEqual([])
  })
})

describe('contrôle des niveaux acquis', () => {
  const n4 = mots(12, 4), n5 = mots(6, 5)
  const questions = [...n4.map((m, i) => question(`q4-${i}`, { lien: cleLire(m.id) })), ...n5.map((m, i) => question(`q5-${i}`, { lien: cleLire(m.id) }))]
  const travaillees = (n: number) => n4.slice(0, n).map((m) => carte(cleLire(m.id), 'en_revision', T0 + 5 * JOUR))
  const choisies = (plus: Partial<Contexte> & { liste?: Carte[] } = {}) =>
    choisirQuestions(ctx({ mots: [...n4, ...n5], questions, acquis: 5, liste: travaillees(12), ...plus })).map((q) => q.id)
  const controle = (ids: string[]) => ids.filter((id) => id.startsWith('q5'))

  it('ajoute deux questions au plus, dans un bloc de huit', () => {
    expect(choisies()).toHaveLength(8)
    expect(controle(choisies())).toHaveLength(2)
    expect(controle(choisies({ acquis: undefined }))).toEqual([])
  })
  it('ne suffit pas à faire un bloc', () => expect(choisies({ liste: travaillees(4) })).toEqual([]))
  it('passe d’abord par les questions jamais posées, et laisse les signalées', () => {
    const journal = [0, 1, 2].map((i) => rep(`q5-${i}`, true, T0 - 2 * JOUR)).concat(entree('q:q5-3', 'signale', T0 - 2 * JOUR, { typeBloc: 'questions' }))
    expect(controle(choisies({ journal })).sort()).toEqual(['q5-4', 'q5-5'])
  })
  it('laisse les mots qui ont déjà une carte', () => {
    const liste = [...travaillees(12), ...n5.map((m) => carte(cleLire(m.id), 'a_apprendre'))]
    expect(controle(choisies({ liste }))).toEqual([])
  })
})

describe('carnet d’erreurs', () => {
  const questions = [question('a'), question('k', { type: 'orthographe' })]
  const ids = (journal: Entree[], q = questions) => erreurs(q, journal, new Date(T0 + 9 * JOUR)).map((e) => e.question.id)
  it('garde une faute jusqu’à deux réussites à des jours différents', () => {
    expect(ids([rep('a', false, T0)])).toEqual(['a'])
    expect(ids([rep('a', false, T0), rep('a', true, T0 + 1000), rep('a', true, T0 + 2000)])).toEqual(['a'])
    expect(ids([rep('a', false, T0), rep('a', true, T0 + 1000), rep('a', true, T0 + JOUR)])).toEqual([])
    expect(ids([rep('a', false, T0), rep('a', true, T0 + 1000), rep('a', false, T0 + JOUR), rep('a', true, T0 + 2 * JOUR)])).toEqual(['a'])
  })
  it('oublie une question signalée ou retirée du contenu', () => {
    expect(ids([rep('a', false, T0), entree('q:a', 'signale', T0 + 1, { typeBloc: 'questions' }), rep('disparue', false, T0)])).toEqual([])
  })
  it('lance une série sur une seule cause, sans les fautes déjà refaites aujourd’hui', () => {
    const serie = (cause: 'mot' | 'kanji', plus: Entree[] = []) => composerSerie(cause, ctx({ questions, journal: [rep('a', false, T0 - JOUR), rep('k', false, T0 - JOUR), ...plus] }))
    expect(serie('kanji')).toEqual([{ genre: 'qcm', cle: 'q:k' }])
    expect(serie('mot', [rep('a', true, T0 - 1000)])).toEqual([])
  })
})

describe('annonce du test', () => {
  const questions = ['a', 'b', 'c'].map((id) => question(id, { test: true }))
  const reste = (journal: Entree[] = []) => resteTest(ctx({ questions, journal }))
  const test = { typeBloc: 'test' as const }
  it('dit combien de questions attendent, puis combien il en reste', () => {
    const pool = [question('m', { test: true }), question('f', { type: 'forme', test: true }), question('g', { type: 'forme', test: true })]
    expect(resteTest(ctx({ questions: pool }))).toEqual({ nb: 3, commence: false, texte: '3 questions' })
    expect(resteTest(ctx({ questions: pool, journal: [rep('m', true, T0, test)] }))).toEqual({ nb: 2, commence: true, texte: '2 questions restantes' })
    expect(resteTest(ctx({ questions: pool, journal: [rep('m', true, T0, test), rep('f', false, T0 + 1, test)] })).texte).toBe('1 question restante')
  })
  it('met « question » au singulier, et ne reste rien une fois fini', () => {
    expect(reste().texte).toBe('1 question')
    expect(reste([rep('a', true, T0, test)]).nb).toBe(0)
  })
  it('n’est pas commencé par un simple signalement', () => {
    expect(reste([entree('q:a', 'signale', T0, test)]).commence).toBe(false)
  })
})

describe('annonce du carnet', () => {
  const questions = ['a', 'b'].map((id) => question(id))
  const texte = (journal: Entree[]) => texteCarnet(erreurs(questions, journal, new Date(T0)))
  const fautes = [rep('a', false, T0 - JOUR), rep('b', false, T0 - JOUR)]
  it('compte ce qui reste à revoir aujourd’hui', () => {
    expect(texte([])).toBe('Rien à revoir')
    expect(texte(fautes)).toBe('2 à revoir')
    expect(texte([...fautes, rep('a', true, T0 - 2000)])).toBe('1 à revoir')
    expect(texte([...fautes, rep('a', true, T0 - 2000), rep('b', true, T0 - 1000)])).toBe('Terminé pour aujourd’hui')
  })
})

describe('grammaire', () => {
  const grammaire = [point('p1'), point('p2'), point('p3', 4)]
  const questions = grammaire.flatMap((p) => Array.from({ length: 4 }, (_, i) => question(`forme:${p.id}:${i}`, { type: 'forme', lien: cleGrammaire(p.id) })))
  it('se trie avec les mots, puis s’apprend en un bloc : une fiche et quatre phrases', () => {
    expect(composerBloc('tri', ctx({ grammaire, questions })).slice(0, 4).map((e) => e.cle.slice(0, 7))).toEqual(['gram:p1', 'gram:p2', 'gram:p3', 'mot:m5-'])
    const c = ctx({ mots: [], grammaire, questions, liste: [carte('gram:p1', 'connu', T0 + JOUR), carte('gram:p2', 'a_apprendre'), carte('gram:p3', 'connu', T0 + JOUR)] })
    expect(choisirBloc(c)).toBe('grammaire')
    const bloc = composerBloc('grammaire', c)
    expect(bloc[0]).toEqual({ genre: 'voir', cle: 'gram:p2' })
    expect(bloc.slice(1).map((e) => e.genre + e.cle).sort()).toEqual([0, 1, 2, 3].map((i) => `qcmq:forme:p2:${i}`))
    expect(apresReponse(bloc, 1, true)).toHaveLength(6)
  })
  it('se révise avec les mots', () => {
    expect(cartesDues(ctx({ grammaire, liste: [carte('gram:p1', 'en_revision', T0 - 1), carte('gram:absent', 'en_revision', T0 - 1)] })).map((c) => c.cle)).toEqual(['gram:p1'])
  })
})

describe('remise à zéro', () => {
  const [a, b] = ['2027-01-11T12:00:00.000Z', '2027-01-11T12:00:01.000Z']
  it('change les questions choisies, pareil sur tous les appareils', () => {
    const choix = (graine: string) => choisirQuestions(ctx({ graine, questions: lot(60, 'contexte'), liste: connues(60) })).map((q) => q.id)
    expect(choix(a)).toHaveLength(8)
    expect(choix(a)).toEqual(choix(a))
    expect(choix(a)).not.toEqual(choix(b))
  })
  it('change les textes et les dialogues choisis', () => {
    for (const [bloc, type] of [['lecture', 'lecture_courte'], ['ecoute', 'ecoute_reponse']] as const) {
      const questions = Array.from({ length: 30 }, (_, i) => question(`${type}-${i}`, { type }))
      const choix = (graine: string) => choisirTextes(bloc, ctx({ graine, questions })).map((q) => q.id)
      expect(choix(a).length).toBeGreaterThan(0)
      expect(choix(a)).toEqual(choix(a))
      expect(choix(a)).not.toEqual(choix(b))
    }
  })
  it('garde les questions déjà vues après les nouvelles', () => {
    const questions = lot(20, 'contexte')
    const journal = questions.slice(0, 12).map((q, i) => rep(q.id, true, T0 - 3 * JOUR + i))
    const choix = choisirQuestions(ctx({ graine: a, questions, journal, liste: connues(20) })).map((q) => q.id)
    expect(new Set(choix)).toEqual(new Set(questions.slice(12).map((q) => q.id)))
  })
})
