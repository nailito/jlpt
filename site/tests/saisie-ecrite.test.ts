import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { estJuste, retourDe } from '../src/logique/journee'
import type { ContenuGrammaire, Production } from '../src/logique/lecons-grammaire'
import { graphiesLues } from '../src/logique/parcours/graphies'
import { aParcours, parcoursPour } from '../src/logique/parcours/moteur'
import { versionParcours } from '../src/logique/parcours/reprise'
import { formulationAcceptee, jugeable, productionJuste, reponsesMontrees, saisieFinie } from '../src/logique/production'

const { places } = vi.hoisted(() => ({ places: {} as Record<string, unknown> }))
vi.mock('../src/ecrans/useLecons', () => ({
  ADRESSES: { grammaire: '#/lecons/grammaire' }, lireToutesPlaces: () => places, ecrirePlace: () => {},
  useSonsParcours: () => ({ contenu: {}, erreur: false, reessayer: () => {} }),
}))
vi.mock('../src/ecrans/contexte', () => ({
  useApplication: () => ({ progression: {}, guide: { phase: 'fini' }, grammaireParId: new Map() }),
  useProgression: () => ({ journal: [], reglages: {} }), useAcquis: () => new Set(),
}))
vi.mock('../src/ecrans/Guide', () => ({ Guide: () => null, GuideBravo: () => null }))
vi.mock('../src/ecrans/Regle', () => ({ TouteLaRegle: () => null }))
vi.mock('../src/ecrans/navigation', () => ({ Sortie: () => null, Remplace: () => null, sortirVers: () => {}, useRetour: () => {}, useTitre: () => {} }))
const { Produire } = await import('../src/ecrans/Produire')
const { default: MaJournee } = await import('../src/ecrans/journee/MaJournee')

const { lecons, regles }: ContenuGrammaire = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json', 'utf8'))
const ecrits = (n5n4: boolean) => lecons.filter(l => (l.niveau !== 3) === n5n4).flatMap(l => l.regles)
  .flatMap(id => (['produire', 'rappel'] as const).map(type => [id + ' ' + type, regles[id][type]] as const))
const accepte = (s: string, e: Production) => formulationAcceptee(s, e) !== undefined
const nu = (s: string) => s.replace(/｛([^|]+)\|[^｝]+｝/g, '$1')
const liste = (s: string) => s.split(' ')

describe('les phrases écrites des révisions', () => {
  it('garde les 202 réponses en kana, et accepte chacune de leurs écritures', () => {
    const tous = ecrits(true)
    expect(tous).toHaveLength(202)
    for (const [cle, e] of tous) {
      for (const r of e.reponses) expect(accepte(r, e) && productionJuste(r, e.reponses), cle + ' ' + r).toBe(true)
      for (const marquee of e.ecritures!) for (const r of graphiesLues(marquee)) {
        expect(jugeable(r), cle + ' ' + r).toBe(true)
        expect(accepte(r, e), cle + ' ' + r).toBe(true)
      }
      expect(accepte('', e), cle).toBe(false)
      expect(reponsesMontrees(e), cle).toHaveLength(e.reponses.length)
    }
  })

  it.each([
    ['no', 'produire', 'のです のものです の物です', 'のだ のもの'],
    ['forme-nai', 'produire', '飲まない 呑まない', '飲まなかった 飲めない'],
    ['you-ni-iu', 'rappel', '呑まないように 飲まないように', '飲むように'],
    ['sou-da-ouidire', 'rappel', '先生だそうです 先生だったそうです せんせいだったそうです', '先生そうです 先生なそうです 先生だ'],
    ['tokoro', 'produire', 'をしているところです をしてるところです しているところです している所です', 'をしたところです をするところです しています'],
    ['hazu', 'produire', '停まらないはずです 止まらないはずです', '泊まらないはずです 止まるはずです 止まらない'],
    ['hodo-nai', 'rappel', 'ほど広くないです 程広くないです ほどひろくありません', 'ほど より広いです ほど広いです'],
    ['shika-nai', 'produire', 'しか読みませんでした しかよまなかったです', 'しか しか読みました しか読みません'],
    ['tara-ii', 'produire', '捨てたらいいですか 捨てれば良いですか 捨てるといいですか', '捨てたら 捨てれば 捨てていいですか'],
    ['tara-ii', 'rappel', '合格するといいです 合格できるといいです 合格出来ると良いです', '合格すると 合格していいです'],
    ['yasui-nikui', 'produire', '歌い辛い 歌い難い', '歌いずらい 歌いにくかった'],
    ['keigo-respect', 'produire', '見えます お出でになります', '来ます 来られます'],
    ['te-itadakemasen-ka', 'rappel', '撮っていただけないですか 撮って頂けませんか', '取っていただけませんか'],
    ['forme-te', 'produire', '歩いて あるいて aruite アルイテ 歩いて。', '歩って 走いて 歩く'],
    ['te-kara', 'produire', '着てから きてから', '来てから 切てから 着たから'],
    ['ta-koto-ga-aru', 'rappel', '着たことがありません きたことがないです 着た事がありません', '来たことがありません 着ることがありません 着た'],
    ['ta-koto-ga-aru', 'produire', '聞いたことがあります 聴いたことがあります きいたことがあります', '効いたことがあります 聞くことがあります 聞いた'],
    ['tara', 'produire', '来たら 来ましたら きたら', '着たら 来れば'],
    ['ni-iku', 'produire', '撮りに行きます とりにいきます 撮りに行ってきます', '取りに行きます 撮るに行きます 撮りに'],
    ['tai', 'rappel', '見たくない 観たくない みたくない', '診たくない 見たい 見たくありません'],
    ['koto-ga-dekiru', 'produire', '弾くことができます 弾く事が出来ます ひくことが出来る', '引くことができます 弾けます 弾くことができました'],
    ['yasui-nikui', 'rappel', '作り方 作りかた つくり方', '造り方 作る方 作り'],
    ['hajimeru-owaru', 'rappel', '走り出し 走りだし はしり出し', '走り始め 走って出し'],
    ['dake', 'rappel', '三人だけ 3人だけ ３人だけ さんにんだけ', '二人だけ 三だけ'],
    ['goro-gurai', 'produire', '頃 ごろに くらい', '項 頃は'],
    ['ichiban', 'produire', 'の中で のなかで の内では', '中で の仲で の中に'],
    ['yori-hou', 'rappel', 'のほうが の方が', 'の法が 方が'],
    ['nanika-nanimo', 'rappel', '誰も だれも', '誰か 何も'],
    ['te-hoshii', 'produire', '教えてほしい 教えて欲しい おしえてもらいたい', '教えたい 教えて干しい'],
    ['te-oku', 'produire', '洗っておきます 洗っときます あらっておきます', '洗います 洗ってあります 洗って'],
    ['te-oku', 'rappel', '開けておいてください 開けといてください 開けておいて下さい', '開けてください 開けて'],
    ['te-aru', 'produire', '掛けてあります かけてあります', 'かけておきます かかっています かけて'],
    ['te-aru', 'rappel', '並べてあります', '並んであります 並んでいます 並べて'],
    ['te-shimau', 'produire', '壊してしまいました 壊しちゃいました', '壊しました 壊れてしまいました 壊して'],
    ['te-miru', 'produire', '聞いてみてください 聴いてみて下さい', '聞いてください 聞いてみて'],
    ['te-mo-ii', 'produire', '座ってもいい 座っても良い 座っていい', '座るもいい 座ったほうがいい 座って'],
    ['te-mo-ii', 'rappel', '走ってはいけません 走っちゃだめです', '走らないでください 走ってもいいです 走って'],
    ['nakereba-naranai', 'rappel', '起きなくてもいいです 起きなくても良いです', '起きてもいいです 起きなくても'],
    ['hou-ga-ii', 'produire', '行ったほうがいい 行った方が良い', '行くほうがいい 行ってもいい 行った'],
    ['hou-ga-ii', 'rappel', '撮らないほうがいい', '撮らなかったほうがいい 撮らない'],
    ['te-hoshii', 'rappel', '出たがっています', '出たいです 出たがって'],
    ['keigo-humble', 'produire', 'お見せします お見せ致します', '見せます お見せになります お見せ'],
    ['koto-ni-suru', 'produire', '飲まないことにしました 飲まない事にしました', '飲まないことになりました しました'],
    ['koto-ni-suru', 'rappel', '始まることになりました', '始まることにしました なりました'],
    ['te-kudasai', 'rappel', '座らないでください 座らないで下さい', '座ってください 座らないで'],
    ['naru', 'rappel', '上手になりました', '上手くなりました 上手に'],
    ['tari', 'rappel', '歌ったりしました', '歌いました 歌ったり'],
    ['te-itadakemasen-ka', 'produire', '貸していただけませんか 貸して頂けませんか お貸しいただけませんか 貸していただけないですか', '借していただけませんか 貸してください 貸していただけますか'],
    ['keigo-respect', 'rappel', 'おっしゃいました 仰いました', '言いました 仰います'],
    ['kamoshirenai', 'rappel', 'かもしれません かも知れません', 'かもしれない かもしりません'],
    ['i-adj', 'produire', 'おいしかった 美味しかった', 'おいしい 美味しかったです'],
    ['masu', 'produire', '行きませんでした 行かなかったです', '行かなかった 行きません 生きませんでした'],
    ['you-da', 'rappel', 'みたい', '見たい のよう'],
    ['connecteurs', 'rappel', 'ところが', '所が それで'],
    ['te-shimau', 'rappel', '食べちゃった たべちゃった', '食べた 食べちゃう'],
  ] as const)('%s, %s', (id, type, bonnes, fausses) => {
    for (const s of liste(bonnes)) expect(accepte(s, regles[id][type]), s).toBe(true)
    for (const s of liste(fausses)) expect(accepte(s, regles[id][type]), s).toBe(false)
  })

  it('juge un kanji inattendu, pas une lettre restée latine', () => {
    for (const s of ['着たら', '3人だけ', 'たべte']) expect(jugeable(s), s).toBe(true)
    for (const s of ['', '。', 'たべt', 'xq', '食べ@']) expect(jugeable(s), s).toBe(false)
    expect(saisieFinie('のまn')).toBe('のまん')
    expect(saisieFinie(' 飲マ ')).toBe('飲マ')
  })

  it('ne change rien au N3 : des hiragana seulement', () => {
    for (const [cle, e] of ecrits(false)) {
      expect(e.ecritures, cle).toBeUndefined()
      for (const r of e.reponses) expect(accepte(r, e), cle).toBe(true)
    }
    expect(accepte('食べた', { consigne: '', phrase: '', reponses: ['たべた'], pourquoi: '' })).toBe(false)
  })
})

describe('le clavier des leçons guidées', () => {
  const questions = lecons.filter(l => aParcours(l.id)).flatMap(l => parcoursPour(l.id).exercices)
    .flatMap(x => [x.question, x.reprise]).flatMap(q => q?.type === 'ecrire' ? [q] : [])
  it('peut juger chaque réponse prévue', () => {
    expect(questions).toHaveLength(420)
    for (const q of questions) for (const r of q.reponses) {
      expect(jugeable(r), r).toBe(true)
      expect(estJuste(q, [saisieFinie(r)]), r).toBe(true)
    }
  })
  it('accepte les lettres latines, seules ou mêlées aux kanji, et garde ses refus', () => {
    const q = questions.find(q => q.phrase.includes('[呼んで]'))!
    for (const s of ['yonde', 'YONDE', 'ｙｏｎｄｅ', '呼nde']) expect(estJuste(q, [s]), s).toBe(true)
    for (const s of ['yobu', '読んで', 'yond', 'yonda']) expect(estJuste(q, [s]), s).toBe(false)
    expect(retourDe(q, ['読んで']).notes.join('')).toContain('lire')
  })
})

describe('le champ dans la phrase', () => {
  const produire = (e: Production) => renderToStaticMarkup(createElement(Produire, { exercice: e, cle: 'x', noter: async () => true, continuer: () => {} }))
  const phraseDe = (html: string) => html.match(/<p data-role="phrase".*?<\/p>/)![0]

  it('prend la place du trou des 202 phrases, avec les lectures autour', () => {
    for (const [cle, e] of ecrits(true)) {
      const html = produire(e), phrase = phraseDe(html)
      expect(phrase.match(/<input/g), cle).toHaveLength(1)
      expect(html.match(/<input/g), cle).toHaveLength(1)
      expect(html, cle).not.toContain('aria-label="trou"')
      expect(phrase.match(/<rt>/g) ?? [], cle).toHaveLength(e.phrase.match(/｛/g)?.length ?? 0)
      const autour = phrase.replace(/<(rt|rp)>.*?<\/\1>/g, '').replace(/<input[^>]*>/, '（　）').replace(/<[^>]+>/g, '')
      expect(autour, cle).toBe(nu(e.phrase))
      expect(html, cle).toContain('Je ne sais pas')
    }
  })
  it('a un nom, une aide et la même largeur pour toutes les réponses', () => {
    const html = produire(regles['te-itadakemasen-ka'].produire), id = html.match(/<input[^>]* id="([^"]+)"/)![1]
    for (const suffixe of ['nom', 'aide', 'lu']) expect(html).toContain(`id="${id}-${suffixe}"`)
    expect(html).toContain(`aria-labelledby="${id}-nom"`)
    const largeur = (e: Production) => phraseDe(produire(e)).match(/width:[^";]+/)![0]
    expect(largeur(regles['te-itadakemasen-ka'].produire)).toBe(largeur(regles.o.produire))
  })
  it('laisse au N3 son champ séparé', () => {
    const html = produire(ecrits(false)[0][1])
    expect(phraseDe(html)).not.toContain('<input')
    expect(html).toContain('Ta réponse en hiragana')
  })
  it('est le même dans une leçon guidée', () => {
    const lecon = lecons.find(l => l.id === 'g4-1')!
    places['g4-1/1'] = { bloc: 'b', date: '2026-12-31T00:00:00Z', etape: 1, parcours: versionParcours('g4-1'), detail: { page: 2, rang: 0, reponses: {} } }
    const html = renderToStaticMarkup(createElement(MaJournee, { lecon, lecons, action: 'suivre', debut: '1' }))
    expect(html.match(/class="champ-japonais"/g)).toHaveLength(1)
    expect(html).toContain('utilise les lettres latines')
  })
})
