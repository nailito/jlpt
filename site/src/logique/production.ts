import type { Production } from './lecons-grammaire.ts'
import { graphiesLues } from './parcours/graphies.ts'
import { lignes } from './tableaux-kana.ts'

/** Écrire une réponse courte en japonais, avec ou sans clavier japonais. */

const SONS = new Map<string, string>()
for (const partie of ['base', 'accents', 'composes'] as const) {
  for (const k of lignes('hiragana', partie).flat()) {
    // を se dit « o » mais se tape « wo ». Pour « ji » et « zu », le premier tableau gagne : じ et ず.
    if (k && k.kana !== 'を' && !SONS.has(k.son)) SONS.set(k.son, k.kana)
  }
}
/** Les autres façons de taper, comme sur un clavier japonais. */
const AUTRES = 'si し ti ち tu つ hu ふ zi じ di ぢ du づ wo を sya しゃ syu しゅ syo しょ tya ちゃ tyu ちゅ tyo ちょ zya じゃ zyu じゅ zyo じょ jya じゃ jyu じゅ jyo じょ dya ぢゃ dyu ぢゅ dyo ぢょ xa ぁ xi ぃ xu ぅ xe ぇ xo ぉ xya ゃ xyu ゅ xyo ょ xtu っ xtsu っ ltu っ ltsu っ - ー fa ふぁ fi ふぃ fe ふぇ fo ふぉ she しぇ sye しぇ je じぇ zye じぇ che ちぇ tye ちぇ wi うぃ we うぇ thi てぃ dhi でぃ'.split(' ')
for (let i = 0; i < AUTRES.length; i += 2) SONS.set(AUTRES[i], AUTRES[i + 1])

/** NFKC ramène les kana étroits et les lettres larges à leur forme habituelle. */
const uniforme = (t: string) => t.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Les lettres latines deviennent des hiragana. Ce qui ne forme pas un son reste tel quel, pour qu'on le voie. */
export const enHiragana = (saisie: string): string => convertir(uniforme(saisie), false)

/**
 * La même conversion pendant la frappe, sans toucher aux kana déjà écrits. Un « n » final attend la lettre suivante : な ou ん ?
 * Seul le texte avant le curseur est converti, pour pouvoir corriger au milieu.
 */
export function pendantLaFrappe(texte: string, curseur = texte.length): { texte: string; curseur: number } {
  const avant = convertir(texte.slice(0, curseur).replace(/[Ａ-Ｚａ-ｚ]/g, (c) => c.normalize('NFKC')).toLowerCase(), true)
  return { texte: avant + texte.slice(curseur), curseur: avant.length }
}

function convertir(texte: string, enCours: boolean): string {
  // Pendant la frappe, « nn » s'affiche « んn » : ce second n commence le son suivant (onna) ou ne compte pas (honn).
  const s = texte.replace(/んn(?=n)/g, 'ん').replace(/んn'/g, 'ん').replace(enCours ? /んn(?=[^aiueoyn])/g : /んn(?![aiueoyn])/g, 'ん')
  let res = '', i = 0
  while (i < s.length) {
    const c = s[i], suivant = s[i + 1] ?? ''
    if (c === 'n') {
      if (enCours && /^y?$/.test(s.slice(i + 1))) { res += c; i += 1; continue }
      if (enCours && suivant === 'n' && i + 2 === s.length) { res += 'んn'; i += 2; continue }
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
const normaliser = (t: string) => enHiragana(t).replace(/\s/g, '').replace(/[。、.,!?]+$/, '')

/** Peut-on juger cette saisie ? Une lettre restée latine ou un kanji est une faute de frappe à corriger, pas une réponse. */
export const lisible = (saisie: string) => /^[ぁ-ゖー]+$/.test(normaliser(saisie))

export function solutionAcceptee(saisie: string, reponses: string[]): string | undefined {
  const donnee = normaliser(saisie)
  return donnee ? reponses.find((r) => normaliser(r) === donnee) : undefined
}

export const productionJuste = (saisie: string, reponses: string[]) => solutionAcceptee(saisie, reponses) !== undefined

/** Une virgule peut séparer les deux parties d’une énumération ou d’une comparaison. */
export const normaliserConstruction = (t: string) => normaliser(t).replace(/(たり|だり|よりも?|のほうが|の方が|の(?:中|なか|うち|内)では?|くて|や)[、,](?=[ぁ-ゖ々〇0-9\p{Script=Han}])/gu, '$1')

/** Peut-on juger cette saisie, kanji compris ? Un kanji inattendu est une réponse, une lettre restée latine une faute de frappe. */
export const jugeable = (saisie: string) => /^[ぁ-ゖー々〇0-9\p{Script=Han}]+$/u.test(normaliserConstruction(saisie))

/** Ce qui a été écrit, une fois les dernières lettres latines converties. */
export const saisieFinie = (saisie: string) => (/[a-zａ-ｚ]/i.test(saisie) ? enHiragana(saisie) : saisie).trim()

const sansLecture = (r: string) => r.replace(/｛[^|]+\|([^｝]+)｝/g, '$1')

/** Les réponses à montrer, avec leurs lectures : une seule écriture par formulation. */
export const reponsesMontrees = ({ reponses, ecritures }: Production): string[] =>
  ecritures ? reponses.map((r) => ecritures.find((e) => sansLecture(e) === r) ?? r) : reponses

/** La formulation reconnue, telle qu'on la montre, ou undefined si la réponse est fausse. Sans `ecritures`, les kana seuls comptent. */
export function formulationAcceptee(saisie: string, exercice: Production): string | undefined {
  const { reponses, ecritures } = exercice
  if (!ecritures) return solutionAcceptee(saisie, reponses)
  const donnee = normaliserConstruction(saisie)
  return donnee ? reponsesMontrees(exercice).find((r) => graphiesLues(r).has(donnee)) ?? ecritures.find((r) => graphiesLues(r).has(donnee)) : undefined
}
