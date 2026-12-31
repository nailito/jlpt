import { cleLire, comparer, empreinte, estAcquise, estEcoute, type Carte } from './cartes'
import homographes from './homographes.json'
import { jourDe } from './jours'
import { lectureDonnee, type Niveau } from './niveaux'
import { solutionAcceptee } from './production'
import { cleQuestion, cleSaisie, estSaisie } from './questions'
import type { Entree, Mot, Question } from './types'

/**
 * Demander la lecture d'un mot : quatre choix au départ, puis à écrire quand l'historique dit que le mot est su.
 * Reconnaître la bonne lecture parmi quatre ne suffit plus à la valider : il faut l'avoir écrite depuis la dernière erreur.
 */

/** Jours différents où la lecture a été trouvée, sans erreur depuis : le mot est supposé su. */
export const JOURS_CONNU = 2
/** Lectures écrites ratées à la suite avant de revenir aux choix. Il faut alors de nouveau JOURS_CONNU jours. */
export const ERREURS_AVANT_CHOIX = 2
/** Mise en service. Les mots acquis par choix seuls reçoivent une vérification écrite, étalée sur ETALEMENT jours pour ne pas tout redemander d'un coup. */
const DEPART = Date.parse('2027-01-01T04:00:00Z')
const ETALEMENT = 60
const DELAI_MIN = 3
const JOUR = 86_400_000

type Donnees = { journal: Entree[]; mots: Mot[]; questions: Question[]; vise: Niveau }
export interface ReponseLecture { date: string; juste: boolean; ecrite: boolean; /** Mot trié ou leçon sautée : déjà connu. */ connu: boolean }

export const enKanji = (m: Mot) => /[㐀-鿿々]/.test(m.ecriture)

/** Les réponses qui disent si un mot en kanji a été lu sans aide, de la plus ancienne à la plus récente. */
export function reponsesLecture({ journal, mots, questions, vise }: Donnees): Map<string, ReponseLecture[]> {
  const parCle = new Map(mots.filter(enKanji).map((m) => [cleLire(m.id), m]))
  const parSaisie = new Map([...parCle.values()].map((m) => [cleSaisie(m.id), cleLire(m.id)]))
  const liens = new Map(questions.filter((q) => q.lien).map((q) => [cleQuestion(q.id), q]))
  // Une même réponse peut ajouter plusieurs lignes, à la même date : la lecture écrite passe avant la question, et la question avant la carte.
  const ecrites = new Set<string>(), fautes = new Set<string>()
  for (const e of journal) {
    if (estSaisie(e.element)) ecrites.add(`${e.date} ${parSaisie.get(e.element)}`)
    else if (e.resultat === 'faux') fautes.add(`${e.date} ${liens.get(e.element)?.lien}`)
  }

  const res = new Map<string, ReponseLecture[]>()
  for (const e of [...journal].sort(comparer)) {
    let cle: string | undefined, juste: boolean
    const ecrite = estSaisie(e.element)
    if (e.resultat === 'juste' || e.resultat === 'faux') {
      const q = liens.get(e.element)
      cle = ecrite ? parSaisie.get(e.element) : q?.type === 'lecture_kanji' ? q.lien : undefined
      juste = e.resultat === 'juste'
      // Laissée vide dans un examen : elle ne dit rien.
      if (!juste && e.duree === 0) continue
    } else {
      if (estEcoute(e.element) || !['su', 'connu', 'rate', 'a_apprendre'].includes(e.resultat) || fautes.has(`${e.date} ${e.element}`)) continue
      cle = e.element
      juste = e.resultat === 'su' || e.resultat === 'connu'
      const mot = parCle.get(cle)
      if (mot && lectureDonnee(mot, vise)) continue
    }
    const mot = cle === undefined ? undefined : parCle.get(cle)
    if (!mot || (!ecrite && ecrites.has(`${e.date} ${cle}`))) continue
    if (!res.has(mot.id)) res.set(mot.id, [])
    res.get(mot.id)!.push({ date: e.date, juste, ecrite, connu: e.resultat === 'connu' })
  }
  return res
}

export interface EtatLecture {
  /** La prochaine lecture est à écrire, et non à choisir. */
  aEcrire: boolean
  /** Écrite juste depuis la dernière erreur de lecture. */
  validee: boolean
  /** Dernière réponse sur la lecture, en millisecondes. 0 si aucune. */
  derniere: number
}

function etatDe(reponses: ReponseLecture[]): EtatLecture {
  let aEcrire = false, validee = false, erreurs = 0
  /** Revenu aux choix après des lectures écrites ratées : être déclaré connu ne suffit pas à en sortir. */
  let retour = false
  const jours = new Set<string>()
  for (const r of reponses) {
    if (r.juste) {
      jours.add(jourDe(new Date(r.date)))
      if (r.ecrite) validee = true
      if (r.ecrite || jours.size >= JOURS_CONNU || (r.connu && !retour)) {
        // Un choix juste, à l'examen par exemple, n'efface pas une lecture écrite ratée.
        if (r.ecrite || !aEcrire) erreurs = 0
        aEcrire = true
        retour = false
      }
      continue
    }
    validee = false
    jours.clear()
    if (!r.ecrite) { aEcrire = false; continue }
    if (++erreurs >= ERREURS_AVANT_CHOIX) { aEcrire = false; retour = true; erreurs = 0 }
  }
  return { aEcrire, validee, derniere: reponses.length ? Date.parse(reponses.at(-1)!.date) : 0 }
}

/** Seulement les mots dont la lecture est à demander : ni ceux en kana, ni ceux dont elle est donnée au niveau visé. */
export function etatsLecture(d: Donnees): Map<string, EtatLecture> {
  const reponses = reponsesLecture(d)
  return new Map(d.mots.filter((m) => enKanji(m) && !lectureDonnee(m, d.vise)).map((m) => [m.id, etatDe(reponses.get(m.id) ?? [])]))
}

/** Un mot est acquis quand sa carte l'est, et que sa lecture, si elle est à demander, a été écrite. */
export const motAcquis = (carte: Carte | undefined, lecture: EtatLecture | undefined) => estAcquise(carte) && lecture?.validee !== false

/** Un mot acquis par choix seuls reviendra pour une lecture écrite. Son score ne change pas. */
export function prevoirSaisies(cartes: Map<string, Carte>, lectures: Map<string, EtatLecture>): Map<string, Carte> {
  const res = new Map(cartes)
  for (const [id, lecture] of lectures) {
    const cle = cleLire(id), carte = cartes.get(cle)
    if (!carte || !estAcquise(carte) || lecture.validee) continue
    const due = Math.max(lecture.derniere, DEPART) + (DELAI_MIN + (empreinte(cle) % ETALEMENT)) * JOUR
    if (carte.due === null || carte.due > due) res.set(cle, { ...carte, due })
  }
  return res
}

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

/** Toutes les lectures acceptées pour un mot seul, la sienne d'abord. */
export const lecturesDuMot = (mot: Mot): string[] => [mot.lecture, ...(AUTRES_LECTURES[mot.id] ?? [])]

/** Celles du mot marqué dans une phrase, à la même forme : 【行きます】 se lit いきます ou ゆきます. */
export function lecturesDeQuestion(q: Question, mot: Mot): string[] {
  const bonne = q.choix[0], marque = /【(.+?)】/.exec(q.phrase)?.[1] ?? ''
  const racine = mot.ecriture.replace(/[ぁ-ゖ]+$/, ''), fin = mot.ecriture.slice(racine.length), suite = marque.slice(racine.length)
  // 【右側】 n'est pas 側, ni 【七時】 le mot 七 : seule la réponse de la question compte.
  if (!marque.startsWith(racine) || !/^[ぁ-ゖ]*$/.test(suite)) return [bonne]
  const conjuguer = (lecture: string) => lecture.slice(0, lecture.length - fin.length) + suite
  if (conjuguer(mot.lecture) !== bonne) return [bonne]
  // 行った ne se lit jamais ゆった.
  return [bonne, ...(AUTRES_LECTURES[mot.id] ?? []).filter((l) => !(l === 'ゆく' && suite.startsWith('っ'))).map(conjuguer)]
}

export const lectureJuste = (saisie: string, lectures: string[]) => solutionAcceptee(saisie, lectures) !== undefined

/** 一日 ou 空 ont plusieurs lectures selon le sens : pour écrire la bonne, il faut une phrase. */
const HOMOGRAPHES = new Set<string>(homographes)
export const aBesoinDunePhrase = (mot: Mot) => HOMOGRAPHES.has(mot.ecriture)
