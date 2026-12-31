import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parcoursPour } from '../src/logique/parcours/moteur'

// Les infobulles doivent donner le sens du mot dans sa phrase, pas celui d’une suite de kana qui lui ressemble.
const cas: [chapitre: string, phrase: string, attendu: string][] = [
  ['g4-13', '山田さんはいますか', '山田|さん|は|います|か'],
  ['g4-15', '部屋にはいないようです', '部屋に|は|いない|ようです'],
  ['g4-23', '田中部長はいらっしゃいますか', '田中|部長|は|いらっしゃいます|か'],
  ['g4-4', '店が大阪にできました', '店|が|大阪|に|できました'],
  ['g4-19', '運転ができないんです', '運転|が|できない|んです'],
  ['g4-4', '行くことにしました', '行く|ことにしました'],
  ['g4-12', '病気にならないように', '病気|に|ならない|ように'],
  ['g4-9', '難しそうですね', '難し|そう|ですね'],
  ['g4-14', '暖かそうですね', '暖か|そう|ですね'],
  ['g4-2', 'そうですね', 'そうですね'],
  ['g4-12', 'お金をためているんです', 'お金|を|ためて|いる|んです'],
  ['g4-16', 'いつも寝てばかりいるね', 'いつも|寝てばかり|いる|ね'],
  ['g4-22', 'お土産は何がいい', 'お土産|は|何が|いい'],
  ['g4-10', '雨が降っても行くよ', '雨が|降っても|行く|よ'],
  ['g4-13', '来るかどうか', '来る|かどうか'],
  ['g4-13', 'いつ来るか', 'いつ|来るか'],
]

describe('Infobulles des parcours N4', () => {
  it.each(cas)('%s découpe %s selon son sens', (id, phrase, attendu) => {
    const p = parcoursPour(id), mots = p.motsDe(phrase)
    expect(mots.join('|')).toBe(attendu)
    for (const m of mots) expect(p.lexique[m], m).toBeDefined()
  })

  it('lit 何 « なに » devant が', () => {
    expect(parcoursPour('g4-22').lexique['何が'][0]).toBe('なにが')
  })

  it.each([
    ['g4-4', 'ことにしました', 'bleu'], ['g4-9', 'なら', 'bleu'], ['g4-12', 'ためて', undefined],
    ['g4-23', 'お帰り', 'bleu'], ['g4-23', 'お持ちします', 'vert'], ['g4-23', '拝見', 'vert'],
    // と n’est mis en avant que dans les chapitres qui le travaillent.
    ['g4-8', 'と', 'bleu'], ['g4-3', 'と', undefined],
  ])('%s surligne %s : %s', (id, mot, couleur) => {
    expect(parcoursPour(id).couleurDe(2, mot)).toBe(couleur)
  })

  it('le fichier source du lexique couvre ce que la découpe attend', () => {
    const source = readFileSync('../contenu/lexique-n4.txt', 'utf8')
    for (const [id, , attendu] of cas) for (const m of attendu.split('|'))
      expect(source, id).toContain('\n' + m + '|')
  })
})
