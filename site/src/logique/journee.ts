/** Ma journée. Les crochets délimitent les réponses, la barre sépare les variantes admises. */
export type RegleJournee = 'o' | 'ni' | 'de'
interface Base {
  demande: string
  pourquoi: string
  phrase: string
  traduction?: string
}

export type QuestionJournee = Base & (
  | { type: 'trous'; choix: string[][] }
  | { type: 'construire'; mots: string[]; variantes: string[] }
  | { type: 'choix'; choix: string[]; juste: number; preuve?: number }
  | { type: 'pointer'; cible: string; juste: number; correction: string }
)

const particules = ['を', 'に', 'で', 'へ']
function trous(demande: string, phrase: string, pourquoi: string, options: string[] | string[][] = particules): QuestionJournee {
  const choix = options.every(x => typeof x === 'string') ? champs(phrase).map(() => options) : options as string[][]
  return { type: 'trous', demande, phrase, pourquoi, choix }
}
function construire(demande: string, mots: string, phrase: string, pourquoi: string, ...variantes: string[]): QuestionJournee {
  return { type: 'construire', demande, mots: mots.split(' '), phrase, variantes, pourquoi }
}
function choix(demande: string, choix: string[], juste: number, pourquoi: string, phrase = '', traduction?: string, preuve?: number): QuestionJournee {
  return { type: 'choix', demande, choix, juste, pourquoi, phrase, traduction, preuve }
}
function pointer(demande: string, phrase: string, cible: string, juste: number, correction: string, pourquoi: string): QuestionJournee {
  return { type: 'pointer', demande, phrase, cible, juste, correction, pourquoi }
}
function ecoute(demande: string, options: string[], juste: number, preuve: number, pourquoi: string) {
  return choix(demande, options, juste, pourquoi, '', undefined, preuve)
}

export function champs(phrase: string) {
  return Array.from(phrase.matchAll(/\[([^\]]+)\]/g), m => m[1].split('/'))
}

export interface ExerciceJournee {
  nom: string
  regle: RegleJournee | null
  question: QuestionJournee
  reprise?: QuestionJournee
}
const exercice = (nom: string, regle: RegleJournee | null, question: QuestionJournee, reprise?: QuestionJournee): ExerciceJournee =>
  ({ nom, regle, question, reprise })

export const titres = [
  '', 'Ma journée', 'Sur quoi porte l’action ?', 'Le chemin et le départ', 'Mini-test sur を',
  'À quelle heure ?', 'D’où pars-\u2060tu ? Où vas-\u2060tu ?', 'に ou へ ?', 'Où se trouve-t-il ?', 'Avec quelle personne ?',
  'Rendez-vous à la gare', 'Être là ou agir là ?', 'Comment ? Avec quoi ?', 'Mini-test sur で',
  'Une matinée de travail', 'As-tu suivi la conversation ?', 'Raconte ta matinée', 'Ma journée',
]

const rolesO = ['Le lieu qu’on quitte', 'L’objet de l’action', 'Le chemin parcouru']
const rolesDe = ['Le moyen de transport', 'Le lieu de l’action', 'La destination']
const lieu = [['に', 'へ'], ['います', 'あります', '行きます']]
const personne = [['を', 'に'], ['待ちます', '会います', '電話します']]
const destination = 'Le moyen de transport prend で. Pour la destination, に et へ conviennent tous les deux.'
const trajet = ['に', 'を', 'へ', 'Rien']
const presence = ['に', 'で']
const placer = 'Touche l’endroit où placer を.'

export const series: Record<number, ExerciceJournee[]> = {
  2: [
    exercice('L’objet du verbe', 'o', pointer(placer + ' Chaque matin, je lis un livre.', '毎朝[]本[]読みます。', 'を', 1,
      '毎朝本を読みます。', 'Tu lis quoi ? Un livre. を se place après 本. 毎朝 indique quand tu lis.')),
  ],
  3: [
    exercice('Le chemin suivi', 'o', pointer('Touche le を qui indique le chemin suivi.', '駅[を]出ます。この道[を]歩きます。', 'を', 1,
      'この道を歩きます。', 'Tu marches sur cette route. Dans 駅を出ます, tu quittes la gare.')),
  ],
  4: [
    exercice('L’objet', 'o',
      choix('Que désigne le mot suivi de を ?', rolesO, 1, 'Tu lis le journal. 新聞 est ce que tu lis.', '新聞を読みます。', 'Je lis le journal.'),
      choix('Quel rôle joue を ?', [rolesO[1], rolesO[2], rolesO[0]], 0, 'Le café est ce que tu bois.', 'コーヒーを飲みます。', 'Je bois un café.')),
    exercice('Le départ', 'o',
      pointer(placer + ' Je sors de chez moi chaque matin.', '毎朝[]家[]出ます。', 'を', 1, '毎朝家を出ます。', 'Avec 出ます, を suit le lieu que tu quittes, ici 家.'),
      pointer(placer + ' Je sors de la gare à huit heures.', '八時[]に駅[]出ます。', 'を', 1, '八時に駅を出ます。', 'Tu quittes la gare, donc 駅を. 八時に indique l’heure.')),
    exercice('Le passage', 'o',
      construire('Je traverse le pont.', '渡ります を 橋 に', '橋を渡ります。', '橋 est le passage que tu traverses. Place を juste après.'),
      construire('Je marche sur cette route.', '歩きます この 道 に を', 'この道を歩きます。', 'この道 désigne le chemin parcouru. Il est suivi de を.')),
  ],
  5: [
    exercice('L’habitude et l’heure', 'ni', trous('Chaque matin, je quitte la maison à huit heures.', '毎朝[Rien]八時[に]家[を]出ます。',
      '毎朝 suffit pour dire « chaque matin ». 八時に fixe l’heure et 家を indique le lieu que tu quittes.', ['に', 'を', 'Rien'])),
  ],
  6: [
    exercice('Aller à l’école', 'ni', trous('À huit heures, je vais à l’école.', '八時[に]学校[に/へ]行きます。',
      '八時に donne l’heure. 学校に donne la destination. Tu peux aussi dire 学校へ.', trajet)),
    exercice('Quitter l’école', 'o', trous('À huit heures, je quitte l’école.', '八時[に]学校[を]出ます。',
      'L’heure reste la même. Avec 出ます, l’école est le lieu que tu quittes.', trajet)),
  ],
  7: [
    exercice('La direction', 'ni', pointer('Quel に peux-tu remplacer par へ ?', '八時[に]学校[に]行きます。', 'へ', 1,
      '八時に学校へ行きます。', 'Seul le second に indique où tu vas. へ peut marquer cette direction. Il ne donne jamais l’heure.')),
  ],
  8: [
    exercice('Une personne', 'ni', trous('Mon ami est à la gare.', '友達は駅[に][います]。',
      'に situe ton ami. Pour une personne, on emploie います. 駅へ行きます voudrait dire « il va à la gare ».', lieu)),
    exercice('Un objet', 'ni', trous('Le vélo est à la gare.', '自転車は駅[に][あります]。',
      'Le vélo est un objet. Pour dire où il se trouve, on emploie に avec あります.', lieu)),
  ],
  9: [
    exercice('Le verbe et la personne', 'ni', pointer('Touche la seule particule incorrecte.', '母[に]電話します。母[を]会います。母[を]待ちます。', 'に', 1,
      '母に電話します。母に会います。母を待ちます。', 'Je téléphone à ma mère, je la retrouve, je l’attends. 電話します et 会います prennent に. 待ちます prend を.')),
  ],
  10: [
    exercice('Le départ', 'o',
      trous('Je quitte la maison à huit heures.', '八時[に]家[を]出ます。', 'L’heure prend に et le lieu de départ prend を.'),
      trous('Je sors de la gare à sept heures.', '七時[に]駅[を]出ます。', '七時に donne l’heure. 駅を indique d’où tu sors.')),
    exercice('La destination', 'ni',
      trous('Je vais à la gare.', '駅[に/へ]行きます。', 'La gare est ta destination. に et へ sont possibles.'),
      trous('Je vais au parc.', '公園[に/へ]行きます。', 'Tu te diriges vers le parc. に ou へ conviennent.')),
    exercice('Le message', 'ni',
      choix('Que te dit ton ami ?', ['Il va à la gare.', 'Il est déjà à la gare.', 'Il quitte la gare.'], 1, 'もう signifie « déjà ». います indique où il se trouve.', 'もう駅にいます。'),
      choix('Où est ton ami ?', ['Au parc', 'À la gare', 'En route vers le parc'], 0, '公園に indique où ton ami se trouve.', '公園にいます。')),
    exercice('Les retrouvailles', 'ni',
      trous('Je retrouve mon ami.', '友達[に][会います]。', '友達に会います signifie « je retrouve mon ami ». 友達を待ちます signifie « j’attends mon ami ».', personne),
      trous('Je téléphone à ma mère.', '母[に][電話します]。', 'Avec 電話します, に indique la personne que tu appelles.', personne)),
  ],
  11: [
    exercice('Dans la chambre', 'de', trous('Je lis un livre dans ma chambre. Le livre est dans ma chambre.', '部屋[で]本を読みます。本は部屋[に]あります。',
      'Lire est une action, donc 部屋で. La seconde phrase situe le livre, donc 部屋に.', presence)),
    exercice('À la gare', 'de', trous('Je suis à la gare. J’y attends un ami.', '駅[に]います。駅[で]友達を待ちます。',
      '駅にいます dit où tu es. 駅で situe ce que tu fais, attendre un ami.', presence)),
  ],
  12: [
    exercice('Moyen et destination', 'de',
      trous('Je vais au bureau en bus.', 'バス[で]会社[に/へ]行きます。', 'Le bus est le moyen, le bureau est la destination. On dit バスで会社に行きます ou バスで会社へ行きます.'),
      trous('Je vais à l’école à vélo.', '自転車[で]学校[に/へ]行きます。', destination)),
  ],
  13: [
    exercice('Le rôle de で', 'de',
      choix('Quel rôle joue で dans cette phrase ?', rolesDe, 1, 'Le parc est le lieu où tu lis. 本を indique ce que tu lis.', '公園で本を読みます。', 'Je lis un livre au parc.'),
      choix('Que marque で ici ?', ['Le lieu de l’action', 'La destination', 'Le moyen de transport'], 0, 'La bibliothèque est le lieu où tu étudies.', '図書館で勉強します。', 'J’étudie à la bibliothèque.')),
    exercice('L’outil', 'de',
      trous('J’écris mon nom avec un stylo.', 'ペン[で]名前[を]書きます。', 'ペンで indique l’outil. 名前を désigne ce que tu écris.'),
      trous('Je mange du riz avec des baguettes.', 'はし[で]ご飯[を]食べます。', 'Les baguettes prennent で. Le riz, ce que tu manges, prend を.')),
    exercice('Le transport', 'de',
      trous('Je vais à la gare en taxi.', 'タクシー[で]駅[に/へ]行きます。', destination),
      trous('Je vais au bureau en train.', '電車[で]会社[に/へ]行きます。', destination)),
  ],
  15: [
    exercice('Le réveil', null,
      ecoute('À quelle heure se lève-t-il ?', ['À sept heures', 'À six heures', 'À huit heures'], 1, 1, '六時に indique l’heure du réveil, six heures.'),
      ecoute('Dans 六時に起きます, quel renseignement apporte 六時に ?', ['Le lieu', 'La fréquence', 'L’heure'], 2, 1, '六時に répond à 何時に, « à quelle heure ? ».')),
    exercice('Le trajet', null,
      ecoute('Comment va-t-il au bureau ?', ['En bus', 'À vélo', 'En train'], 2, 3, 'Sa collègue propose le bus. Il répond いいえ, puis précise 電車で, « en train ».'),
      ecoute('Quel moyen de transport sa collègue suggère-t-elle ?', ['Le bus', 'Le train', 'La voiture'], 0, 2, 'Elle demande バスで行きますか, « Vous y allez en bus ? ».')),
    exercice('Dans le train', null,
      ecoute('Que fait-il dans le train ?', ['Il lit un livre.', 'Il mange du pain.', 'Il dort.'], 0, 3, '電車の中で situe l’action dans le train. 本を読みます indique qu’il lit un livre.'),
      ecoute('Où lit-il son livre ?', ['Au bureau', 'Dans le train', 'Au restaurant'], 1, 3, '電車の中で signifie « dans le train ».')),
    exercice('Le déjeuner', null,
      ecoute('Où déjeune-t-il ?', ['Chez lui', 'Dans un restaurant près du bureau', 'À la gare'], 1, 5, '会社の近く signifie « près du bureau ». 食堂で indique le lieu du repas.'),
      ecoute('Près de quel endroit se trouve le restaurant ?', ['Du bureau', 'De la gare', 'De chez lui'], 0, 5, 'Dans 会社の近く, 会社 désigne le bureau et 近く les environs.')),
  ],
  16: [
    exercice('Heure et départ', 'o',
      trous('À huit heures, je quitte la maison.', '八時[に]家[を]出ます。', '八時に indique quand tu pars. 家を indique le lieu que tu quittes.'),
      trous('À neuf heures, je sors de la gare.', '九時[に]駅[を]出ます。', 'に marque l’heure, を le lieu que tu quittes.')),
    exercice('Heure et personne', 'ni',
      trous('À sept heures, je retrouve un ami.', '七時[に]友達[に]会います。', 'Le premier に indique l’heure. Le second introduit la personne que tu retrouves avec 会います.'),
      trous('À neuf heures, je retrouve ma mère.', '九時[に]母[に]会います。', '九時に indique l’heure, 母に la personne que tu retrouves.')),
    exercice('Lieu et personne', 'de',
      trous('J’attends un ami à la gare.', '駅[で]友達[を]待ちます。', 'Tu attends à la gare, donc 駅で. La personne que tu attends prend を avec 待ちます.'),
      trous('J’attends ma mère au parc.', '公園[で]母[を]待ちます。', '公園で situe l’action. 母を indique la personne que tu attends.')),
    exercice('Le réveil', 'ni',
      construire('Je me lève à sept heures.', '起きます に 七時 で を', '七時に起きます。', 'L’heure précède に. Termine la phrase par 起きます.'),
      construire('Je me lève à six heures.', 'で 六時 起きます に を', '六時に起きます。', '六時に signifie « à six heures ».')),
    exercice('Le petit déjeuner', 'o',
      construire('Je bois un café.', 'を 飲みます に コーヒー で', 'コーヒーを飲みます。', 'Le café est ce que tu bois. On place を après コーヒー.'),
      construire('Je bois de l’eau.', '水 飲みます で を に', '水を飲みます。', '水を désigne ce que tu bois.')),
    exercice('Le trajet à vélo', 'de',
      construire('Je vais au bureau à vélo.', '会社 で 行きます 自転車 に を へ', '自転車で会社に行きます。', '自転車で indique le moyen. 会社に et 会社へ indiquent la destination. Les deux groupes peuvent changer de place.', '自転車で会社へ行きます。', '会社に自転車で行きます。', '会社へ自転車で行きます。'),
      construire('Je vais à l’école à vélo.', '自転車 行きます へ に 学校 で を', '自転車で学校に行きます。', '自転車で indique le moyen. 学校に et 学校へ indiquent la destination.', '自転車で学校へ行きます。', '学校に自転車で行きます。', '学校へ自転車で行きます。')),
  ],
}

// Les deux séries supplémentaires de la page 9 sont facultatives.
export const autresPersonnes = [
  pointer('Touche la seule particule incorrecte.', '姉[に]待ちます。姉[に]電話します。姉[に]会います。', 'を', 0,
    '姉を待ちます。姉に電話します。姉に会います。', 'J’attends ma grande sœur. Avec 待ちます, la personne attendue prend を.'),
  pointer('Touche la seule particule incorrecte.', '母[に]会います。母[を]待ちます。母[を]電話します。', 'に', 2,
    '母に会います。母を待ちます。母に電話します。', 'Je téléphone à ma mère. に introduit la personne à qui je téléphone.'),
]

export const lexique: Record<string, [string, string]> = {
  電車: ['でんしゃ', 'train'],
  で: ['で', 'lieu de l’action ou moyen employé'],
  学校: ['がっこう', 'école'],
  に: ['に', 'heure, destination, lieu de présence ou personne visée'],
  行きます: ['いきます', 'aller'],
  へ: ['え', 'direction'],
  はし: ['はし', 'baguettes'],
  ご飯: ['ごはん', 'riz, repas'],
  を: ['お', 'objet du verbe, chemin ou lieu de départ'],
  食べます: ['たべます', 'manger'],
  バス: ['ばす', 'bus'],
  会社: ['かいしゃ', 'bureau, entreprise'],
  公園: ['こうえん', 'parc'],
  本: ['ほん', 'livre'],
  読みます: ['よみます', 'lire'],
  ペン: ['ぺん', 'stylo'],
  名前: ['なまえ', 'nom'],
  書きます: ['かきます', 'écrire'],
  タクシー: ['たくしー', 'taxi'],
  駅: ['えき', 'gare'],
  図書館: ['としょかん', 'bibliothèque'],
  勉強します: ['べんきょうします', 'étudier'],
  毎朝: ['まいあさ', 'chaque matin'],
  何時: ['なんじ', 'quelle heure'],
  起きます: ['おきます', 'se lever'],
  か: ['か', 'marque la question'],
  六時: ['ろくじ', 'six heures'],
  それから: ['それから', 'ensuite'],
  パン: ['ぱん', 'pain'],
  は: ['わ', 'introduit le thème'],
  いいえ: ['いいえ', 'non'],
  の: ['の', 'relie deux noms'],
  中: ['なか', 'intérieur'],
  昼ご飯: ['ひるごはん', 'déjeuner'],
  どこ: ['どこ', 'où'],
  近く: ['ちかく', 'proximité'],
  食堂: ['しょくどう', 'cantine, restaurant'],
  八時: ['はちじ', 'huit heures'],
  家: ['いえ', 'maison'],
  出ます: ['でます', 'sortir'],
  友達: ['ともだち', 'ami'],
  待ちます: ['まちます', 'attendre'],
  います: ['います', 'se trouver (personne ou animal)'],
  会います: ['あいます', 'retrouver, rencontrer'],
  七時: ['しちじ', 'sept heures'],
  コーヒー: ['こーひー', 'café'],
  飲みます: ['のみます', 'boire'],
  自転車: ['じてんしゃ', 'vélo'],
  母: ['はは', 'ma mère'],
  姉: ['あね', 'ma grande sœur'],
  電話します: ['でんわします', 'téléphoner'],
  部屋: ['へや', 'chambre'],
  あります: ['あります', 'se trouver (objet)'],
  水: ['みず', 'eau'],
  九時: ['くじ', 'neuf heures'],
  橋: ['はし', 'pont'],
  渡ります: ['わたります', 'traverser'],
  この: ['この', 'ce, cette'],
  道: ['みち', 'rue, chemin'],
  歩きます: ['あるきます', 'marcher'],
  新聞: ['しんぶん', 'journal'],
  かばん: ['かばん', 'sac'],
  猫: ['ねこ', 'chat'],
  もう: ['もう', 'déjà'],
}

const decoupe = new RegExp('(' + Object.keys(lexique).sort((a, b) => b.length - a.length).join('|') + ')', 'g')
export const motsDe = (jp: string) => jp.split(decoupe).filter(Boolean)
export const sansLectures = (jp: string) => jp.replace(/｛(.+?)\|.+?｝/g, '$1')

/** Les exemples sont également la source des prises audio. */
export interface Exemple { onglet: string; jp: string; fr: string; explication: string }
const exemple = (onglet: string, jp: string, fr: string, explication: string) => ({ onglet, jp, fr, explication })
export const exemples: Record<number, Exemple[]> = {
  2: [exemple('', 'パンを食べます。', 'Je mange du pain.', 'Je mange quoi ? Du pain. C’est l’objet du verbe. Place を juste après パン. On écrit を et on prononce « o ».')],
  3: [
    exemple('Le chemin', '公園を歩きます。', 'Je marche dans le parc.', 'Avec 歩きます, le parc est l’espace que tu parcours.'),
    exemple('Le départ', '公園を出ます。', 'Je sors du parc.', 'Avec 出ます, le parc devient le lieu que tu quittes.'),
  ],
  5: ['六', '七', '八'].map((h, i) => exemple((i + 6) + ' h', '毎朝、' + h + '時に起きます。',
    'Chaque matin, je me lève à ' + ['six', 'sept', 'huit'][i] + ' heures.',
    'に suit l’heure précise. 毎朝 indique une habitude et se dit seul. Change l’heure pour comparer.')),
  6: [
    exemple('Maison → Gare', '家を出ます。駅に行きます。', 'Je sors de chez moi. Je vais à la gare.', 'を indique le lieu que tu quittes. に indique ta destination.'),
    exemple('Gare → Bureau', '駅を出ます。会社に行きます。', 'Je sors de la gare. Je vais au bureau.', 'La gare est maintenant le point de départ. La particule change avec le verbe.'),
  ],
  7: [
    exemple('に', '会社に行きます。', 'Je vais au bureau.', 'に met l’accent sur la destination, le bureau.'),
    exemple('へ', '会社へ行きます。', 'Je vais au bureau.', 'へ insiste sur la direction. On écrit へ et on prononce « é ».'),
  ],
  8: [
    exemple('Un chat', '猫は部屋にいます。', 'Le chat est dans la chambre.', 'に indique où se trouve le chat. Pour une personne ou un animal, utilise います.'),
    exemple('Un sac', 'かばんは部屋にあります。', 'Le sac est dans la chambre.', 'Le lieu garde に. Pour un objet, utilise あります.'),
  ],
  9: [
    exemple('Téléphoner', '友達に電話します。', 'Je téléphone à un ami.', 'Avec 電話します, に indique à qui tu téléphones.'),
    exemple('Retrouver', '友達に会います。', 'Je retrouve un ami.', 'Avec 会います, に indique qui tu retrouves.'),
    exemple('Attendre', '友達を待ちます。', 'J’attends un ami.', 'Avec 待ちます, la personne que tu attends est l’objet du verbe. Elle prend を.'),
  ],
  11: [
    exemple('Présence', '図書館にいます。', 'Je suis à la bibliothèque.', 'に indique où tu te trouves.'),
    exemple('Action', '図書館で勉強します。', 'J’étudie à la bibliothèque.', 'で indique où tu fais quelque chose. Ici, tu étudies.'),
  ],
  12: [
    exemple('Un transport', '電車で学校に行きます。', 'Je vais à l’école en train.', 'Comment vas-tu à l’école ? En train. で indique le moyen de transport.'),
    exemple('Un outil', 'はしでご飯を食べます。', 'Je mange du riz avec des baguettes.', 'Avec quoi manges-tu ? Avec des baguettes. で indique l’outil utilisé.'),
  ],
}

export function indiceErreur(q: QuestionJournee, rep: string[]) {
  if (q.type !== 'trous' || !rep.length || estJuste(q, rep)) return ''
  if (q.phrase.startsWith('友達は駅') && rep[1] === '行きます') {
    return 'Ta phrase est correcte et signifie « Mon ami va à la gare ». Ici, il y est déjà.'
  }
  if (q.phrase.startsWith('友達[') && rep.join('') === 'を待ちます') {
    return 'Ta phrase est correcte et signifie « J’attends mon ami ». On te demande de le retrouver.'
  }
  const cases = champs(q.phrase)
  const erreurs = cases.map((options, i) => options.includes(rep[i]) ? 0 : i + 1).filter(Boolean)
  if (erreurs.length === 1 && cases.length > 1) return 'Seule la case ' + erreurs[0] + ' est à corriger.'
  if (erreurs.length > 1) return 'Cases à corriger · ' + erreurs.join(' et ') + '.'
  return ''
}

export function estJuste(q: QuestionJournee, saisie: string[]) {
  if (q.type === 'trous') return champs(q.phrase).every((options, i) => options.includes(saisie[i]))
  if (q.type === 'construire') return [q.phrase, ...q.variantes].includes(saisie.join('') + '。')
  return saisie[0] === String(q.juste)
}

/** En cas de bonne réponse, réécouter la formulation choisie. */
export function solution(q: QuestionJournee, saisie: string[] = []) {
  if (q.type === 'pointer') return q.correction
  if (q.type === 'construire' && estJuste(q, saisie)) return saisie.join('') + '。'
  let i = 0
  return q.phrase.replace(/\[([^\]]+)\]/g, (_, choix: string) => {
    const valeurs = choix.split('/'), mot = saisie[i++]
    const retenu = valeurs.includes(mot) ? mot : valeurs[0]
    return retenu === 'Rien' ? '' : retenu
  })
}

export type Reponses = Record<string, string[]>
export const exercices = Object.entries(series).flatMap(([page, liste]) =>
  liste.map((ex, i) => ({ ...ex, page: Number(page), id: page + '.' + i })))

export function resultats(reponses: Reponses) {
  return exercices.map(ex => {
    const premier = reponses[ex.id], bis = reponses[ex.id + 'r']
    const juste = !!premier && estJuste(ex.question, premier)
    const acquis = juste || (!!bis && estJuste(ex.reprise ?? ex.question, bis))
    return { ...ex, juste, acquis }
  })
}

/** Seuls les mini-tests et les exercices avec une variante reposent la question en fin de série. */
export function fileJournee(page: number, reponses: Reponses) {
  const origine = resultats(reponses).filter(x => x.page === page)
  return [...origine, ...origine.filter(x => x.reprise && reponses[x.id] && !x.juste)
    .map(x => ({ ...x, id: x.id + 'r', question: x.reprise! }))]
}

export interface SessionJournee { page: number; rang: number; reponses: Reponses }
export function reprendre(detail: unknown): SessionJournee {
  const s = detail as Partial<SessionJournee> | undefined
  const debut = { page: 2, rang: 0, reponses: {} }
  if (!s?.page || !Number.isInteger(s.page) || s.page < 2 || s.page > 16 || !s.reponses
    || typeof s.reponses !== 'object' || !Object.values(s.reponses).every(r => Array.isArray(r) && r.every(v => typeof v === 'string'))) return debut
  const file = fileJournee(s.page, s.reponses)
  const premierVide = file.findIndex(x => !s.reponses![x.id])
  const max = premierVide < 0 ? file.length : premierVide
  const rang = Number.isInteger(s.rang) && s.rang! >= 0 ? Math.min(s.rang!, max) : 0
  return { page: s.page, rang, reponses: s.reponses }
}
