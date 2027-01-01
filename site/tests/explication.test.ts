import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { autresChoix, kanjiExpliques, lecturesDansMot, lireExplication, morceauxEnOrdre, phrasesCles, phrasesMot, preuves, raisonsKanji, surligner, traductionDe } from '../src/logique/explication'
import type { Lecon } from '../src/logique/lecons'
import type { Mot, Question } from '../src/logique/types'
import { question } from './outils'

const mot = (ecriture: string, lecture: string): Mot => ({ id: `${ecriture}|${lecture}`, ecriture, lecture, niveau: 4, sens: ['x'], kanji: [] })
const q = question('a', { type: 'lecture_kanji', lien: 'mot:正しい|ただしい', choix: ['A', 'B', 'C', 'D'], raisons: ['r1', 'r2', 'r1'], explication: '正しい : juste\nTraduit.' })

describe('correction', () => {
  it('sépare la traduction de l’explication', () => {
    expect(lireExplication(q)).toEqual({ lignes: ['正しい : juste'], traduction: 'Traduit.' })
    expect(lireExplication({ ...q, type: 'lecture' })).toEqual({ lignes: ['正しい : juste', 'Traduit.'] })
    expect(lireExplication({ ...q, explication: 'Seule.' })).toEqual({ lignes: ['Seule.'] })
    expect(lireExplication({ ...q, type: 'ordre', explication: 'Phrase。\nば〜ほど : plus… plus. Plus on lit, plus on aime.' })).toEqual({ lignes: ['Phrase。', 'ば〜ほど : plus… plus.'], traduction: 'Plus on lit, plus on aime.' })
  })
  it('explique tous les mauvais choix après « Je ne sais pas »', () => {
    expect(autresChoix(q, null)).toEqual([{ choix: ['B', 'D'], raison: 'r1' }, { choix: ['C'], raison: 'r2' }])
  })
  it('ne répète pas le choix déjà expliqué', () => {
    expect(autresChoix(q, 'B')).toEqual([{ choix: ['C'], raison: 'r2' }, { choix: ['D'], raison: 'r1' }])
    expect(autresChoix({ choix: ['A', 'B', 'C'], raisons: ['', 'r'] }, null)).toEqual([{ choix: ['C'], raison: 'r' }])
  })
  it('explique chaque kanji avec un autre mot', () => {
    const fiche = { kanji: '正', sens: 'juste', on: ['ショウ'], kun: ['ただしい'], mots: ['正しい|ただしい', '正月|しょうがつ'] }
    const lecons: Lecon[] = [{ id: 'l', niveau: 4, titre: 't', kanji: [fiche] }]
    const mots = new Map([mot('正しい', 'ただしい'), mot('正月', 'しょうがつ')].map((m) => [m.id, m]))
    expect(kanjiExpliques(q, lecons, mots, {})).toEqual([{ fiche, autre: mots.get('正月|しょうがつ'), lectures: ['ただしい', 'ショウ'] }])
    const kanji = { 正: { sens: [], on: ['セイ', 'ショウ'], kun: ['ただ.しい', 'まさ'], niveau: 4 as const, traits: 5 } }
    expect(kanjiExpliques(q, lecons, mots, kanji)[0]).toMatchObject({ ici: 'ただ', lectures: ['ショウ'] })
    const correct = mot('正に', 'まさに')
    expect(kanjiExpliques({ ...q, lien: 'mot:正に|まさに' }, lecons, new Map([[correct.id, correct]]), kanji)[0].ici).toBe('まさ')
    expect(kanjiExpliques({ ...q, type: 'contexte' }, lecons, mots, {})).toEqual([])
  })
  it('trouve comment se lit chaque kanji dans un mot, ou ne dit rien', () => {
    const kanji = { 学: { on: ['ガク'], kun: ['まな.ぶ'] }, 校: { on: ['コウ'], kun: [] }, 本: { on: ['ホン'], kun: ['もと'] }, 今: { on: ['コン'], kun: ['いま'] }, 日: { on: ['ニチ', 'ジツ'], kun: ['ひ', '-か'] } }
    expect([...lecturesDansMot(mot('学校', 'がっこう'), kanji)]).toEqual([['学', 'がっ'], ['校', 'こう']])
    expect([...lecturesDansMot(mot('日本', 'にっぽん'), kanji)]).toEqual([['日', 'にっ'], ['本', 'ぽん']])
    expect([...lecturesDansMot(mot('学ぶ', 'まなぶ'), kanji)]).toEqual([['学', 'まな']])
    expect(lecturesDansMot(mot('今日', 'きょう'), kanji).size).toBe(0)
  })
})

describe('texte et dialogue', () => {
  const texte = question('t:0', { type: 'lecture_courte', groupe: 't', texte: '｛昼|ひる｝から｛雨|あめ｝が降りました。\n店は休みです。', explication: '｛昼|ひる｝から｛雨|あめ｝が… : il pleut.' })
  it('retrouve dans le texte le passage cité, sans couper un mot', () => {
    expect(preuves(texte)).toEqual(['昼から雨が'])
    expect(surligner('さて、｛昼|ひる｝から｛雨|あめ｝が降りました。', ['から雨'])).toBe('さて、｛昼|ひる｝⟦から｛雨|あめ｝⟧が降りました。')
    expect(surligner('水｜千円', ['水｜千円'])).toBe('⟦水⟧｜⟦千円⟧')
    expect(surligner('店', ['雨'])).toBe('店')
  })
  it('donne le français de la question, de la réponse et des choix entendus', () => {
    const fr = { t: { lignes: ['a', 'b'] }, 't:0': { question: 'q', reponse: 'r' }, d: { lignes: ['s', '', 'un', '', 'deux'] } }
    expect(traductionDe(texte, fr)).toEqual({ lignes: ['a', 'b'], question: 'q', reponse: 'r' })
    const dialogue = question('d', { type: 'ecoute_expression', phrase: '｛何|なん｝？', choix: ['に', 'いち'], ordre: [1, 0], script: 'N: 何？\nN: 1\nF: いち\nN: 2\nF: に' })
    expect(traductionDe(dialogue, fr)).toMatchObject({ question: 's', choix: ['deux', 'un'] })
    expect(traductionDe(texte, {})).toBeNull()
  })
})

describe('phrases clés d’un dialogue ou d’un texte', () => {
  const script = 'N: 店で、話しています。\nM: ｛卵|たまご｝は？\nF2: まだあります。パンをお｛願|ねが｝いします。'
  it('donne la voix, la phrase et sa traduction', () => {
    const q = question('a', { type: 'ecoute_tache', script, explication: 'パンをお｛願|ねが｝いします。\n｛卵|たまご｝は？', cles: ['Du pain.', 'Et les œufs ?'] })
    expect(phrasesCles(q)).toEqual([{ voix: 'F2', jp: 'パンをお｛願|ねが｝いします。', fr: 'Du pain.' }, { voix: 'M', jp: '｛卵|たまご｝は？', fr: 'Et les œufs ?' }])
  })
  it('trouve chaque phrase clé dans le dialogue ou le texte du site, et la surligne dans le texte', () => {
    const l = (JSON.parse(readFileSync('public/contenu/questions.json', 'utf8')) as Question[]).filter((q) => q.cles)
    expect(l.length).toBeGreaterThan(0)
    for (const q of l) {
      for (const c of phrasesCles(q)) expect((q.script ?? q.texte)!.includes(c.jp) && !!c.fr, q.id).toBe(true)
      if (q.texte) for (const p of preuves(q)) expect(q.texte.split('\n').some((t) => surligner(t, [p]).includes('⟦')), `${q.id} ${p}`).toBe(true)
    }
  })
})

describe('autres corrections', () => {
  it('remet les morceaux dans l’ordre', () => {
    const o = question('o', { type: 'ordre', choix: ['c', 'a', 'd', 'b'], raisons: ['En première place', 'En quatrième place', 'En deuxième place'] })
    expect(morceauxEnOrdre(o).map((m) => (m.etoile ? '★' : '') + m.morceau)).toEqual(['a', 'b', '★c', 'd'])
  })
  it('dit ce qu’était chaque mauvais choix', () => {
    const manger: Mot = { ...mot('食べる', 'たべる'), sens: ['manger'] }, boire: Mot = { ...mot('飲む', 'のむ'), sens: ['boire'] }
    expect(phrasesMot('lecture', manger, ['たべる', 'のむ', 'いべる'], [manger, boire])).toEqual(['c’est la lecture de ｛飲む|のむ｝, « boire ».', '食 ne se lit pas « い » dans ce mot. Ici, 食 se lit た.'])
    expect(phrasesMot('lecture', manger, ['たべる', 'ぬ'], [manger, boire])).toEqual(['食べる ne se lit pas ainsi. Sa lecture est たべる.'])
    const premier: Mot = { ...mot('一日', 'ついたち'), sens: ['le 1er du mois'] }, journee: Mot = { ...mot('一日', 'いちにち'), sens: ['une journée'] }
    expect(phrasesMot('lecture', premier, ['ついたち', 'いちにち'], [premier, journee])).toEqual(['c’est l’autre lecture de 一日, pour « une journée ».'])
    const quatre: Mot = { ...mot('四', 'よん'), sens: ['quatre'] }, nuit: Mot = { ...mot('夜', 'よ'), sens: ['nuit'] }
    expect(phrasesMot('lecture', quatre, ['よん', 'よ'], [quatre, nuit])).toEqual(['四 ne se lit pas « よ » dans ce mot. Ici, 四 se lit よん.'])
    expect(phrasesMot('sens', manger, ['manger', 'boire', 'inconnu'], [manger, boire])).toEqual(['c’est le sens de ｛飲む|のむ｝.', 'c’est le sens d’un autre mot.'])
    expect(phrasesMot('ecriture', manger, ['食べる', '飲む'], [manger, boire])).toEqual(['ce mot se lit のむ et veut dire « boire ».'])
    const k = (kanji: string, sens: string) => ({ kanji, sens, on: [], kun: [], mots: [] })
    expect(raisonsKanji(k('水', 'eau'), ['eau', 'feu'], [{ id: 'l', niveau: 5, titre: 't', kanji: [k('水', 'eau'), k('火', 'feu')] }])).toEqual(['c’est 火'])
  })
})
