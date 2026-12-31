/** Les écritures d’une même réponse. On part toujours des réponses prévues : un kanji de même son, mais d’un autre mot, reste refusé. */

const KANJI = /[一-龯々0-9]+/g

/** Mots souvent écrits en kana, et leurs kanji. Chaque règle ne vaut qu’à l’endroit où le mot a ce sens. */
const usages: [RegExp, string[]][] = [
  [/きれい/, ['綺麗', '奇麗']],
  [/こと(?=[がはも])/, ['事']],
  [/(?<=(?:こと|事)[がはも])でき/, ['出来']],
  [/(?<=[時じ])ごろ/, ['頃']],
  [/[くぐ]らい(?=に?$)/, ['位']],
  [/とき(?=(?:に|は|には)?$)/, ['時']],
  [/まえ(?=に$)/, ['前']],
  [/あと(?=で$)/, ['後']],
  [/ほう(?=が$)/, ['方']],
  [/なか(?=では?$)/, ['中']],
  [/うち(?=では?$)/, ['内']],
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
]
const chiffres = '〇一二三四五六七八九'

/** Lecture de chaque groupe de kanji, trouvée en superposant les deux écritures. */
function lectures(ecrit: string, kana: string[]): string[] | undefined {
  const motif = new RegExp('^' + ecrit.split(KANJI).join('([ぁ-ゖー]+)') + '$')
  // 八時頃 se superpose aussi à はちじごろに : la lecture la plus courte est la sienne.
  return kana.flatMap(k => { const lu = k.match(motif); return lu ? [lu] : [] }).sort((a, b) => a[0].length - b[0].length)[0]?.slice(1)
}

/** `reponses` commence par l’écriture de la phrase, puis sa lecture. Leur ordre est conservé, les autres écritures suivent. */
export function graphies(reponses: string[], normaliser: (s: string) => string): string[] {
  const bases = reponses.map(normaliser), kana = bases.filter(r => /^[ぁ-ゖー]+$/.test(r))
  const vues = new Set(bases)
  for (const r of bases) {
    const lu = lectures(r, kana)
    if (!lu?.length) continue
    // Chaque groupe s’écrit en kanji ou en kana. 八時 et 8時 : un nombre composé ou un mot comme 一番 garde ses kanji.
    const groupes = r.match(KANJI)!.map((g, i) => [g, lu[i],
      ...(/^[一二三四五六七八九](時|人|週間)$/.test(g) ? [chiffres.indexOf(g[0]) + g.slice(1)] : [])])
    let formes = ['']
    r.split(KANJI).forEach((suite, i) => { formes = formes.flatMap(f => (i ? groupes[i - 1] : ['']).map(g => f + g + suite)) })
    for (const f of formes) vues.add(f)
  }
  // Un ensemble accueille ses nouveaux éléments pendant le parcours : 作る事が出来ます vient de 作る事ができます.
  for (const r of vues) for (const [motif, formes] of usages) for (const f of formes) vues.add(r.replace(motif, f))
  // 終る est l’ancienne écriture de 終わる. Elle ne sert pas à trouver d’autres lectures.
  for (const r of [...vues]) vues.add(r.replace('終わ', '終'))
  return [...reponses, ...[...vues].filter(r => !reponses.includes(r))]
}
