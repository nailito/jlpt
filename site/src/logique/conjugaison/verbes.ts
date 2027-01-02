import { solutionAcceptee } from '../production'
import type { Forme, Solution, Verbe } from './types'

const liste = (groupe: Verbe['groupe'], texte: string): Verbe[] =>
  texte.trim().split('\n').map((ligne) => {
    const [jp, kana, ...sens] = ligne.trim().split(' ')
    return { jp, kana, sens: sens.join(' '), groupe }
  })

/** Seulement des verbes dont les six formes s'emploient : ni ある, ni 分かる, ni 知る, qui n'ont pas de potentiel naturel. */
export const verbes: Verbe[] = [
  ...liste('godan', `
    買う かう acheter
    使う つかう utiliser
    洗う あらう laver
    歌う うたう chanter
    手伝う てつだう aider
    払う はらう payer
    待つ まつ attendre
    持つ もつ tenir, porter
    立つ たつ se lever, être debout
    作る つくる faire, fabriquer
    取る とる prendre
    送る おくる envoyer
    乗る のる monter (dans un véhicule)
    座る すわる s’asseoir
    帰る かえる rentrer
    切る きる couper
    走る はしる courir
    入る はいる entrer
    飲む のむ boire
    読む よむ lire
    休む やすむ se reposer
    頼む たのむ demander (un service)
    遊ぶ あそぶ jouer, s’amuser
    呼ぶ よぶ appeler
    運ぶ はこぶ transporter
    選ぶ えらぶ choisir
    死ぬ しぬ mourir
    書く かく écrire
    聞く きく écouter, demander
    歩く あるく marcher
    置く おく poser
    働く はたらく travailler
    行く いく aller
    泳ぐ およぐ nager
    急ぐ いそぐ se dépêcher
    脱ぐ ぬぐ enlever (un vêtement)
    話す はなす parler
    貸す かす prêter
    出す だす sortir, remettre
    返す かえす rendre
    探す さがす chercher`),
  ...liste('ichidan', `
    食べる たべる manger
    見る みる regarder
    起きる おきる se lever
    寝る ねる dormir, se coucher
    教える おしえる enseigner, indiquer
    着る きる porter, mettre (un vêtement)
    開ける あける ouvrir
    閉める しめる fermer
    借りる かりる emprunter
    覚える おぼえる mémoriser
    答える こたえる répondre
    変える かえる changer, modifier
    捨てる すてる jeter
    調べる しらべる chercher, examiner
    出る でる sortir`),
  ...liste('irregulier', `
    する する faire
    勉強する べんきょうする étudier
    紹介する しょうかいする présenter
    来る くる venir`),
]

/** Le dernier kana d'un う-verbe, à chaque étage : 書く, 書か, 書け. */
const LIGNES: Record<string, { a: string; e: string }> = {
  う: { a: 'わ', e: 'え' }, つ: { a: 'た', e: 'て' }, る: { a: 'ら', e: 'れ' }, む: { a: 'ま', e: 'め' }, ぶ: { a: 'ば', e: 'べ' },
  ぬ: { a: 'な', e: 'ね' }, く: { a: 'か', e: 'け' }, ぐ: { a: 'が', e: 'げ' }, す: { a: 'さ', e: 'せ' },
}
/** En て et en た, plusieurs kana changent de la même façon. */
const SONS: { kana: string; te: string; ta: string }[] = [
  { kana: 'う・つ・る', te: 'って', ta: 'った' }, { kana: 'む・ぶ・ぬ', te: 'んで', ta: 'んだ' },
  { kana: 'く', te: 'いて', ta: 'いた' }, { kana: 'ぐ', te: 'いで', ta: 'いだ' }, { kana: 'す', te: 'して', ta: 'した' },
]
const SUITE_GODAN = { nai: 'ない', potentiel: 'る', passif: 'れる', causatif: 'せる' } as const
const SUITE_ICHIDAN: Record<Forme, string> = { te: 'て', ta: 'た', nai: 'ない', potentiel: 'られる', passif: 'られる', causatif: 'させる' }
const SURU: Record<Forme, string> = { te: 'して', ta: 'した', nai: 'しない', potentiel: 'できる', passif: 'される', causatif: 'させる' }

const IRREGULIERS = 'Irréguliers', ICHIDAN = 'る-verbes', PIEGES = 'Pièges en る'
/** 帰る ou 切る : le son i ou e avant る fait croire à un る-verbe. 作る et 取る n'ont pas ce piège. */
const estPiege = ({ kana, groupe }: Verbe) => groupe === 'godan' && /[いきぎしじちにひびみりえけげせぜてでねへべめれ]る$/.test(kana)

/** Remplace la fin du verbe, la même en kanji et en kana. */
const finir = ({ jp, kana }: Verbe, retirer: number, fin: string) => ({ jp: jp.slice(0, -retirer) + fin, kana: kana.slice(0, -retirer) + fin })

function irregulier(verbe: Verbe, forme: Forme): Solution {
  if (verbe.jp === '来る') {
    const son = forme === 'te' || forme === 'ta' ? 'き' : 'こ', fin = SUITE_ICHIDAN[forme]
    return { jp: '来' + fin, kana: son + fin, famille: IRREGULIERS, regle: `来る est irrégulier : ici, 来 se lit ${son}, suivi de ${fin}.` }
  }
  if (!verbe.jp.endsWith('する')) throw new Error('Verbe irrégulier inconnu : ' + verbe.jp)
  const regle = verbe.jp === 'する' ? `する est irrégulier : il devient ${SURU[forme]}.` : `${verbe.jp} suit する, irrégulier : する devient ${SURU[forme]}.`
  return { ...finir(verbe, 2, SURU[forme]), famille: IRREGULIERS, regle }
}

function godan(verbe: Verbe, forme: Forme): Solution {
  const { jp } = verbe, dernier = jp.slice(-1), ligne = LIGNES[dernier]
  if (!ligne) throw new Error('Terminaison inconnue : ' + jp)
  const piege = estPiege(verbe)
  const debut = piege ? `${jp} ressemble à un る-verbe, mais c’est un う-verbe : ` : `${jp} est un う-verbe : `
  if (forme === 'te' || forme === 'ta') {
    if (jp === '行く') {
      const fin = forme === 'te' ? 'って' : 'った'
      return { ...finir(verbe, 1, fin), famille: IRREGULIERS, regle: `行く est une exception : く devient ${fin}, et non ${forme === 'te' ? 'いて' : 'いた'}.` }
    }
    const sons = SONS.find((s) => s.kana.includes(dernier))!
    return { ...finir(verbe, 1, sons[forme]), famille: piege ? PIEGES : sons.kana, regle: `${debut}${dernier} devient ${sons[forme]}.` }
  }
  const kana = forme === 'potentiel' ? ligne.e : ligne.a, suite = SUITE_GODAN[forme]
  // 買わない : le seul kana qui ne suit pas sa ligne.
  const enWa = dernier === 'う' && forme !== 'potentiel'
  return {
    ...finir(verbe, 1, kana + suite), famille: piege ? PIEGES : enWa ? 'Verbes en う' : 'う-verbes',
    regle: `${debut}${dernier} devient ${kana}${enWa ? ', et non あ' : ''}, puis on ajoute ${suite}.`,
  }
}

/** La forme ordinaire des manuels. « famille » : ce qu'il faut revoir dans cette forme, le même nom pour tous les verbes qui changent pareil. */
export function conjuguer(verbe: Verbe, forme: Forme): Solution {
  if (verbe.groupe === 'irregulier') return irregulier(verbe, forme)
  if (verbe.groupe === 'godan') return godan(verbe, forme)
  const fin = SUITE_ICHIDAN[forme]
  const sansRa = forme === 'potentiel' ? ` Sans ら, ${finir(verbe, 1, 'れる').jp} s’entend à l’oral, mais l’examen attend la forme complète.` : ''
  return { ...finir(verbe, 1, fin), famille: ICHIDAN, regle: `${verbe.jp} est un る-verbe : on retire る, puis on ajoute ${fin}.${sansRa}` }
}

/** En kanji, en kana ou en lettres latines. Un autre kanji de même lecture est faux : 勝って n'est pas 買って. */
export const estJuste = (saisie: string, { jp, kana }: Solution): boolean => solutionAcceptee(saisie, [jp, kana]) !== undefined
