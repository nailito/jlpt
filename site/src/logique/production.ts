import { lignes } from './kana'

/** Écrire une réponse courte en japonais, avec ou sans clavier japonais. */

const SONS = new Map<string, string>()
for (const partie of ['base', 'accents', 'composes'] as const) {
  for (const k of lignes('hiragana', partie).flat()) {
    // を se dit « o » mais se tape « wo ». Pour « ji » et « zu », le premier tableau gagne : じ et ず.
    if (k && k.kana !== 'を' && !SONS.has(k.son)) SONS.set(k.son, k.kana)
  }
}
/** Les autres façons de taper, comme sur un clavier japonais. */
const AUTRES = 'si し ti ち tu つ hu ふ zi じ di ぢ du づ wo を sya しゃ syu しゅ syo しょ tya ちゃ tyu ちゅ tyo ちょ zya じゃ zyu じゅ zyo じょ jya じゃ jyu じゅ jyo じょ dya ぢゃ dyu ぢゅ dyo ぢょ xa ぁ xi ぃ xu ぅ xe ぇ xo ぉ xya ゃ xyu ゅ xyo ょ xtu っ xtsu っ ltu っ ltsu っ - ー'.split(' ')
for (let i = 0; i < AUTRES.length; i += 2) SONS.set(AUTRES[i], AUTRES[i + 1])

/** NFKC ramène les kana étroits et les lettres larges à leur forme habituelle. */
const uniforme = (t: string) => t.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Les lettres latines deviennent des hiragana. Ce qui ne forme pas un son reste tel quel, pour qu'on le voie. */
export function enHiragana(saisie: string): string {
  const s = uniforme(saisie)
  let res = '', i = 0
  while (i < s.length) {
    const c = s[i], suivant = s[i + 1] ?? ''
    if (c === 'n') {
      if (suivant === "'") { res += 'ん'; i += 2; continue }
      // « nn » : un seul ん, sauf devant une voyelle (onna, konnichiha), où le second n commence le son suivant.
      if (suivant === 'n') { res += 'ん'; i += /[aiueoy]/.test(s[i + 2] ?? '') ? 1 : 2; continue }
      if (!/[aiueoy]/.test(suivant)) { res += 'ん'; i += 1; continue }
    } else if (/[bcdfghjkmpqrstvwz]/.test(c) && (suivant === c || (c === 't' && suivant === 'c'))) {
      res += 'っ'; i += 1; continue
    }
    const long = [4, 3, 2, 1].find((n) => i + n <= s.length && SONS.has(s.slice(i, i + n)))
    res += long ? SONS.get(s.slice(i, i + long)) : c
    i += long ?? 1
  }
  return res
}

/** Sans les espaces, ni la ponctuation qui finit la phrase. */
const normaliser = (t: string) => enHiragana(t).replace(/\s/g, '').replace(/[。、．.!?]+$/, '')

/** Peut-on juger cette saisie ? Une lettre restée latine ou un kanji est une faute de frappe à corriger, pas une réponse. */
export const lisible = (saisie: string) => /^[ぁ-ゖー]+$/.test(normaliser(saisie))

export function solutionAcceptee(saisie: string, reponses: string[]): string | undefined {
  const donnee = normaliser(saisie)
  return donnee ? reponses.find((r) => normaliser(r) === donnee) : undefined
}

export const productionJuste = (saisie: string, reponses: string[]) => solutionAcceptee(saisie, reponses) !== undefined
