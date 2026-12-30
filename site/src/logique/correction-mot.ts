import { choixAvecKanji } from './ecriture'
import { lireExplication, morceauxEnOrdre } from './explication'
import { avecLecture } from './niveaux'
import type { ContenuGrammaire } from './lecons-grammaire'
import type { Mot, PointGrammaire, Question } from './types'

const NOMS_PROPRES = /^(Afrique|Amérique|Asie|Bouddha|Dieu|États-Unis|Europe|Japon|Noël|Nouvel An|Occident|Pôle|Tokyo|[A-Z]{2}|[A-D](?:$|,| et )|M\.|(?:Mme|Anne|Aoki|Kenta|Kimura|Lee|Mori|Nakamura|Nakayama|Sasaki|Takagi|Tamura|Tanaka|Yamada|Yuki)\b)/
const minuscule = (t: string) => (NOMS_PROPRES.test(t) ? t : t[0].toLowerCase() + t.slice(1))

/** « Étage » : un immeuble a des étages. Le sens, puis la raison. Un choix de kanji peut ne rien vouloir dire : « Ce mot n’existe pas : … ». Sans sens au début, tout est la raison. */
export function separerSens(raison: string): { sens?: string; suite: string } {
  const [, sens, precision, rien, suite] = /^(?:« ([^»]+) »([^:.]*)|(Ce (?:mot n’existe|n’est) [^:«».]+)) : (.+)$/s.exec(raison) ?? []
  return suite ? { sens: minuscule(rien ?? sens + precision), suite: suite[0].toUpperCase() + suite.slice(1) } : { suite: raison }
}

/** « Votre billet est tombé ! » よ sert à prévenir : la traduction d'une phrase entière, puis la raison. Sans traduction, la première phrase dit ce qui ne va pas : « Cette phrase ne se dit pas. » */
export function separerTraduction(raison: string): { traduction?: string; suite: string } {
  const [, traduction, suite] = /^(«\s[^»]+\s»|[^«».]+(?:«\s[^»]+\s»)?\.) (.+)$/s.exec(raison) ?? []
  return suite ? { traduction, suite } : { suite: raison }
}

/** « Ils dorment » : ils seraient à la maison. Le sens d'une phrase entière reste écrit tel quel, puis vient la raison. */
export function separerPhrase(raison: string): { traduction?: string; suite: string } {
  const { sens, suite } = separerSens(raison)
  return sens ? { traduction: raison.slice(0, raison.indexOf(' : ', raison.indexOf('»'))), suite } : { suite }
}

type Ecrit = Pick<Mot, 'ecriture' | 'lecture'>

/** Le mot demandé, avec son sens dans cette phrase et la façon de l'employer. Il se lit dans l'explication : « 鍵（かぎ） : clé. On dit かぎをかける. » */
export function motAppris(q: Question, mot?: Mot): Ecrit & { sens: string; emploi?: string } {
  const [ligne] = lireExplication(q).lignes
  const [, tete, texte] = /^([^a-zà-ÿ]+?) : (.+)$/i.exec(ligne)!
  const [, ecriture, lecture] = /^(.+?)（(.+?)）$/.exec(tete) ?? [, tete, tete]
  const [, sens, emploi] = /^(.+?)\. ((?:On dit|[｛ぁ-ヿ㐀-鿿]).+)$/.exec(texte) ?? [, texte]
  // 混雑（こんざつ）する, 急に : la forme employée ici, plus longue que le mot appris.
  const seul = tete.replace(/（.+?）/, '')
  const fin = mot && seul.startsWith(mot.ecriture) && /^(する|に)$/.exec(seul.slice(mot.ecriture.length))?.[0] || ''
  return { ecriture: mot ? mot.ecriture + fin : ecriture!, lecture: mot ? mot.lecture + fin : lecture!, sens: sens!.replace(/\.$/, ''), ...(emploi && { emploi }) }
}

const nu = (t: string) => t.replace(/｛(.+?)\|.+?｝/g, '$1')
const KANJI = '㐀-鿿々'
/** はく devient はいて, はきます, はかない. */
const FINS: Record<string, string> = { く: 'いきかけこ', ぐ: 'いぎがげご', す: 'しさせそ', つ: 'っちたてと', ぶ: 'んびばべぼ', む: 'んみまめも', う: 'っいわえお', る: 'っりられろ' }

/** Ce qui reste du mot quand il est conjugué : 写 pour 写る, ぬれ pour ぬれる. Un verbe très court garde une lettre de plus : はい, pas は. */
function racines(ecriture: string): string[] {
  const kanji = ecriture.match(new RegExp(`^.*[${KANJI}]`))?.[0].length
  if (kanji) return Array.from({ length: ecriture.length - kanji + 1 }, (_, i) => ecriture.slice(0, ecriture.length - i))
  if (/.する$/.test(ecriture)) return [ecriture.slice(0, -2)]
  const debut = ecriture.slice(0, -1)
  return [ecriture, ...(debut.length > 1 ? [debut] : [...(FINS[ecriture.at(-1)!] ?? '')].map((f) => debut + f))]
}

/** 乾く écrit かわく. Un nom d'une seule lettre serait trouvé partout. にる devient aussi にて, にた. */
function enKana(ecriture: string, lecture: string): string[] {
  if (new RegExp(`[${KANJI}]$`).test(ecriture)) return lecture.length > 1 ? [lecture] : []
  return [...racines(lecture), ...(/^.る$/.test(lecture) ? [...'てたま'].map((f) => lecture[0] + f) : [])]
}

/** Marque le mot dans une phrase, même conjugué : 写る est dans 写っている, pas dans 写真. Une lecture au-dessus n'est jamais coupée. */
export function marquer(phrase: string, { ecriture, lecture }: Ecrit): string {
  // 京都は昔、日本の都だった : le mot 都 est celui qui se lit みやこ.
  const seul = `｛${ecriture}|${lecture}｝`
  if (phrase.includes(seul)) return phrase.replace(seul, `【${seul}】`)
  const texte = nu(phrase)
  let debut = -1, fin = 0
  // 乾く peut être écrit かわく dans une phrase simple.
  for (const r of [...racines(ecriture), ...enKana(ecriture, lecture)]) {
    // Dans 旅行のためにお金をためている, le verbe est le dernier ため.
    if (r !== ecriture && r !== lecture && !new RegExp(`[${KANJI}]`).test(r)) debut = texte.lastIndexOf(r)
    else debut = texte.search(new RegExp(r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (r !== ecriture ? `(?![${KANJI}])` : '')))
    fin = debut + r.length
    if (debut >= 0) break
  }
  return debut < 0 ? phrase : entourer(phrase, debut, fin)
}

/** Met 【 】 autour des signes de debut à fin, comptés sans les lectures. */
function entourer(phrase: string, debut: number, fin: number): string {
  let place = 0, res = '', dedans = false
  for (const t of phrase.match(/｛.+?｝|[^｛]/gs) ?? []) {
    const long = nu(t).length
    const ici = place < fin && place + long > debut
    if (ici !== dedans) res += ici ? '【' : '】'
    dedans = ici
    res += t
    place += long
  }
  return dedans ? `${res}】` : res
}

/** Un choix avec la lecture du mot, même conjugué. 来る change de lecture : 来ます se lit きます. */
function lireChoix(choix: string, mot: Ecrit): string {
  if (!new RegExp(`[${KANJI}]`).test(choix.replace(/｛.+?｝/g, '')) || mot.ecriture.endsWith('来る')) return choix
  const lu = avecLecture(mot), racine = lu.slice(0, lu.lastIndexOf('｝') + 1), sans = nu(choix).replaceAll('\u3000', '')
  return racine && sans.startsWith(nu(racine)) ? racine + sans.slice(nu(racine).length) : choix
}

/** La phrase avec le bon mot à la place du trou, marqué et avec sa lecture. */
export function phraseComplete(q: Question, mot: Ecrit): string {
  const bon = lu(choixAvecKanji(q, q.choix[0]))
  return (q.avecKanji?.phrase ?? q.phrase).replace('（　）', `【${lireChoix(bon, mot)}】`)
}

const lu = (t: string) => t.replace(/‹(.+?)\|(.+?)›/g, '｛$1|$2｝')

/** Le mot marqué dans une phrase entière : celle de la question « même sens », ou la bonne phrase où il est employé. */
export const phraseDuMot = (q: Question, mot: Ecrit) =>
  marquer(lu(q.type === 'usage' ? choixAvecKanji(q, q.choix[0]) : q.avecKanji?.phrase ?? q.phrase).replace(/[【】]/g, ''), mot)

/** La phrase d'un exercice de kanji, avec le mot marqué écrit en kanji et sa lecture au-dessus. */
export function phraseEnKanji(q: Question): string {
  const [, marque] = /【(.+?)】/.exec(q.phrase)!
  const mot = q.type === 'orthographe' ? { ecriture: q.choix[0], lecture: marque } : { ecriture: marque, lecture: q.choix[0] }
  return lu(q.avecKanji?.phrase ?? q.phrase).replace(/【.+?】/, `【${mot.ecriture === mot.lecture ? mot.ecriture : avecLecture(mot)}】`)
}

/** Une autre phrase pour un exercice de kanji, qui montre presque toujours celle du mot. */
export function autreExempleKanji(q: Question, mot?: Mot): { jp: string; fr: string } | null {
  return autreExemple(q, mot) ?? (mot?.exemple ? { jp: marquer(mot.exemple.jp, mot), fr: mot.exemple.fr } : null)
}

/** La phrase d'exemple du mot, où il est marqué. Absente si c'est celle de la question. */
export function autreExemple(q: Question, mot?: Mot): { jp: string; fr: string } | null {
  const p = mot?.phrase
  const signes = (t: string) => nu(t).replace(/[【】、。\s]/g, '')
  if (!p || p.fr.replaceAll("'", '’') === lireExplication(q).traduction || signes(p.jp) === signes(q.type === 'usage' ? q.choix[0] : phraseDuMot(q, mot))) return null
  return { jp: marquer(p.lu ?? p.jp, mot), fr: p.fr }
}

/** La règle demandée. Une question du test sans leçon la donne à la fin de son explication : « ないうちに : avant que. » */
export function regleApprise(q: Question, point?: PointGrammaire): { titre: string; sens: string } {
  if (point) return { titre: point.titre, sens: point.sens }
  const [, titre, sens] = /^(.+?) : (.+?)\.?$/.exec(lireExplication(q).lignes.at(-1)!)!
  return { titre, sens }
}

/** La phrase avec le bon choix à la place du trou, marqué. Dans un texte à trous, une phrase peut avoir un autre trou, déjà rempli dans l'explication. */
export function phraseRemplie(q: Question): string {
  if (!/〔\d〕/.test(q.phrase)) return q.phrase.replace('（　）', `【${q.choix[0]}】`)
  const pleine = lireExplication(q).lignes[0], [avant, apres] = nu(q.phrase).split('（　）'), long = nu(q.choix[0]).length
  const debut = avant.includes('〔') ? nu(pleine).length - apres.length - long : avant.length
  return entourer(pleine, debut, debut + long)
}

/** La phrase remise en ordre, avec le morceau de ★ marqué. */
export function phraseEnOrdre(q: Question): string {
  const morceaux = morceauxEnOrdre(q), rang = morceaux.findIndex((m) => m.etoile)
  const avant = nu(q.phrase.split(/＿＿|★/)[0] + morceaux.slice(0, rang).map((m) => m.morceau).join(''))
  return entourer(lireExplication(q).lignes[0], avant.length, avant.length + nu(q.choix[0]).length)
}

/** Un exemple de la règle, autre que la phrase de la question. De préférence avec la même forme : じゃありません pour じゃありません. Une règle sans autre exemple prend celui de son dialogue. */
export function exempleRegle(q: Question, id: string, contenu: ContenuGrammaire): { jp: string; fr: string } | undefined {
  const autres = autresExemples(q.phrase.replace('（　）', q.choix[0]), id, contenu)
  return autres.find((c) => nu(c.jp).includes(nu(q.choix[0]))) ?? autres[0]
}

/** Un exemple qui finit le plus possible comme la phrase dite. */
export function exemplePhrase(phrase: string, id: string, contenu: ContenuGrammaire): { jp: string; fr: string } | undefined {
  const signes = (t: string) => [...nu(t).replace(/[。？！]$/, '')].reverse(), dite = signes(phrase)
  const memeFin = (jp: string) => signes(jp).concat('').findIndex((s, i) => s !== dite[i])
  return autresExemples(phrase, id, contenu).reduce<{ jp: string; fr: string } | undefined>((a, b) => (a && memeFin(a.jp) >= memeFin(b.jp) ? a : b), undefined)
}

function autresExemples(phrase: string, id: string, { lecons, regles }: ContenuGrammaire): { jp: string; fr: string }[] {
  const { construire, repliques } = regles[id], dite = nu(phrase)
  const dialogue = lecons.find((l) => l.regles.includes(id))?.dialogue ?? []
  return [...construire, ...repliques.map((i) => dialogue[i])].filter((c) => !dite.includes(nu(c.jp).replace(/。$/, '')))
}
