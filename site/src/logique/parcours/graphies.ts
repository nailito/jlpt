/** Les écritures d’une même réponse. On part toujours des réponses prévues : un kanji de même son, mais d’un autre mot, reste refusé. */

const KANJI = /[一-龯々0-9]+/g

/** Mots souvent écrits en kana, et leurs kanji. Chaque règle ne vaut qu’à l’endroit où le mot a ce sens. */
const usages: [RegExp, string[]][] = [
  [/きれい/, ['綺麗', '奇麗']],
  [/こと(?=[がはも]|に(?:し|なり)ました)/, ['事']],
  [/(?<=(?:こと|事)[がはも])でき/, ['出来']],
  [/(?<=[時じ])ごろ/, ['頃']],
  [/[くぐ]らい(?=に?$)/, ['位']],
  [/とき(?=(?:に|は|には)?$)/, ['時']],
  [/まえ(?=に$)/, ['前']],
  [/あと(?=で$)/, ['後']],
  [/ほう(?=が$)|(?<=の)ほう(?=が)/, ['方']],
  [/(?<=の)なか(?=では?$)/, ['中']],
  [/(?<=の)うち(?=で)/, ['内']],
  [/^ぜんぜん/, ['全然']],
  [/いちばん/, ['一番']],
  [/もっとも/, ['最も']],
  [/^だれ/, ['誰']],
  [/^どこ/, ['何処']],
  [/かばん/, ['鞄']],
  [/子ども/, ['子供']],
  [/友だち/, ['友達']],
  [/ため(?=に?$)/, ['為']],
  [/など$/, ['等']],
  [/(?<=って|えて)き(?=ました|て)/, ['来']],
  [/いたしま/, ['致しま']],
  [/片付け/, ['片づけ']],
  [/おいし(?=[いかくけそ])/, ['美味し']],
  [/ほしい/, ['欲しい']],
  [/いただ/, ['頂']],
  [/おっしゃ/, ['仰']],
  [/かもしれ/, ['かも知れ']],
  [/ください/, ['下さい']],
  [/(?<=[てで]も?|ほうが|方が|と|たら|ば)いい(?=$|ん?です|でしょう)/, ['良い']],
]
const chiffres = '〇一二三四五六七八九'

/** Lecture de chaque groupe de kanji, trouvée en superposant les deux écritures. */
function lectures(ecrit: string, kana: string[]): string[] | undefined {
  // Dans お教え下さい, 下 se lit くだ. L'aligner sur おしえてください
  // donnerait à 下 la lecture てくだ et créerait la forme fautive お教えてください.
  const motif = new RegExp('^' + ecrit.replace(KANJI, (mot, i) =>
    mot === '下' && ecrit.slice(i + 1) === 'さい' ? '(くだ)' : '([ぁ-ゖー]+)') + '$')
  // 八時頃 se superpose aussi à はちじごろに : la lecture la plus courte est la sienne.
  return kana.flatMap(k => { const lu = k.match(motif); return lu ? [lu] : [] }).sort((a, b) => a[0].length - b[0].length)[0]?.slice(1)
}

/** 八時 et 8時 : un nombre composé ou un mot comme 一番 garde ses kanji. */
const enChiffre = (g: string) => /^[一二三四五六七八九](時|人|週間)$/.test(g) ? [chiffres.indexOf(g[0]) + g.slice(1)] : []

/** Ajoute les mots qui s’écrivent aussi bien en kana qu’en kanji. */
function completer(vues: Set<string>) {
  // Un ensemble accueille ses nouveaux éléments pendant le parcours : 作る事が出来ます vient de 作る事ができます.
  for (const r of vues) for (const [motif, formes] of usages) for (const f of formes) vues.add(r.replace(motif, f))
  // 終る est l’ancienne écriture de 終わる. Elle ne sert pas à trouver d’autres lectures.
  for (const r of [...vues]) vues.add(r.replace('終わ', '終'))
  return vues
}

/** Les écritures d’une réponse donnée avec ses lectures : ｛作|つく｝り｛方|かた｝ donne 作り方, 作りかた, つくり方 et つくりかた. */
export function graphiesLues(marquee: string): Set<string> {
  let formes = ['']
  for (const partie of marquee.split(/(｛.+?｝)/)) {
    const [, ecrit, lu] = partie.match(/^｛(.+)\|(.+)｝$/) ?? []
    const choix = ecrit ? [ecrit, lu, ...enChiffre(ecrit)] : [partie]
    formes = formes.flatMap(f => choix.map(c => f + c))
  }
  return completer(new Set(formes))
}

/** `reponses` commence par l’écriture de la phrase, puis sa lecture. Leur ordre est conservé, les autres écritures suivent. */
export function graphies(reponses: string[], normaliser: (s: string) => string): string[] {
  const bases = reponses.map(normaliser), kana = bases.filter(r => /^[ぁ-ゖー]+$/.test(r))
  const vues = new Set(bases)
  for (const r of bases) {
    const lu = lectures(r, kana)
    if (!lu?.length) continue
    // Chaque groupe s’écrit en kanji ou en kana.
    const groupes = r.match(KANJI)!.map((g, i) => [g, lu[i], ...enChiffre(g)])
    let formes = ['']
    r.split(KANJI).forEach((suite, i) => { formes = formes.flatMap(f => (i ? groupes[i - 1] : ['']).map(g => f + g + suite)) })
    for (const f of formes) vues.add(f)
  }
  return [...reponses, ...[...completer(vues)].filter(r => !reponses.includes(r))]
}
