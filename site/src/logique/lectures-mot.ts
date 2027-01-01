import homographes from './homographes.json'
import type { Mot } from './types'

/**
 * Les autres lectures justes d'un mot, au même sens : 明日 se lit あした, あす ou みょうにち.
 * Relues à la main, et justes dans la phrase d'exemple du mot. Une lecture d'un autre sens n'y est pas : 一日, « une journée », n'est pas ついたち.
 */
export const AUTRES_LECTURES: Record<string, string[]> = {
  '開く|あく': ['ひらく'], '明後日|あさって': ['みょうごにち'], '明後日|みょうごにち': ['あさって'], '明日|あした': ['あす', 'みょうにち'], '明日|あす': ['あした', 'みょうにち'],
  '暖かい|あたたかい': ['あったかい'], '温かい|あたたかい': ['あったかい'], '暖まる|あたたまる': ['あったまる'], '温まる|あたたまる': ['あったまる'],
  '暖める|あたためる': ['あっためる'], '温める|あたためる': ['あっためる'], '家|いえ': ['うち'], '行く|いく': ['ゆく'], '行き|いき': ['ゆき'], '行き先|いきさき': ['ゆきさき'],
  '一昨日|おととい': ['おとつい', 'いっさくじつ'], '昨日|きのう': ['さくじつ'], '今朝|けさ': ['こんちょう'], '魚|さかな': ['うお'], '背|せい': ['せ'],
  '二十歳|はたち': ['にじゅっさい', 'にじっさい'], '本当|ほんとう': ['ほんと'], '本当|ほんと': ['ほんとう'], '毎月|まいつき': ['まいげつ'], '毎年|まいねん': ['まいとし'],
  '難しい|むずかしい': ['むつかしい'], '夕飯|ゆうはん': ['ゆうめし'], '昨夜|ゆうべ': ['さくや'], '私|わたし': ['わたくし'], '私|わたくし': ['わたし'], '皆|みな': ['みんな'],
  '工場|こうじょう': ['こうば'], '工場|こうば': ['こうじょう'], '湿気|しっけ': ['しっき'], '身体|しんたい': ['からだ'], '角|すみ': ['かど'], '埋める|うめる': ['うずめる'], '埋まる|うまる': ['うずまる'],
  '管|くだ': ['かん'], '管|かん': ['くだ'], '故郷|こきょう': ['ふるさと'], '最中|さいちゅう': ['さなか'], '悪口|わるくち': ['わるぐち'], '他|た': ['ほか'], '梅雨|つゆ': ['ばいう'],
  '停留所|ていりゅうじょ': ['ていりゅうしょ'], '何か|なにか': ['なんか'], '日本|にほん': ['にっぽん'], '年月|ねんげつ': ['としつき'], '博士|はかせ': ['はくし'], '腹痛|ふくつう': ['はらいた'],
}

/**
 * Justes seulement quand le mot est montré seul : 四 se lit し ou よん, mais 四月 toujours しがつ.
 * Une lecture est ici si une autre fiche a la même écriture et le même sens. N'y sont donc pas よ, qui n'existe que dans un composé (四時),
 * ni とお pour 十, qui compte des objets, ni にん pour 人.
 */
export const LECTURES_SEUL: Record<string, string[]> = {
  '四|し': ['よん'], '四|よん': ['し'], '七|しち': ['なな'], '七|なな': ['しち'], '九|く': ['きゅう'], '九|きゅう': ['く'],
}

/** Toutes les lectures acceptées pour un mot seul, la sienne d'abord. */
export const lecturesDuMot = (mot: Mot): string[] => [mot.lecture, ...(AUTRES_LECTURES[mot.id] ?? []), ...(LECTURES_SEUL[mot.id] ?? [])]

/** 一日 ou 空 ont plusieurs lectures selon le sens : pour écrire la bonne, il faut une phrase. */
const HOMOGRAPHES = new Set<string>(homographes)
export const aBesoinDunePhrase = (mot: Mot) => HOMOGRAPHES.has(mot.ecriture)

const KANJI = '[㐀-鿿々]'

/** Les morceaux de la phrase qui ont leur lecture au-dessus, avec leur place dans la phrase nue. */
function morceauxLus(lu: string): { ecrit: string; lecture: string; debut: number }[] {
  const res = []
  let retire = 0
  for (const m of lu.matchAll(/｛(.+?)\|(.+?)｝/g)) {
    res.push({ ecrit: m[1], lecture: m[2], debut: m.index - retire })
    retire += m[0].length - m[1].length
  }
  return res
}

/**
 * La phrase à montrer quand la lecture est demandée, avec le mot entre 【】 : 三【人】, 外国の【人】.
 * Absente quand elle tromperait : 四月に… pour 四, qui se lit aussi よん, ou 二本 pour 二.
 * Un homographe ou un affixe garde la sienne même dans un composé : elle seule dit quelle lecture est demandée.
 */
export function phraseIndice(mot: Mot): string | undefined {
  const jp = mot.phrase?.jp
  if (!jp || LECTURES_SEUL[mot.id]) return undefined
  if (!new RegExp(KANJI).test(mot.ecriture)) return jp
  // Conjugué, seul le début du mot reste : 空く dans 空きました.
  const forme = [mot.ecriture, mot.ecriture.replace(/[ぁ-ゖ]$/, '')].find((f) => jp.includes(f))
  if (!forme) return jp
  // Les lectures de la phrase disent où est le mot : 上 est dans 上半期（かみはんき）, pas dans 売り上げ.
  const lus = morceauxLus(mot.phrase!.lu ?? '').filter((x) => x.ecrit.includes(forme))
  const compose = lus.length > 0 && lus.every((x) => x.ecrit !== forme)
  if (compose && !mot.affixe && !aBesoinDunePhrase(mot)) return undefined
  const lu = compose ? lus.find((x) => x.lecture.includes(mot.lecture)) : undefined
  const seul = jp.search(new RegExp(`(?<!${KANJI})${forme}(?!${KANJI})`))
  const debut = lu ? lu.debut + lu.ecrit.indexOf(forme) : seul < 0 ? jp.indexOf(forme) : seul
  return `${jp.slice(0, debut)}【${forme}】${jp.slice(debut + forme.length)}`
}
