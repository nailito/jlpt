import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { autreExemple, autreExempleKanji, exemplePhrase, exempleRegle, marquer, motAppris, phraseComplete, phraseDuMot, phraseEnKanji, phraseEnOrdre, phraseRemplie, regleApprise, separerPhrase, separerSens, separerTraduction } from '../src/logique/correction-mot'
import { lireExplication } from '../src/logique/explication'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import type { Mot, PointGrammaire, Question } from '../src/logique/types'
import { question } from './outils'

const mot = (ecriture: string, lecture: string, phrase?: Mot['phrase']): Mot => ({ id: `${ecriture}|${lecture}`, ecriture, lecture, niveau: 4, sens: ['x'], kanji: [], phrase })
const q = question('a', { type: 'contexte', phrase: '二十三の　（　）が　あります。', choix: ['く', 'かい'], explication: '区（く） : arrondissement\nVingt-trois.', avecKanji: { choix: ['‹区|く›', '‹階|かい›'] } })

describe('correction d’un mot', () => {
  it('sépare le sens de la raison', () => {
    expect(separerSens('« Étage » : un immeuble en a.')).toEqual({ sens: 'étage', suite: 'Un immeuble en a.' })
    expect(separerSens('« Enregistrer » un son : on réécoute.')).toEqual({ sens: 'enregistrer un son', suite: 'On réécoute.' })
    expect(separerSens('« Noël » : en hiver.').sens).toBe('Noël')
    expect(separerSens('« M. Ogawa a soigné ses jambes » : non.').sens).toBe('M. Ogawa a soigné ses jambes')
    expect(separerSens('« B » : c’est le soir.').sens).toBe('B')
    expect(separerSens('だい compte les voitures. Ici : まい.')).toEqual({ suite: 'だい compte les voitures. Ici : まい.' })
  })
  it('garde la majuscule des noms de personnes', () => {
    const questions = JSON.parse(readFileSync('public/contenu/questions.json', 'utf8')) as Question[]
    const raisons = questions.flatMap((x) => [x.pourquoi ?? '', ...(x.raisons ?? [])])
    const mots = new Set(raisons.join(' ').match(/[\p{L}]+/gu))
    // Un mot de quatre lettres ou plus, écrit avec une majuscule au milieu d'une phrase et jamais en minuscules, est un nom.
    const noms = new Set([...raisons.join('\n').matchAll(/[\p{Ll},] (\p{Lu}\p{Ll}{3,})/gu)].map((m) => m[1]).filter((m) => !mots.has(m.toLowerCase())))
    expect(noms.has('Yamada')).toBe(true)
    // Une annonce du texte à lire se nomme par sa lettre.
    expect(separerSens('« A, le petit-déjeuner » : il faut venir le samedi.').sens).toBe('A, le petit-déjeuner')
    for (const r of raisons) {
      const premier = /^« (\p{L}+)[^»]*»/u.exec(r)?.[1]
      const { sens } = separerSens(r)
      if (premier && noms.has(premier) && sens) expect(sens.startsWith(premier), r).toBe(true)
    }
  })

  it('donne le sens du mot dans cette phrase, et son emploi', () => {
    expect(motAppris(q)).toEqual({ ecriture: '区', lecture: 'く', sens: 'arrondissement' })
    expect(motAppris({ ...q, explication: '鍵（かぎ） : clé. On dit かぎをかける : fermer.\nF.' })).toEqual({ ecriture: '鍵', lecture: 'かぎ', sens: 'clé', emploi: 'On dit かぎをかける : fermer.' })
    expect(motAppris({ ...q, explication: 'あいまい : vague, ambigu.\nF.' })).toEqual({ ecriture: 'あいまい', lecture: 'あいまい', sens: 'vague, ambigu' })
  })
  it('met le bon mot dans le trou, avec sa lecture', () => {
    expect(phraseComplete(q, mot('区', 'く'))).toBe('二十三の　【｛区|く｝】が　あります。')
    const p = (choix: string, m: Mot) => phraseComplete({ ...q, phrase: '（　）。', choix: [choix], avecKanji: undefined }, m)
    expect(p('間に合いました', mot('間に合う', 'まにあう'))).toBe('【｛間|ま｝に｛合|あ｝いました】。')
    expect(p('｛役|やく｝に　立ちます', mot('役に立つ', 'やくにたつ'))).toBe('【｛役|やく｝に｛立|た｝ちます】。')
    expect(p('来ます', mot('来る', 'くる'))).toBe('【来ます】。')
  })
  it('marque le mot, même conjugué, sans couper une lecture', () => {
    expect(marquer('お金を｛拾|ひろ｝いました。', mot('拾う', 'ひろう'))).toBe('お金を【｛拾|ひろ｝】いました。')
    expect(marquer('写真に｛写|うつ｝っている', mot('写る', 'うつる'))).toBe('写真に【｛写|うつ｝】っている')
    expect(marquer('の｛北区|きたく｝に', mot('区', 'く'))).toBe('の【｛北区|きたく｝】に')
    expect(marquer('スーツを着る', mot('スーツ', 'スーツ'))).toBe('【スーツ】を着る')
    expect(marquer('｛白|しろ｝いズボンをはいています。', mot('はく', 'はく'))).toBe('｛白|しろ｝いズボンを【はい】ています。')
    expect(marquer('服がぬれました。', mot('ぬれる', 'ぬれる'))).toBe('服が【ぬれ】ました。')
    expect(marquer('旅行のためにお金をためている。', mot('ためる', 'ためる'))).toBe('旅行のためにお金を【ため】ている。')
    expect(marquer('｛京都|きょうと｝は日本の｛都|みやこ｝だった。', mot('都', 'みやこ'))).toBe('｛京都|きょうと｝は日本の【｛都|みやこ｝】だった。')
    expect(marquer('何もない', mot('区', 'く'))).toBe('何もない')
  })
  it('ne répète pas la phrase de la question', () => {
    expect(autreExemple(q, mot('区', 'く', { jp: '北区です。', fr: 'Kita.' }))).toEqual({ jp: '北【区】です。', fr: 'Kita.' })
    expect(autreExemple(q, mot('区', 'く', { jp: '二十三の区があります。', fr: 'Vingt-trois.' }))).toBeNull()
    expect(autreExemple({ ...q, type: 'paraphrase', phrase: '【日曜日は、たいてい　家に　います。】', avecKanji: undefined }, mot('たいてい', 'たいてい', { jp: '日曜日はたいてい、家にいます。', fr: 'Autre.' }))).toBeNull()
  })
  it('trouve chaque partie dans toutes les questions du site', () => {
    const lire = (nom: string) => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
    const mots = new Map((lire('mots') as Mot[]).map((m) => [m.id, m]))
    for (const x of (lire('questions') as Question[]).filter((x) => x.type === 'contexte')) {
      const m = mots.get(x.lien?.slice(4) ?? '')
      expect(motAppris(x, m).sens, x.id).toBeTruthy()
      expect(phraseComplete(x, motAppris(x, m)), x.id).toContain('【')
      for (const r of [x.pourquoi!, ...x.raisons]) expect(separerSens(r).sens, `${x.id} ${r}`).toBeTruthy()
    }
  })
})

describe('correction des kanji', () => {
  const k = question('k', { type: 'orthographe', phrase: 'きのう　【よほう】を　見ました。', choix: ['予報', '子報'], explication: '予報（よほう） : prévision\nJ’ai vu la météo.', avecKanji: { phrase: '‹昨日|きのう›　【よほう】を　見ました。' } })
  it('dit qu’un choix n’est pas un mot', () => {
    expect(separerSens('Ce mot n’existe pas : 子 veut dire « enfant ».')).toEqual({ sens: 'ce mot n’existe pas', suite: '子 veut dire « enfant ».' })
    expect(separerSens('Ce n’est pas la lecture de ｛外国|がいこく｝ : 外 se lit « がい ».').sens).toBe('ce n’est pas la lecture de ｛外国|がいこく｝')
  })
  it('écrit le mot en kanji dans sa phrase, avec sa lecture', () => {
    expect(phraseEnKanji(k)).toBe('｛昨日|きのう｝　【｛予報|よほう｝】を　見ました。')
    expect(phraseEnKanji({ ...k, type: 'lecture_kanji', phrase: 'ほんを　【読みました】。', choix: ['よみました'], avecKanji: undefined })).toBe('ほんを　【｛読|よ｝みました】。')
  })
  it('montre une autre phrase que celle de la question', () => {
    const m = { ...mot('予報', 'よほう', { jp: '昨日予報を見ました。', fr: 'J’ai vu la météo.' }), exemple: { jp: '｛予報|よほう｝は｛雨|あめ｝だ。', fr: 'Il va pleuvoir.' } }
    expect(autreExempleKanji(k, m)).toEqual({ jp: '【｛予報|よほう｝】は｛雨|あめ｝だ。', fr: 'Il va pleuvoir.' })
    expect(autreExempleKanji(k, mot('予報', 'よほう', m.phrase))).toBeNull()
  })
  it('trouve chaque partie dans toutes les questions du site', () => {
    const lire = (nom: string) => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
    const mots = new Map((lire('mots') as Mot[]).map((m) => [m.id, m]))
    for (const x of (lire('questions') as Question[]).filter((x) => x.type === 'lecture_kanji' || x.type === 'orthographe')) {
      const m = mots.get(x.lien?.slice(4) ?? '')
      expect(m, x.id).toBeTruthy()
      expect(motAppris(x, m).sens, x.id).toBeTruthy()
      expect(lireExplication(x).traduction, x.id).toBeTruthy()
      expect(phraseEnKanji(x), x.id).toContain('【')
      const autre = autreExempleKanji(x, m)
      if (autre) expect(autre.jp, x.id).toContain('【')
      if (autre) expect(autre.fr.replaceAll("'", '’'), x.id).not.toBe(lireExplication(x).traduction)
      for (const r of x.raisons) expect(separerSens(r).sens, `${x.id} ${r}`).toBeTruthy()
    }
  })
})

describe('correction de phrases entières', () => {
  it('garde la traduction telle quelle, puis la raison', () => {
    expect(separerPhrase('« Yamada dort » : il serait chez lui.')).toEqual({ traduction: '« Yamada dort »', suite: 'Il serait chez lui.' })
    expect(separerPhrase('« Gagner » (de l’argent) : on travaille.')).toEqual({ traduction: '« Gagner » (de l’argent)', suite: 'On travaille.' })
  })
  it('garde la forme employée : 混雑する, pas seulement 混雑', () => {
    expect(motAppris({ ...q, explication: '｛混雑|こんざつ｝（こんざつ）する : être bondé.\nF.'.replace(/｛(.+?)\|.+?｝/, '$1') }, mot('混雑', 'こんざつ'))).toEqual({ ecriture: '混雑する', lecture: 'こんざつする', sens: 'être bondé' })
  })
  it('marque un mot écrit en hiragana, et un verbe en する', () => {
    expect(marquer('ふくが　かわきました。', mot('乾く', 'かわく'))).toBe('ふくが　【かわ】きました。')
    expect(marquer('びっくりしました。', mot('びっくりする', 'びっくりする'))).toBe('【びっくり】しました。')
  })
  it('trouve chaque partie dans toutes les questions du site', () => {
    const lire = (nom: string) => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
    const mots = new Map((lire('mots') as Mot[]).map((m) => [m.id, m]))
    const sans: string[] = []
    for (const x of (lire('questions') as Question[]).filter((x) => x.type === 'paraphrase' || x.type === 'usage')) {
      const appris = motAppris(x, mots.get(x.lien?.slice(4) ?? ''))
      // Le mot montré est celui de l'explication, pas un autre mot de la question.
      const tete = x.explication.split(' : ')[0].replace(/｛(.+?)\|.+?｝/g, '$1')
      expect([appris.ecriture, appris.lecture].some((e) => tete.includes(e.replace(/(する|に)$/, ''))), `${x.id} ${tete}`).toBe(true)
      if (!phraseDuMot(x, appris).includes('【')) sans.push(`${x.id} ${appris.ecriture} ${phraseDuMot(x, appris)}`)
      expect(lireExplication(x).traduction, x.id).toBeTruthy()
      for (const r of [x.pourquoi!, ...x.raisons]) expect(separerPhrase(r).traduction, `${x.id} ${r}`).toBeTruthy()
    }
    // Le mot du site est すくなくとも, écrit avec son kanji dans cette phrase.
    expect(sans.map((s) => s.split(' ')[0])).toEqual(['paraphrase:n3-p-sukunakutomo'])
  })
})

describe('correction d’une règle', () => {
  const trou = question('b', { type: 'forme', phrase: '｛駅|えき｝（　）。', choix: ['じゃありません', 'ません'], explication: 'じゃありません : ce n’est pas.\nCe n’est pas la gare.' })
  const exemple = (jp: string) => ({ schema: 'x', jp, fr: 'x' })
  it('donne la règle, et la lit dans l’explication sans leçon', () => {
    expect(regleApprise(trou)).toEqual({ titre: 'じゃありません', sens: 'ce n’est pas' })
    expect(regleApprise(trou, { titre: '〜は〜です', sens: 'être' } as PointGrammaire)).toEqual({ titre: '〜は〜です', sens: 'être' })
  })
  it('remplit le trou', () => expect(phraseRemplie(trou)).toBe('｛駅|えき｝【じゃありません】。'))
  it('remplit aussi l’autre trou d’une phrase d’un texte à trous', () => {
    const t = question('t', { type: 'texte_trous', phrase: '（　）、｛楽|らく｝に〔4〕。', choix: ['でも', 'だから'], pourquoi: 'x', explication: 'でも、｛楽|らく｝になりました。\nMais.' })
    expect(phraseRemplie(t)).toBe('【でも】、｛楽|らく｝になりました。')
    expect(phraseRemplie({ ...t, phrase: '〔3〕、｛楽|らく｝に（　）。', choix: ['なりました', 'なります'] })).toBe('でも、｛楽|らく｝に【なりました】。')
  })
  it('choisit un autre exemple, si possible avec la même forme', () => {
    const contenu = (construire: { jp: string }[]) => ({ lecons: [{ regles: ['r'], dialogue: [exemple('母です。')] }], regles: { r: { construire, repliques: [0] } } }) as unknown as ContenuGrammaire
    const [memePhrase, autreForme, memeForme] = ['｛駅|えき｝じゃありません。', '本です。', '本じゃありません。'].map(exemple)
    expect(exempleRegle(trou, 'r', contenu([memePhrase, autreForme, memeForme]))).toBe(memeForme)
    expect(exempleRegle(trou, 'r', contenu([memePhrase, autreForme]))).toBe(autreForme)
    expect(exempleRegle(trou, 'r', contenu([memePhrase]))?.jp).toBe('母です。')
  })
  it('trouve chaque partie dans toutes les questions du site', () => {
    const lire = (nom: string) => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
    const points = new Map((lire('grammaire') as PointGrammaire[]).map((p) => [p.id, p]))
    const contenu = lire('lecons-grammaire') as ContenuGrammaire
    for (const x of (lire('questions') as Question[]).filter((x) => x.type === 'forme' || x.type === 'texte_trous')) {
      const point = points.get(x.lien?.slice(5) ?? '')
      expect(regleApprise(x, point).sens, x.id).toBeTruthy()
      if (x.type === 'texte_trous') expect(phraseRemplie(x).replace(/[【】]|｛(.+?)\|.+?｝/g, '$1'), x.id).toBe(lireExplication(x).lignes[0].replace(/｛(.+?)\|.+?｝/g, '$1'))
      expect(lireExplication(x).traduction, x.id).toBeTruthy()
      if (point) expect(exempleRegle(x, point.id, contenu), x.id).toBeTruthy()
      for (const r of x.raisons) expect(separerSens(r).sens, `${x.id} ${r}`).toBeTruthy()
    }
  })
})

describe('correction d’une phrase à remettre en ordre', () => {
  const o = question('o', { type: 'ordre', phrase: '｛今日|きょう｝、＿＿ ＿＿ ★ ＿＿か。', choix: ['｛見|み｝', '｛何|なに｝', 'を', 'ます'], raisons: ['En première place', 'En deuxième place', 'En quatrième place'], explication: '｛今日|きょう｝、｛何|なに｝を｛見|み｝ますか。\nTu regardes quoi ?' })
  it('marque le morceau de ★ dans la phrase entière', () => expect(phraseEnOrdre(o)).toBe('｛今日|きょう｝、｛何|なに｝を【｛見|み｝】ますか。'))
  it('lit la règle après la phrase, sans leçon', () => {
    expect(regleApprise({ ...o, explication: '見る。\n〜ば〜ほど : plus… plus… Plus on lit.' })).toEqual({ titre: '〜ば〜ほど', sens: 'plus… plus…' })
  })
  it('trouve chaque partie dans toutes les questions du site', () => {
    const lire = (nom: string) => JSON.parse(readFileSync(`public/contenu/${nom}.json`, 'utf8'))
    const points = new Map((lire('grammaire') as PointGrammaire[]).map((p) => [p.id, p]))
    const nu = (t: string) => t.replace(/｛(.+?)\|.+?｝/g, '$1')
    for (const x of (lire('questions') as Question[]).filter((x) => x.type === 'ordre')) {
      expect(x.sensMorceaux, x.id).toHaveLength(4)
      expect(nu(phraseEnOrdre(x)).match(/【(.+)】/)?.[1], x.id).toBe(nu(x.choix[0]))
      expect(lireExplication(x).traduction, x.id).toBeTruthy()
      expect(regleApprise(x, points.get(x.lien?.slice(5) ?? '')).sens, x.id).toBeTruthy()
    }
  })
})

describe('correction de « Que dis-tu ? »', () => {
  it('sépare la traduction de la raison', () => {
    expect(separerTraduction('«\u00a0C’est tombé\u00a0!\u00a0» よ prévient.')).toEqual({ traduction: '«\u00a0C’est tombé\u00a0!\u00a0»', suite: 'よ prévient.' })
    expect(separerTraduction('Cette phrase ne se dit pas. Il faut あの.')).toEqual({ traduction: 'Cette phrase ne se dit pas.', suite: 'Il faut あの.' })
  })
  it('choisit un exemple qui finit comme la phrase', () => {
    const contenu = { lecons: [], regles: { r: { construire: [{ jp: '本です。' }, { jp: '本じゃありません。' }, { jp: '私は先生じゃありません。' }], repliques: [] } } } as unknown as ContenuGrammaire
    expect(exemplePhrase('｛私|わたし｝は先生じゃありません。', 'r', contenu)?.jp).toBe('本じゃありません。')
  })
  it('trouve chaque partie pour toutes les règles du site', () => {
    const contenu = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8')) as ContenuGrammaire
    for (const [id, { dire }] of Object.entries(contenu.regles)) {
      for (const t of [dire.pourquoi, ...dire.raisons]) expect(separerTraduction(t).traduction, `${id} ${t}`).toBeTruthy()
      expect(exemplePhrase(dire.choix[0], id, contenu), id).toBeTruthy()
    }
  })
})
