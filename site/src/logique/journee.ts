/** Ma journée. Les crochets délimitent les réponses, la barre sépare les variantes admises.
    Dans les textes, *mot* est mis en avant, ~mot~ prend la seconde couleur et ｛行|い｝ porte sa lecture. */
export type RegleJournee = 'o' | 'ni' | 'de'
export interface Retour { titre?: string; notes: string[] }
interface Base {
  /** Ce qu'on demande : la phrase française, ou la question posée. */
  demande: string
  pourquoi: string
  phrase: string
  traduction?: string
  consigne?: string
  titre?: string
  /** Correction selon la réponse. Sans elle, « pourquoi » suffit. */
  retour?: (rep: string[]) => Retour
}

export type QuestionJournee = Base & (
  | { type: 'trous'; choix: string[][] }
  | { type: 'construire'; mots: string[]; variantes: string[] }
  | { type: 'choix'; choix: string[]; juste: number; preuve?: number }
  | { type: 'pointer'; cible: string; juste: number; correction: string }
)

type Plus = Pick<Base, 'consigne' | 'titre' | 'retour'>
const particules = ['に', 'を', 'へ', 'で']
function trous(demande: string, phrase: string, pourquoi: string, options: string[] | string[][] = particules, plus: Plus = {}): QuestionJournee {
  const choix = options.every(x => typeof x === 'string') ? champs(phrase).map(() => options) : options as string[][]
  return { type: 'trous', demande, phrase, pourquoi, choix, consigne: 'Choisis une particule pour chaque case.', ...plus }
}
function construire(demande: string, mots: string, phrase: string, pourquoi: string, variantes: string[] = [], plus: Plus = {}): QuestionJournee {
  return { type: 'construire', demande, mots: mots.split(' '), phrase, variantes, pourquoi, ...plus }
}
function choix(demande: string, choix: string[], juste: number, pourquoi: string, phrase = '', traduction?: string, plus: Plus & { preuve?: number } = {}): QuestionJournee {
  return { type: 'choix', demande, choix, juste, pourquoi, phrase, traduction, ...plus }
}
function pointer(demande: string, traduction: string, phrase: string, cible: string, juste: number, correction: string, pourquoi: string, plus: Plus = {}): QuestionJournee {
  return { type: 'pointer', demande, traduction, phrase, cible, juste, correction, pourquoi, ...plus }
}
function ecoute(demande: string, options: string[], juste: number, preuve: number, pourquoi: string) {
  return choix(demande, options, juste, pourquoi, '', undefined, { preuve })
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
  '', 'Ma journée', 'La particule *を*', 'Un lieu suivi de *を*', 'Les trois usages de *を*',
  'L’heure avec *に*', 'La destination avec *に*', 'に ou へ pour « aller » ?', 'Où est le chat ?', 'Une personne, に ou を ?',
  'Rendez-vous à la gare', 'Le lieu de l’action avec *で*', 'Le moyen avec *で*', 'Les usages de で',
  'Une matinée de travail', 'Compréhension', 'Ta journée en japonais', 'Ma journée',
]
export const titreNu = (page: number) => titres[page].replaceAll('*', '')

/** Les cases qu'il reste à corriger. « Je ne sais pas » les explique toutes. */
const faux = (rep: string[], ...bons: string[][]) => bons.map((b, i) => !b.includes(rep[i]))
const garder = (notes: string[], fautes: boolean[]) => fautes.some(Boolean) ? notes.filter((_, i) => fautes[i]) : notes

// Page 4 : le début de la correction dépend de l'erreur.
const usages = ['Le chemin parcouru', 'L’objet de l’action', 'Le lieu qu’on quitte']
const usage = (options: string[], juste: number, pourquoi: string) => (rep: string[]): Retour => {
  const dit = options[Number(rep[0])]
  return { notes: [(!rep.length || rep[0] === String(juste) ? '' : dit === usages[0] ? 'Aucun trajet ici. ' : 'Ici, personne ne quitte un lieu. ') + pourquoi] }
}
const depart4 = (pourquoi: string) => (rep: string[]): Retour => ({ notes: [(rep[0] === '0' ? '毎朝 indique quand tu sors. ' : '') + pourquoi] })
const passage4 = (nom: string, pourquoi: string) => (rep: string[]): Retour => ({
  notes: [(!rep.length || rep[2]?.endsWith('ます') && rep[0] === nom ? ''
    : rep.indexOf('を') !== rep.indexOf(nom) + 1 ? 'Vérifie où tu as placé を. ' : 'Le verbe doit venir après le groupe qui indique le trajet. ') + pourquoi],
})

const heures: Record<string, string> = { 八時: 'huit', 七時: 'sept', 六時: 'six' }
/** Page 5 : la même question se refait à une autre heure. */
function departA(h: string): QuestionJournee {
  const bon = 'に marque l’heure et を le lieu que tu quittes. 毎朝 s’emploie seul.'
  return trous('Chaque matin, je quitte la maison à ' + heures[h] + ' heures.', '毎朝[Rien]' + h + '[に]家[を]出ます。', bon, ['に', 'を', 'Rien'], {
    consigne: 'Pour chaque case, choisis に, を ou « Rien ».',
    retour: rep => {
      const f = faux(rep, ['Rien'], ['に'], ['を'])
      return { notes: f.some(Boolean) ? garder(['毎朝 indique une habitude. On le laisse sans particule.',
        'À quelle heure ? À ' + heures[h] + ' heures. On place に après ' + h + '.', 'On quitte la maison. 家 est donc suivi de を.'], f) : [bon] }
    },
  })
}
export const autresHeures = [departA('七時'), departA('六時')]

const ecole = (quitter: boolean): Plus['retour'] => rep => {
  const f = faux(rep, ['に'], [quitter ? 'を' : 'に'])
  return { notes: f.some(Boolean) ? garder(['À quelle heure ? À huit heures. に suit 八時 pour indiquer l’heure.',
    quitter ? 'Tu quittes l’école. Avec 出ます, le lieu que tu quittes prend を.' : 'Où vas-tu ? À l’école. Avec 行きます, に indique la destination.'], f)
    : [quitter ? 'に indique l’heure et を le lieu que tu quittes.' : 'Les deux に ont des rôles différents. Le premier indique l’heure, le second la destination.'] }
}

const presence = (velo: boolean): Plus['retour'] => rep => {
  const sujet = velo ? 'le vélo' : 'ton ami', verbe = velo ? 'あります' : 'います'
  if (rep[1] === '行きます') return { notes: [velo
    ? '行きます signifie « aller ». Pour indiquer où se trouve ton vélo, place に après 駅 et termine par あります.'
    : 'Ta phrase est correcte et signifie « Mon ami va à la gare ». Pour dire qu’il y est déjà, utilise 駅にいます.'] }
  const f = faux(rep, ['に'], [verbe])
  return { notes: [f.some(Boolean) ? garder(['へ indique une direction. Ici, ' + sujet + ' est déjà à la gare. On garde に après 駅.',
    velo ? 'Pour un vélo, on utilise あります.' : 'Pour une personne, on utilise います.'], f).join(' ')
    : 'La gare est le lieu où se trouve ' + sujet + '. On met donc に après 駅.'] }
}

/** Page 9. Chaque phrase porte la raison de sa particule. */
const raisons: Record<string, [string, string, string]> = {
  電話します: ['に', 'Avec 電話します, on place に après la personne à qui on téléphone.', 'Je téléphone à '],
  会います: ['に', 'Avec 会います, on peut mettre に après la personne qu’on retrouve.', 'Je retrouve '],
  待ちます: ['を', 'Avec 待ちます, on place を après la personne qu’on attend.', 'J’attends '],
}
function personne9(qui: string, fr: string, verbes: string[], erreur: number): QuestionJournee {
  const ligne = (v: string, i: number, corrige: boolean) => {
    const bon = raisons[v][0]
    return qui + (corrige ? bon : '[' + (i === erreur ? (bon === 'に' ? 'を' : 'に') : bon) + ']') + v + '。'
  }
  const [bon, pourquoi, debut] = raisons[verbes[erreur]]
  return pointer('Touche la seule particule incorrecte.', debut + fr + '.', verbes.map((v, i) => ligne(v, i, false)).join(''), bon, erreur,
    verbes.map((v, i) => ligne(v, i, true)).join(''), pourquoi, {
      retour: rep => ({
        titre: !rep.length ? 'La particule à changer était dans la phrase ' + (erreur + 1) + '.'
          : rep[0] === String(erreur) ? 'Bien vu !' : 'La phrase ' + (Number(rep[0]) + 1) + ' était juste. ' + raisons[verbes[Number(rep[0])]][1],
        notes: ['Dans la phrase ' + (erreur + 1) + ', on remplace ' + (bon === 'に' ? 'を' : 'に') + ' par ' + bon + '. ' + pourquoi, '« ' + debut + fr + '. »'],
      }),
    })
}
// Les deux séries supplémentaires de la page 9 sont facultatives.
export const autresPersonnes = [
  personne9('姉', 'ma grande sœur', ['待ちます', '電話します', '会います'], 0),
  personne9('母', 'ma mère', ['会います', '待ちます', '電話します'], 2),
]

// Page 10.
const trois = ['に', 'を', 'へ']
const depart10 = (heure: string, lieu: string): Plus['retour'] => rep => ({ notes: [garder([
  heure + ' est l’heure du départ. On ajoute に.', 'Avec 出ます, を marque le lieu qu’on quitte, ici ' + lieu + '.'], faux(rep, ['に'], ['を'])).join(' ')] })
const vers10 = (lieu: string): Plus['retour'] => rep => ({ notes: [(rep[0] === 'を' ? 'Avec 行きます, を ne marque pas la destination. ' : '')
  + lieu + 'に行きます et ' + lieu + 'へ行きます conviennent. に met l’accent sur la destination, へ sur la direction.'] })
const message10 = (options: string[]): Plus['retour'] => rep => {
  const dit = options[Number(rep[0])] ?? ''
  return { notes: [(dit.startsWith('Je vais') ? '« Je vais » se dit 行きます. ' : dit.startsWith('Je sors') ? '« Je sors » se dit 出ます. ' : '')
    + 'Avec います, に indique où ton ami se trouve. もう précise qu’il y est déjà.'] }
}
const retrouver10 = (qui: string): Plus['retour'] => rep => ({ notes: [(rep.join('') === 'を待ちます'
  ? 'Ta phrase est correcte, mais elle signifie « J’attends ' + qui + ' ». ' : rep[1] === '待ちます' ? '待ちます veut dire « attendre ». ' : '')
  + 'Pour dire « retrouver quelqu’un », on peut placer に après la personne, puis ajouter 会います.'] })
const verbes10 = [trois, ['待ちます', '会います']]
const gare10 = ['Je vais à la gare.', 'Je sors de la gare.', 'Je suis déjà à la gare.']
const parc10 = ['Je suis déjà au parc.', 'Je vais au parc.', 'Je sors du parc.']
const deux = { consigne: 'Choisis la particule qui convient dans chaque case.' }
const une = { consigne: 'Choisis une particule qui convient.' }
const puis = { consigne: 'Choisis la particule, puis le verbe.' }

// Page 11.
const lieux11 = (bons: string[], notes: string[], bon: string): Plus => ({
  consigne: 'Complète les deux phrases avec に ou で.',
  retour: rep => {
    const f = faux(rep, ...bons.map(b => [b])), n = f.filter(Boolean).length
    return n ? { titre: !rep.length ? 'Comment choisir ?' : n === 1 ? 'Une réponse juste sur deux.' : 'Les deux particules sont à corriger.',
      notes: garder(notes.map((t, i) => 'Phrase ' + (i + 1) + ' · ' + t), f) }
      : { titre: 'Les deux réponses sont justes.', notes: [bon] }
  },
})

const rolesDe = ['Le moyen de transport', 'Le lieu de l’action', 'La destination']
const destination = 'Pour la destination, tu peux choisir に ou へ. Le moyen de transport prend で.'
const journal = 'Tu lis quoi ? Le journal. を suit ici le nom qui désigne ce que tu lis.'
const cafe = 'Tu bois quoi ? Du café. を suit ici le nom qui désigne ce que tu bois.'
const cafes = [usages[1], usages[2], usages[0]]
const maison = 'Tu sors de quel lieu ? De chez toi. を vient juste après 家, la maison.'
const gare = 'Tu sors de la gare. を suit 駅, le lieu que tu quittes.'
const pont = 'Le pont est le chemin que tu empruntes. Place を après 橋, puis termine par le verbe 渡ります.'
const rue = 'Cette rue est le chemin que tu suis. Place を après この道, puis ajoute 歩きます.'
const marque = 'Dans cette phrase, que marque を ?'

export const series: Record<number, ExerciceJournee[]> = {
  2: [
    exercice('L’objet du verbe', 'o', pointer('Touche l’endroit où placer *を*.', 'Chaque matin, je lis un livre.', '毎朝[]本[]読みます。', 'を', 1,
      '毎朝、本を読みます。', 'Tu lis quoi ? Un livre (本). On écrit donc 本を読みます.', {
        retour: rep => ({ titre: rep[0] === '1' ? 'Oui, juste après 本.' : rep[0] === '0' ? '毎朝 indique quand tu lis.' : 'On place を après 本.',
          notes: ['Tu lis quoi ? Un livre (本). On écrit donc 本を読みます.'] }),
      })),
  ],
  3: [
    exercice('Le chemin suivi', 'o', pointer('Touche le *を* qui indique le chemin suivi.', 'Je sors de la gare. Je marche le long de cette rue.', '駅[を]出ます。この道[を]歩きます。', 'を', 1,
      '駅を出ます。この道を歩きます。', 'Je sors de la gare (駅), puis je marche le long de cette rue (この道). C’est la rue que je parcours.', {
        retour: rep => ({ titre: rep[0] === '1' ? 'Oui, c’est le deuxième を.' : rep[0] === '0' ? 'Le premier を indique le lieu qu’on quitte.' : 'C’est le deuxième を.',
          notes: ['Je sors de la gare (駅), puis je marche le long de cette rue (この道). C’est la rue que je parcours.'] }),
      })),
  ],
  4: [
    exercice('L’objet de l’action', 'o',
      choix(marque, usages, 1, journal, '新聞を読みます。', 'Je lis le journal.', { retour: usage(usages, 1, journal) }),
      choix(marque, cafes, 0, cafe, 'コーヒーを飲みます。', 'Je bois du café.', { retour: usage(cafes, 0, cafe) })),
    exercice('Le lieu qu’on quitte', 'o',
      pointer('Touche la case 1 ou 2.', 'Chaque matin, je sors de chez moi.', '毎朝[]家[]出ます。', 'を', 1, '毎朝家を出ます。', maison, { titre: 'Où placer *を* ?', retour: depart4(maison) }),
      pointer('Touche la case 1 ou 2.', 'Chaque matin, je sors de la gare.', '毎朝[]駅[]出ます。', 'を', 1, '毎朝駅を出ます。', gare, { titre: 'Où placer *を* ?', retour: depart4(gare) })),
    exercice('Le chemin parcouru', 'o',
      construire('Je traverse le pont.', '渡ります 橋 を', '橋を渡ります。', pont, [], { titre: 'Construis la phrase', retour: passage4('橋', pont) }),
      construire('Je marche le long de cette rue.', 'を 歩きます この道', 'この道を歩きます。', rue, [], { titre: 'Construis la phrase', retour: passage4('この道', rue) })),
  ],
  5: [
    exercice('L’habitude et l’heure', 'ni', departA('八時')),
  ],
  6: [
    exercice('Aller à l’école', 'ni', trous('À huit heures, je vais à l’école.', '八時[に]学校[に]行きます。',
      'Le premier に indique l’heure, le second la destination.', ['に', 'を', 'Rien'], { consigne: 'Pour chaque case, choisis に, を ou « Rien ».', retour: ecole(false) })),
    exercice('Quitter l’école', 'o', trous('À huit heures, je quitte l’école.', '八時[に]学校[を]出ます。',
      'に indique l’heure et を le lieu que tu quittes.', ['に', 'を', 'Rien'], { consigne: 'Pour chaque case, choisis に, を ou « Rien ».', retour: ecole(true) })),
  ],
  7: [
    exercice('La direction', 'ni', pointer('Touche le *に* que tu peux remplacer par *へ*.', 'À huit heures, je vais à l’école.', '八時[に]学校[に]行きます。', 'へ', 1,
      '八時に学校へ行きます。', 'Après 八時 (« huit heures »), on garde に. Après 学校 (« école »), に et へ conviennent tous les deux.', {
        retour: rep => ({ titre: rep[0] === '1' ? 'Oui, le deuxième に peut devenir へ.' : rep[0] === '0' ? 'Le premier に indique l’heure.' : 'On peut changer le deuxième に.',
          notes: ['Après 八時 (« huit heures »), on garde に. Après 学校 (« école »), に et へ conviennent tous les deux.'] }),
      })),
  ],
  8: [
    exercice('Une personne', 'ni', trous('Mon ami est à la gare.', '友達は駅[に][います]。',
      'La gare est le lieu où se trouve ton ami.', [['に', 'へ'], ['います', 'あります', '行きます']], { ...puis, retour: presence(false) })),
    exercice('Un objet', 'ni', trous('Mon vélo est à la gare.', '自転車は駅[に][あります]。',
      'La gare est le lieu où se trouve le vélo.', [['に', 'へ'], ['います', 'あります', '行きます']], { ...puis, retour: presence(true) })),
  ],
  9: [
    exercice('Le verbe et la personne', 'ni', personne9('母', 'ma mère', ['電話します', '会います', '待ちます'], 1)),
  ],
  10: [
    exercice('L’heure et le départ', 'o',
      trous('À huit heures, je quitte la maison.', '八時[に]家[を]出ます。', 'L’heure prend に et le lieu de départ prend を.', trois, { ...deux, titre: 'Rendez-vous à la gare', retour: depart10('八時', 'la maison') }),
      trous('À sept heures, je sors de la gare.', '七時[に]駅[を]出ます。', 'L’heure prend に et le lieu de départ prend を.', trois, { ...deux, titre: 'À la sortie de la gare', retour: depart10('七時', 'la gare') })),
    exercice('La destination', 'ni',
      trous('Je vais à la gare.', '駅[に/へ]行きます。', 'に et へ conviennent.', trois, { ...une, titre: 'En chemin', retour: vers10('駅') }),
      trous('Je vais au parc.', '公園[に/へ]行きます。', 'に et へ conviennent.', trois, { ...une, titre: 'Un autre trajet', retour: vers10('公園') })),
    exercice('La présence dans un lieu', 'ni',
      choix('Que te dit ton ami ?', gare10, 2, 'もう précise qu’il y est déjà.', 'もう駅にいます。', gare10[2], { titre: 'Un message de ton ami', retour: message10(gare10) }),
      choix('Que te dit ton ami ?', parc10, 0, 'もう précise qu’il y est déjà.', 'もう公園にいます。', parc10[0], { titre: 'Un autre message', retour: message10(parc10) })),
    exercice('La personne et le verbe', 'ni',
      trous('Je retrouve mon ami.', '友達[に][会います]。', 'La personne prend に avec 会います.', verbes10, { ...puis, titre: 'Les retrouvailles', retour: retrouver10('mon ami') }),
      trous('Je retrouve ma mère.', '母[に][会います]。', 'La personne prend に avec 会います.', verbes10, { ...puis, titre: 'Un autre rendez-vous', retour: retrouver10('ma mère') })),
  ],
  11: [
    exercice('Dans la chambre', 'de', trous('Je lis un livre dans ma chambre. Le livre est dans ma chambre.', '部屋[で]本を読みます。本は部屋[に]あります。', '', ['に', 'で'],
      lieux11(['で', 'に'], ['La chambre est le lieu où tu lis. On met で après 部屋.', 'Avec あります, tu indiques où se trouve le livre. On met に après 部屋.'],
        'Avec 読みます, tu dis où tu lis. Avec あります, tu dis où se trouve le livre.'))),
    exercice('À la gare', 'de', trous('Je suis à la gare. J’attends un ami à la gare.', '駅[に]います。駅[で]友達を待ちます。', '', ['に', 'で'],
      lieux11(['に', 'で'], ['います indique où tu te trouves. On met に après 駅.', 'La gare est le lieu où tu attends ton ami. On met で après 駅.'],
        'Avec います, tu dis où tu es. Avec 待ちます, tu dis où tu attends.'))),
  ],
  12: [
    exercice('Moyen et destination', 'de',
      trous('Je vais au bureau en bus.', 'バス[で]会社[に/へ]行きます。', 'Le bus est le moyen, le bureau est la destination. On dit バスで会社に行きます ou バスで会社へ行きます.'),
      trous('Je vais à l’école à vélo.', '自転車[で]学校[に/へ]行きます。', destination)),
  ],
  13: [
    exercice('Le rôle de で', 'de',
      choix('Quel rôle joue で dans cette phrase ?', rolesDe, 1, 'Le parc est le lieu où tu lis. 本を indique ce que tu lis.', '公園で本を読みます。', 'Je lis un livre au parc.'),
      choix('Que marque で ici ?', [rolesDe[1], rolesDe[2], rolesDe[0]], 0, 'La bibliothèque est le lieu où tu étudies.', '図書館で勉強します。', 'J’étudie à la bibliothèque.')),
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
      construire('Je vais au bureau à vélo.', '会社 で 行きます 自転車 に を へ', '自転車で会社に行きます。', '自転車で indique le moyen. 会社に et 会社へ indiquent la destination. Les deux groupes peuvent changer de place.', ['自転車で会社へ行きます。', '会社に自転車で行きます。', '会社へ自転車で行きます。']),
      construire('Je vais à l’école à vélo.', '自転車 行きます へ に 学校 で を', '自転車で学校に行きます。', '自転車で indique le moyen. 学校に et 学校へ indiquent la destination.', ['自転車で学校へ行きます。', '学校に自転車で行きます。', '学校へ自転車で行きます。'])),
  ],
}

export const lexique: Record<string, [string, string]> = {
  電車: ['でんしゃ', 'train'],
  で: ['で', 'lieu de l’action ou moyen employé'],
  学校: ['がっこう', 'école'],
  に: ['に', 'particule'],
  行きます: ['いきます', 'aller'],
  へ: ['え', 'direction'],
  はし: ['はし', 'baguettes'],
  ご飯: ['ごはん', 'riz, repas'],
  を: ['お', 'particule'],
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
  この道: ['このみち', 'cette rue'],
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
const exemple = (onglet: string, jp: string, fr: string, explication = '') => ({ onglet, jp, fr, explication })
export const exemples: Record<number, Exemple[]> = {
  2: [exemple('', 'パンを食べます。', 'Je mange *du pain*.', 'Je mange quoi ? Du pain. L’objet, c’est パン. On écrit donc パン*を*.')],
  3: [
    exemple('Le chemin', '公園を歩きます。', 'Je *marche* dans le parc.'),
    exemple('Le départ', '公園を出ます。', 'Je *sors* du parc.'),
  ],
  5: ['六', '七', '八'].map((h, i) => exemple((i + 6) + ' h', '毎朝、' + h + '時に起きます。',
    'Chaque matin, je me lève *à ' + ['six', 'sept', 'huit'][i] + ' heures*.', '｛毎朝|まいあさ｝ (« chaque matin ») indique une habitude. Ici, on l’emploie sans に.')),
  6: [
    exemple('Maison → Gare', '家を出ます。駅に行きます。', 'Je sors de chez moi. Je vais à la gare.'),
    exemple('Gare → Bureau', '駅を出ます。会社に行きます。', 'Je sors de la gare. Je vais au bureau.'),
  ],
  7: [
    exemple('に · Destination', '会社に行きます。', 'Je vais au bureau.', 'Avec *に*, on met l’accent sur la destination, ici le bureau.'),
    exemple('へ · Direction', '会社へ行きます。', 'Je vais au bureau.', 'Avec *へ*, on souligne la direction du déplacement. On se dirige vers le bureau.'),
  ],
  8: [
    exemple('Le chat', '猫は部屋にいます。', 'Le chat est dans la chambre.', 'Pour une personne ou un animal, on utilise います. Essaie maintenant avec le sac.'),
    exemple('Le sac', 'かばんは部屋にあります。', 'Le sac est dans la chambre.', 'Pour un objet, on utilise あります. Le lieu reste le même, donc on garde *部屋に*.'),
  ],
  9: [
    exemple('Téléphoner', '友達に電話します。', 'Je téléphone à un ami.', 'Avec ｛電話|でんわ｝します, on place *に* après la personne à qui on téléphone.'),
    exemple('Retrouver', '友達に会います。', 'Je retrouve un ami.', 'Avec ｛会|あ｝います, on peut mettre *に* après la personne qu’on retrouve.'),
    exemple('Attendre', '友達を待ちます。', 'J’attends un ami.', 'Avec ｛待|ま｝ちます, on place ~を~ après la personne qu’on attend.'),
  ],
  11: [
    exemple('Présence', '図書館にいます。', 'Je ~suis~ à la bibliothèque.'),
    exemple('Action', '図書館で勉強します。', 'J’*étudie* à la bibliothèque.'),
  ],
  12: [
    exemple('Transport', '電車で学校に行きます。', 'Je vais à l’école *en train*.', 'Le train est le moyen de transport. L’école est la destination, indiquée ici par に.'),
    exemple('Outil', 'はしでご飯を食べます。', 'Je mange du riz *avec des baguettes*.', 'はしで indique l’outil. ご飯を indique ce que tu manges.'),
  ],
}
export const lecons: Record<number, string> = {
  2: 'La particule *を* se prononce « o ». Elle se place juste après l’objet du verbe, par exemple ce que tu manges ou ce que tu lis.',
  3: 'Avec certains verbes de déplacement, *を* indique le chemin qu’on suit ou le lieu qu’on quitte. Ici, seul le verbe change.',
  5: 'Place *に* après l’heure à laquelle se déroule l’action. Essaie de décaler le réveil.',
  6: 'Avec ｛行|い｝きます (« aller »), place *に* après le lieu où tu vas. Avec ｛出|で｝ます (« sortir »), place ~を~ après le lieu que tu quittes.',
  7: 'Pour dire « Je vais au bureau », tu peux utiliser *に* ou *へ*. La particule *へ* se lit え (« é »).',
  8: 'Pour dire où se trouve quelqu’un ou quelque chose, place *に* après le lieu.',
  9: 'Après ｛友達|ともだち｝ (« ami »), le choix entre に et を dépend du verbe. Compare les trois phrases.',
  11: 'Pour dire où tu es, utilise ~に~. Pour indiquer où se déroule une activité, place *で* après le lieu.',
  12: 'Place *で* après le moyen de transport ou l’outil que tu utilises.',
}
/** Dans le dialogue, à la page 7. */
export const ehwa = '会社へはバスで行きますか。'
export const dialogueFr = [
  'Vous vous levez à quelle heure, le matin ?', 'À six heures. Ensuite, je mange du pain.', 'Vous allez au bureau en bus ?',
  'Non, en train. Dans le train, je lis un livre.', 'Où déjeunez-vous ?', 'Dans un restaurant près du bureau.',
]

/** Les premières pages donnent la forme « je » des verbes et le rôle de la particule du jour. */
const auJe: Record<string, string> = {
  食べます: 'je mange', 読みます: 'je lis', 出ます: 'je sors', 歩きます: 'je marche', 渡ります: 'je traverse', 飲みます: 'je bois', 起きます: 'je me lève', 行きます: 'je vais',
}
const roles: Record<string, string> = {
  '2を': 'marque ici l’objet du verbe', '3を': 'particule qui suit ici un lieu', '7へ': 'particule de direction', '7で': 'en, par ce moyen',
  '8に': 'particule de lieu ici', '8へ': 'particule de direction', '10へ': 'particule',
  '11で': 'lieu de l’action', '11に': 'lieu de présence', '11を': 'marque ici l’objet du verbe',
}
export const sensDe = (page: number, mot: string) => roles[page + mot] ?? (page <= 7 ? auJe[mot] : undefined) ?? lexique[mot][1]
/** Les particules mises en avant : celles du jour, puis dans une seconde couleur celles qu'on leur compare. */
const couleurs: Record<number, [string, string?]> = {
  2: ['を'], 3: ['を'], 4: ['を'], 5: ['に'], 6: ['に', 'を'], 7: ['にへ'], 8: ['に'], 9: ['に', 'を'], 10: ['にをへ'], 11: ['で', 'に'],
}
export function couleurDe(page: number, mot: string) {
  const [bleu, vert] = couleurs[page] ?? ['にをへでは']
  return bleu.includes(mot) ? 'bleu' : vert?.includes(mot) ? 'vert' : undefined
}

/** Ce qu'on explique après la réponse. À partir de la page 12, on dit d'abord quelle case corriger. */
export function retourDe(q: QuestionJournee, rep: string[]): Retour {
  if (q.retour) return q.retour(rep)
  let note = ''
  if (q.type === 'trous' && rep.length && !estJuste(q, rep)) {
    const cases = champs(q.phrase).map((options, i) => options.includes(rep[i]) ? 0 : i + 1).filter(Boolean)
    if (cases.length === 1) note = 'Seule la case ' + cases[0] + ' est à corriger. '
    if (q.phrase.endsWith('友達[に]会います。') && rep[1] === 'を') note += 'Avec 会います, on dit 友達に会います. Avec 待ちます, on dirait 友達を待ちます. '
    if (q.phrase.startsWith('駅[で]') && rep[0] === 'に') note += '駅にいます signifie « Je suis à la gare ». Ici, tu y fais quelque chose. '
  }
  return { notes: [note + q.pourquoi] }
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
    return retenu === 'Rien' ? '、' : retenu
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
