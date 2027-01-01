import { choix, construire, ecrire, exercice, selon, type Exemple, type PageRegle, type Pilote, type QuestionJournee } from './format.ts'

/** Chercher un verbe : d'abord le dictionnaire et les familles de verbes, puis la forme en て, une terminaison à la fois. */
const DICO = 'forme-dico', TE = 'forme-te'

const nouveaux: Record<string, [string, string]> = {
  // Verbes, de la forme polie au dictionnaire
  閉める: ['しめる', 'fermer (forme du dictionnaire)'],
  教える: ['おしえる', 'enseigner, indiquer (forme du dictionnaire)'],
  急ぐ: ['いそぐ', 'se dépêcher (forme du dictionnaire)'],
  待ちます: ['まちます', 'attendre'], 待つ: ['まつ', 'attendre (forme du dictionnaire)'],
  買う: ['かう', 'acheter (forme du dictionnaire)'], 遊ぶ: ['あそぶ', 'jouer (forme du dictionnaire)'],
  勉強する: ['べんきょうする', 'étudier (forme du dictionnaire)'], 電話する: ['でんわする', 'téléphoner (forme du dictionnaire)'],
  覚える: ['おぼえる', 'retenir, apprendre (forme du dictionnaire)'], 忘れる: ['わすれる', 'oublier (forme du dictionnaire)'],
  借ります: ['かります', 'emprunter'], 借りる: ['かりる', 'emprunter (forme du dictionnaire)'],
  いる: ['いる', 'être là (forme du dictionnaire)'], 着る: ['きる', 'mettre un vêtement (forme du dictionnaire)'],
  入ります: ['はいります', 'entrer'], 入る: ['はいる', 'entrer (forme du dictionnaire)'],
  走ります: ['はしります', 'courir'], 走る: ['はしる', 'courir (forme du dictionnaire)'],
  作ります: ['つくります', 'fabriquer, préparer'], 作る: ['つくる', 'fabriquer, préparer (forme du dictionnaire)'],
  出かける: ['でかける', 'sortir (forme du dictionnaire)'], 会う: ['あう', 'voir, rencontrer (forme du dictionnaire)'],
  座る: ['すわる', 's’asseoir (forme du dictionnaire)'], 洗う: ['あらう', 'laver (forme du dictionnaire)'],
  死ぬ: ['しぬ', 'mourir (forme du dictionnaire)'],
  // Formes en て
  起きて: ['おきて', 'se lever (forme en て)'], 教えて: ['おしえて', 'enseigner, indiquer (forme en て)'],
  覚えて: ['おぼえて', 'retenir, apprendre (forme en て)'], 寝て: ['ねて', 'dormir, se coucher (forme en て)'],
  答えて: ['こたえて', 'répondre (forme en て)'], 着て: ['きて', 'mettre un vêtement (forme en て)'],
  降りて: ['おりて', 'descendre (forme en て)'], 止めて: ['とめて', 'arrêter, garer (forme en て)'],
  食べて: ['たべて', 'manger (forme en て)'],
  練習して: ['れんしゅうして', 's’entraîner (forme en て)'], 掃除して: ['そうじして', 'faire le ménage (forme en て)'],
  持って: ['もって', 'tenir, porter (forme en て)'], 座って: ['すわって', 's’asseoir (forme en て)'],
  手伝って: ['てつだって', 'aider (forme en て)'], 立って: ['たって', 'se mettre debout (forme en て)'],
  切って: ['きって', 'couper (forme en て)'], 入って: ['はいって', 'entrer (forme en て)'],
  帰って: ['かえって', 'rentrer (forme en て)'], 走って: ['はしって', 'courir (forme en て)'],
  洗って: ['あらって', 'laver (forme en て)'], 歌って: ['うたって', 'chanter (forme en て)'],
  作って: ['つくって', 'fabriquer, préparer (forme en て)'], 乗って: ['のって', 'monter, prendre un transport (forme en て)'],
  待って: ['まって', 'attendre (forme en て)'], 登って: ['のぼって', 'gravir (forme en て)'],
  使って: ['つかって', 'utiliser (forme en て)'], 曲がって: ['まがって', 'tourner (forme en て)'],
  呼んで: ['よんで', 'appeler, inviter (forme en て)'], 死んで: ['しんで', 'mourir (forme en て)'],
  飲んで: ['のんで', 'boire, prendre un médicament (forme en て)'], 並んで: ['ならんで', 'faire la queue (forme en て)'],
  運んで: ['はこんで', 'transporter (forme en て)'],
  返して: ['かえして', 'rendre (forme en て)'], 貸して: ['かして', 'prêter (forme en て)'],
  置いて: ['おいて', 'poser (forme en て)'], 働いて: ['はたらいて', 'travailler (forme en て)'],
  泳いで: ['およいで', 'nager (forme en て)'], 消して: ['けして', 'éteindre (forme en て)'],
  押して: ['おして', 'appuyer (forme en て)'], 出して: ['だして', 'sortir quelque chose (forme en て)'],
  行って: ['いって', 'aller (forme en て)'],
  // Personnes, lieux et choses
  私: ['わたし', 'moi, je'], 友だち: ['ともだち', 'ami'], 家: ['いえ', 'maison'], 部屋: ['へや', 'chambre, pièce'],
  駅: ['えき', 'gare'], 学校: ['がっこう', 'école'], 公園: ['こうえん', 'parc'], 山: ['やま', 'montagne'],
  写真: ['しゃしん', 'photo'], 言葉: ['ことば', 'mot, langue'], 手紙: ['てがみ', 'lettre'], 電話: ['でんわ', 'téléphone'],
  昼ご飯: ['ひるごはん', 'déjeuner'], パン: ['ぱん', 'pain'], 野菜: ['やさい', 'légumes'], 料理: ['りょうり', 'cuisine, plat'],
  薬: ['くすり', 'médicament'], 荷物: ['にもつ', 'bagage'], 服: ['ふく', 'vêtements'], 手: ['て', 'main'], 掃除: ['そうじ', 'ménage'],
  車: ['くるま', 'voiture'], バス: ['ばす', 'bus'], テレビ: ['てれび', 'télévision'],
  電気: ['でんき', 'lumière, électricité'], ボタン: ['ぼたん', 'bouton'], ペン: ['ぺん', 'stylo'], 右: ['みぎ', 'droite'],
  // Moments et manières
  今日: ['きょう', 'aujourd’hui'], 毎日: ['まいにち', 'tous les jours'], 次: ['つぎ', 'suivant'],
  早く: ['はやく', 'tôt, vite'], 静かに: ['しずかに', 'sans bruit'], ゆっくり: ['ゆっくり', 'lentement'],
  たくさん: ['たくさん', 'beaucoup'], まで: ['まで', 'jusqu’à'],
  // Tuiles
  この本を: ['このほんお', 'ce livre, objet du verbe'], 駅の前で: ['えきのまえで', 'devant la gare'],
}

/** Une erreur écrite en kanji vaut aussi en kana : « 帰て » et « かえて ». */
function enKana(erreurs: Record<string, string>, phrase: string, kana: string) {
  const ecrit = phrase.match(/\[(.+?)\]/)![1]
  let fin = 0
  while (fin < ecrit.length && ecrit.at(-1 - fin) === kana.at(-1 - fin)) fin++
  const debut = ecrit.slice(0, ecrit.length - fin), lu = kana.slice(0, kana.length - fin)
  return Object.fromEntries(Object.entries(erreurs).flatMap(([e, note]) => [[e, note], ...(debut && e.startsWith(debut) ? [[lu + e.slice(debut.length), note]] : [])]))
}
const clavier = (demande: string, phrase: string, consigne: string, kana: string, pourquoi: string, erreurs: Record<string, string> = {}, autres: string[] = []) =>
  ecrire(demande, phrase, consigne, kana, pourquoi, enKana(erreurs, phrase, kana), autres)

const poli = 'C’est la forme polie. Le dictionnaire emploie une forme plus simple, sans ます.'
/** « 閉める » dans 辞書では「閉める」です。 `depart` : le verbe poli, avec sa lecture. */
const chercher = (sens: string, ecrit: string, kana: string, depart: string, pourquoi: string, erreurs: Record<string, string> = {}) =>
  clavier('Comment cherches-tu « ' + sens + ' » dans le dictionnaire ?', '辞書では「[' + ecrit + ']」です。', 'Complète à partir de *' + depart + '*.', kana, pourquoi,
    { [depart.replace(/｛(.+?)\|.+?｝/g, '$1')]: poli, ...erreurs })
const dico = 'C’est encore la forme du dictionnaire. Devant ください, il faut la forme en て.'
/** Une demande avec ください. `depart` : le verbe du dictionnaire, avec sa lecture. */
const demander = (demande: string, phrase: string, kana: string, depart: string, pourquoi: string, erreurs: Record<string, string> = {}, autres: string[] = [], plus = '') =>
  clavier(demande, phrase, 'Complète à partir de *' + depart + '* à la forme en *て*.' + plus, kana, pourquoi,
    { [depart.replace(/｛(.+?)\|.+?｝/g, '$1')]: dico, ...erreurs }, autres)
const comparer = (demande: string, options: string[], juste: number, pourquoi: string, erreurs: Record<string, string>) =>
  choix(demande, options, juste, pourquoi, '', undefined, selon(pourquoi, erreurs))
const ex = (onglet: string, jp: string, fr: string, explication: string): Exemple => ({ onglet, jp, fr, explication })

export default function enrichir(p: Pilote): Pilote {
  // Les exercices du chapitre d'origine, replacés là où leur règle vient d'être expliquée.
  const [dicoForme, dicoSituation, dicoTest, teForme, teSituation, teTest] = p.pages.map(x => x.exercices)
  const reprise = (e: { reprise?: QuestionJournee }) => e.reprise!
  const avec = (q: QuestionJournee, erreurs: Record<string, string>): QuestionJournee => ({ ...q, ...selon(q.pourquoi, erreurs) })
  const expliquer = (q: QuestionJournee, pourquoi: string): QuestionJournee => ({ ...q, pourquoi })

  const pages: Pilote['pages'] = [
    // Séance 1 : retrouver la forme du dictionnaire.
    {
      titre: 'Trouver un verbe dans le dictionnaire',
      texte: 'Tu connais les verbes polis, en *ます*. Le dictionnaire les range sous une forme plus simple, la *forme du dictionnaire*. Le sens ne change pas. Commence par les verbes qui ont le son « e » devant ます : enlève ます et ajoute *る*. On les appelle les verbes du *groupe 2*.',
      schema: ['｛食|た｝べます', '｛食|た｝べ', '｛食|た｝べ*る*'],
      exemples: [
        ex('Manger', '食べます、食べる', 'manger : la forme polie, puis le dictionnaire', 'On entend « be » devant ます. ます part, *る* arrive.'),
        ex('Dormir', '寝ます、寝る。', 'dormir : la forme polie, puis le dictionnaire', 'On entend « ne » devant ます. Le début, ｛寝|ね｝, ne bouge pas.'),
      ],
      exercices: [exercice('Le son « e » devant ます', DICO,
        chercher('fermer', '閉める', 'しめる', '｛閉|し｝めます', '｛閉|し｝めます a le son « me » devant ます : il est du groupe 2. Pour ce groupe, on remplace simplement ます par る.', { 閉む: 'Le め fait partie du verbe : il reste devant る.', 閉めむ: 'Dans cette famille, on ajoute toujours る.' }),
        chercher('enseigner', '教える', 'おしえる', '｛教|おし｝えます', '｛教|おし｝えます a le son « e » devant ます : il est du groupe 2. Pour ce groupe, on remplace simplement ます par る.', { 教う: 'Le え fait partie du verbe : il reste devant る.', 教る: 'Garde le え : seul ます s’en va.' }))],
    },
    {
      titre: 'Quand le son « i » précède ます',
      texte: 'Au *groupe 1*, on entend « i » juste avant ます. Enlève ます et passe à la colonne « u » sur la même ligne du tableau des kana. Par exemple, み devient *む*, び devient *ぶ* et し devient *す*. Attention, certains verbes en « i » suivent une autre règle.',
      schema: ['｛読|よ｝みます', '｛読|よ｝み', '｛読|よ｝*む*'],
      exemples: [
        ex('Lire', '読みます、読む。', 'lire : la forme polie, puis le dictionnaire', '« mi » devient « mu » : み, puis *む*.'),
        ex('Se dépêcher', '急ぎます、急ぐ。', 'se dépêcher : la forme polie, puis le dictionnaire', '« gi » devient « gu » : ぎ, puis *ぐ*.'),
        ex('Attendre', '待ちます、待つ。', 'attendre : la forme polie, puis le dictionnaire', '« chi » devient « tsu » : ces deux kana sont sur la même ligne du tableau, た ち つ て と.'),
        ex('Acheter', '買います、買う。', 'acheter : la forme polie, puis le dictionnaire', 'Ici, « i » est tout seul : い devient *う*.'),
      ],
      exercices: [exercice('Du son « i » au son « u »', DICO,
        avec(dicoForme[0].question, { 話します: poli, はなします: poli, 話しる: 'る s’ajoute aux verbes du groupe 2. Ici, し change de son.', はなしる: 'る s’ajoute aux verbes du groupe 2. Ici, し change de son.' }),
        chercher('jouer, s’amuser', '遊ぶ', 'あそぶ', '｛遊|あそ｝びます', '｛遊|あそ｝びます est du groupe 1. On enlève ます, et le dernier son passe de « i » à « u » : « bi » devient « bu ».', { 遊びる: 'る s’ajoute aux verbes du groupe 2. Ici, び change de son.', 遊む: 'Garde la consonne : « bi » devient « bu », pas « mu ».' }))],
    },
    {
      titre: 'Deux verbes à part',
      texte: 'Deux verbes très courants sont irréguliers. します devient *する*. ｛来|き｝ます devient *｛来|く｝る* : le kanji reste le même, mais sa lecture change. Les verbes faits d’un nom et de します se terminent aussi par する.',
      exemples: [
        ex('Faire', 'します、する。', 'faire : la forme polie, puis le dictionnaire', 'し devient *す*, puis on ajoute る.'),
        ex('Venir', '来ます、来る。', 'venir : la forme polie, puis le dictionnaire', 'On lit « ki » dans ｛来|き｝ます, mais « ku » dans ｛来|く｝る.'),
      ],
      exercices: [exercice('Un nom et します', DICO,
        chercher('étudier', '勉強する', 'べんきょうする', '｛勉強|べんきょう｝します', '｛勉強|べんきょう｝します contient します, qui est un verbe à part : il devient する dans le dictionnaire. ｛勉強|べんきょう｝, « étude », ne change pas.', { 勉強す: 'する a deux kana : il manque る.', 勉強しる: 'し change aussi : il devient す devant る.' }),
        chercher('téléphoner', '電話する', 'でんわする', '｛電話|でんわ｝します', '｛電話|でんわ｝します contient します, qui est un verbe à part : il devient する dans le dictionnaire. ｛電話|でんわ｝, « téléphone », ne change pas.', { 電話す: 'する a deux kana : il manque る.', 電話しる: 'し change aussi : il devient す devant る.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        dicoTest[0],
        exercice('Le verbe à part', DICO,
          comparer('Tu as lu ｛来|き｝ます, « venir ». Sous quels kana le cherches-tu ?', ['きる', 'くる', 'くむ'], 1, '｛来|き｝ます est un verbe à part : on lit « ki » devant ます, mais « ku » dans le dictionnaire. On le cherche donc à くる.', { 0: 'きる existe, mais c’est un autre verbe : « couper » ou « mettre un vêtement ». ｛来|き｝ます se cherche à くる.', 2: 'くむ existe, mais c’est un autre verbe : « puiser de l’eau ». ｛来|き｝ます se cherche à くる.' }),
          comparer('Tu as lu します, « faire ». Sous quels kana le cherches-tu ?', ['しる', 'しむ', 'する'], 2, 'します est un verbe à part : on dit « shi » devant ます, mais « su » dans le dictionnaire. On le cherche donc à する.', { 0: 'しる existe, mais c’est un autre verbe : « savoir, connaître ». します se cherche à する.', 1: 'しむ ne veut pas dire « faire ». します est un verbe à part, qui se cherche à する.' })),
        exercice('Écrire le verbe', DICO,
          chercher('retenir, apprendre', '覚える', 'おぼえる', '｛覚|おぼ｝えます', '｛覚|おぼ｝えます a le son « e » devant ます : il est du groupe 2. On remplace donc simplement ます par る.', { 覚う: 'Le え fait partie du verbe : il reste devant る.' }),
          chercher('oublier', '忘れる', 'わすれる', '｛忘|わす｝れます', '｛忘|わす｝れます a le son « re » devant ます : il est du groupe 2. On remplace donc simplement ます par る.', { 忘る: 'Le れ fait partie du verbe : il reste devant る.' })),
      ],
    },

    // Séance 2 : les familles et leurs limites.
    {
      titre: 'Reconnaître la famille d’un verbe',
      texte: 'Écoute le son devant ます. Le son « e » indique le groupe 2. Le son « i » indique le plus souvent le groupe 1, mais *pas toujours*. Quelques verbes courants ont le son « i » et sont du groupe 2. Rien ne les signale, alors retiens-les : ｛見|み｝ます, ｛着|き｝ます, います, ｛起|お｝きます, ｛借|か｝ります, ｛降|お｝ります.',
      exemples: [
        ex('Se lever', '起きます、起きる。', 'se lever : la forme polie, puis le dictionnaire', 'Le son « i » reste : ｛起|お｝きます est du groupe 2, donc ます devient *る*.'),
        ex('Emprunter', '借ります、借りる。', 'emprunter : la forme polie, puis le dictionnaire', 'り reste devant *る*. C’est un verbe du groupe 2 à retenir.'),
        ex('Être là', 'います、いる。', 'être là (personne, animal) : la forme polie, puis le dictionnaire', 'い reste devant *る*. C’est aussi un verbe du groupe 2.'),
      ],
      exercices: [exercice('Un « i » qui reste', DICO,
        avec(reprise(dicoForme[0]), { 見ます: poli, みます: poli, 見む: '｛見|み｝ます fait partie des verbes à retenir : son « i » reste, et る remplace ます.', む: 'Le « mi » de ｛見|み｝ます reste : ce verbe est du groupe 2.' }),
        chercher('mettre un vêtement', '着る', 'きる', '｛着|き｝ます', '｛着|き｝ます fait partie des verbes à retenir : groupe 2, donc ます devient る.', { 着く: 'Le « ki » de ｛着|き｝ます ne change pas : ce verbe est du groupe 2.' }))],
    },
    {
      titre: 'La fin る ne suffit pas',
      texte: 'Mets d’abord à part する et ｛来|く｝る. Un verbe qui ne finit pas par る est du groupe 1. Les autres peuvent appartenir à l’un ou l’autre groupe. Pour trancher, pense à sa forme polie. Si る devient *り* devant ます, c’est le *groupe 1*. Si る ~disparaît~, c’est le ~groupe 2~.',
      exemples: [
        ex('Préparer', '作ります、作る。', 'préparer, fabriquer : la forme polie, puis le dictionnaire', 'る et *り* se répondent : groupe 1.'),
        ex('Manger', '食べます、食べる', 'manger : la forme polie, puis le dictionnaire', 'Aucun り dans la forme polie, る ~disparaît~ : groupe 2.'),
        ex('Entrer', '入ります、入る。', 'entrer : la forme polie, puis le dictionnaire', 'La fin en « iru » fait penser au groupe 2. Pourtant, *り* apparaît : groupe 1.'),
        ex('Courir', '走ります、走る。', 'courir : la forme polie, puis le dictionnaire', 'Encore une fin en « iru », et encore *り* : groupe 1. ｛借|か｝ります, lui, garde son り devant る : c’est un verbe à retenir.'),
      ],
      exercices: [dicoSituation[0]],
    },
    {
      titre: 'Un verbe devant un nom',
      texte: '｛飲|の｝みます et ｛飲|の｝む ont le même sens, mais ます est poli. La forme du dictionnaire sert aussi dans la phrase. Placée *devant un nom*, elle le précise. Devant ｛時間|じかん｝, elle dit à quoi sert ce temps : « le temps de… » ou « l’heure de… ».',
      schema: ['｛食|た｝べます', '｛食|た｝べる', '｛食|た｝べる *｛時間|じかん｝*'],
      exemples: [
        ex('Le temps de…', '今日は食べる時間がありません。', 'Aujourd’hui, je n’ai pas le temps de manger.', '*｛食|た｝べる* précise ｛時間|じかん｝ : le temps de manger. La politesse vient à la fin, avec ありません.'),
        ex('L’heure de…', '昼ご飯を作る時間です。', 'C’est l’heure de préparer le déjeuner.', '*｛作|つく｝る* précise ｛時間|じかん｝. です suffit pour rester poli.'),
      ],
      exercices: [exercice('Le temps de…', DICO,
        clavier('C’est l’heure de sortir.', '[出かける]時間です。', 'Complète à partir de *｛出|で｝かけます*.', 'でかける', 'Devant ｛時間|じかん｝, on emploie la forme du dictionnaire. ｛出|で｝かけます est du groupe 2 : ます devient る.',
          { 出かけます: 'Devant un nom, on n’emploie pas ます. La politesse vient à la fin, avec です.', 出かく: 'Le け fait partie du verbe : il reste devant る.' }, ['出掛ける']),
        clavier('J’ai le temps de voir un ami.', '友だちに[会う]時間があります。', 'Complète à partir de *｛会|あ｝います*.', 'あう', 'Devant ｛時間|じかん｝, on emploie la forme du dictionnaire. ｛会|あ｝います est du groupe 1 : い devient う.',
          { 会います: 'Devant un nom, on n’emploie pas ます. La politesse vient à la fin, avec あります.', 会いる: '｛会|あ｝います est du groupe 1 : い devient う.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('Trouver la famille', DICO,
          comparer('｛知|し｝る, « savoir », donne ｛知|し｝ります à la forme polie. Quelle est sa famille ?', ['Le groupe 1', 'Le groupe 2', 'Un verbe à part, comme する'], 0, 'る devient り devant ます : ｛知|し｝る est du groupe 1, malgré sa fin en « iru ».', { 1: 'Au groupe 2, る disparaîtrait devant ます. Ici, il devient り.', 2: 'Seuls する et ｛来|く｝る sont à part pour cette forme.' }),
          comparer('｛浴|あ｝びる, « prendre (une douche) », donne ｛浴|あ｝びます à la forme polie. Quelle est sa famille ?', ['Un verbe à part, comme ｛来|く｝る', 'Le groupe 1', 'Le groupe 2'], 2, 'る disparaît devant ます : ｛浴|あ｝びる est donc du groupe 2, même si on entend « i » avant る. Il faut retenir ce verbe.', { 0: 'Seuls する et ｛来|く｝る sont des verbes à part. ｛浴|あ｝びる suit une règle régulière : る disparaît devant ます.', 1: 'Au groupe 1, る devient り devant ます, comme dans ｛帰|かえ｝ります. Ici, on dit ｛浴|あ｝びます : る disparaît.' })),
        exercice('Écrire le verbe', DICO,
          chercher('s’asseoir', '座る', 'すわる', '｛座|すわ｝ります', '｛座|すわ｝ります est du groupe 1. On enlève ます, et le dernier son passe de « i » à « u » : « ri » devient « ru ».', { 座りる: '｛座|すわ｝ります ne fait pas partie des verbes à retenir : り devient る.' }),
          chercher('laver', '洗う', 'あらう', '｛洗|あら｝います', '｛洗|あら｝います est du groupe 1. On enlève ます, et le dernier son passe de « i » à « u » : い devient う.', { 洗いる: '｛洗|あら｝います est du groupe 1 : い devient う.', 洗る: 'Aucun る ici : c’est い qui change de son.' })),
        { ...dicoTest[1], question: expliquer(dicoTest[1].question, '｛寝|ね｝る est à la forme du dictionnaire devant ｛時間|じかん｝ : « l’heure de dormir ». もう veut dire « déjà ».'),
          reprise: expliquer(reprise(dicoTest[1]), '｛読|よ｝む est à la forme du dictionnaire devant ｛時間|じかん｝ : « le temps de lire ». ｛本|ほん｝を dit ce qu’on lit.') },
      ],
    },

    // Séance 3 : la forme en て la plus simple.
    {
      titre: 'Demander une action avec て',
      texte: 'Pour demander poliment une action, on emploie la *forme en て*, suivie de ください. Pars toujours de la forme du dictionnaire. Avec un verbe du groupe 2, c’est simple : enlève る et ajoute *て*.',
      schema: ['｛食|た｝べる', '｛食|た｝べ', '｛食|た｝べ*て*', '｛食|た｝べ*て*ください'],
      exemples: [
        ex('Fermer', '窓を閉めてください。', 'Fermez la fenêtre, s’il vous plaît.', '｛閉|し｝める perd る et prend *て*.'),
        ex('Regarder', 'この写真を見てください。', 'Regardez cette photo, s’il vous plaît.', '｛見|み｝る est un verbe court du groupe 2 : il reste ｛見|み｝, puis *て*.'),
        ex('Se lever', '早く起きてください。', 'Levez-vous tôt, s’il vous plaît.', '｛起|お｝きる est du groupe 2 : il reste ｛起|お｝き, puis *て*.'),
      ],
      exercices: [exercice('Demander au groupe 2', TE,
        demander('Dites-moi votre nom, s’il vous plaît.', '名前を[教えて]ください。', 'おしえて', '｛教|おし｝える', 'Devant ください, le verbe se met à la forme en て. ｛教|おし｝える est du groupe 2 : on enlève る et on ajoute て.', { 教えるて: 'Enlève る avant d’ajouter て.', 教えって: 'Pas de petit っ dans cette famille : ajoute seulement て.' }),
        demander('Apprenez ce mot, s’il vous plaît.', 'この言葉を[覚えて]ください。', 'おぼえて', '｛覚|おぼ｝える', 'Devant ください, le verbe se met à la forme en て. ｛覚|おぼ｝える est du groupe 2 : on enlève る et on ajoute て.', { 覚えるて: 'Enlève る avant d’ajouter て.', 覚えって: 'Pas de petit っ dans cette famille : ajoute seulement て.' }, ['憶えて']))],
    },
    {
      titre: 'する et ｛来|く｝る, encore à part',
      texte: 'Les deux verbes à part ont aussi leur propre forme en て. する devient *して*. ｛来|く｝る devient *｛来|き｝て* : sa lecture change de nouveau. Un nom suivi de する fait la même chose que する seul.',
      exemples: [
        ex('Faire', '静かにしてください。', 'Ne faites pas de bruit, s’il vous plaît.', 'する devient *して*. ｛静|しず｝かにする veut dire « ne pas faire de bruit ».'),
        ex('Venir', '早く来てください。', 'Venez vite, s’il vous plaît.', 'On lit « ku » dans ｛来|く｝る, mais « ki » dans *｛来|き｝て*.'),
      ],
      exercices: [exercice('Un nom et する', TE,
        demander('Entraînez-vous tous les jours, s’il vous plaît.', '毎日[練習して]ください。', 'れんしゅうして', '｛練習|れんしゅう｝する', 'Devant ください, le verbe se met à la forme en て. する est un verbe à part : il devient して. ｛練習|れんしゅう｝ ne change pas.', { 練習すて: 'す change aussi : する devient して.', 練習って: 'Garde la partie する, qui devient して.' }, ['練習をして', 'れんしゅうをして']),
        demander('Faites le ménage dans la chambre, s’il vous plaît.', '部屋を[掃除して]ください。', 'そうじして', '｛掃除|そうじ｝する', 'Devant ください, le verbe se met à la forme en て. する est un verbe à part : il devient して. ｛掃除|そうじ｝ ne change pas.', { 掃除すて: 'す change aussi : する devient して.', 掃除って: 'Garde la partie する, qui devient して.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('La bonne demande', TE,
          comparer('Demande à une amie de te montrer sa photo, avec ｛見|み｝せる (groupe 2).', ['｛写真|しゃしん｝を｛見|み｝せってください。', '｛写真|しゃしん｝を｛見|み｝せるください。', '｛写真|しゃしん｝を｛見|み｝せてください。'], 2, '« Montre-moi la photo, s’il te plaît. » ｛見|み｝せる est du groupe 2 : on enlève る et on ajoute て devant ください.', { 0: 'Cette phrase ne se dit pas. ｛見|み｝せる est du groupe 2 : on enlève る et on ajoute て, sans petit っ.', 1: 'Cette phrase ne se dit pas. ください ne suit pas la forme du dictionnaire. Il lui faut la forme en て : ｛見|み｝せて.' }),
          comparer('Demande à un collègue de téléphoner demain, avec ｛電話|でんわ｝する.', ['｛明日|あした｝｛電話|でんわ｝してください。', '｛明日|あした｝｛電話|でんわ｝すてください。', '｛明日|あした｝｛電話|でんわ｝するください。'], 0, '« Téléphone demain, s’il te plaît. » する est un verbe à part : devant ください, il devient して. ｛電話|でんわ｝ ne change pas.', { 1: 'Cette phrase ne se dit pas. す ne reste pas devant て : する devient して.', 2: 'Cette phrase ne se dit pas. ください ne suit pas la forme du dictionnaire. Il lui faut la forme en て : ｛電話|でんわ｝して.' })),
        exercice('Écrire la demande', TE,
          demander('Couchez-vous tôt aujourd’hui, s’il vous plaît.', '今日は早く[寝て]ください。', 'ねて', '｛寝|ね｝る', 'Devant ください, le verbe se met à la forme en て. ｛寝|ね｝る est du groupe 2 : on enlève る, il reste ｛寝|ね｝, et on ajoute て.', { 寝って: '｛寝|ね｝る est du groupe 2 : pas de petit っ.' }),
          demander('Répondez en japonais, s’il vous plaît.', '日本語で[答えて]ください。', 'こたえて', '｛答|こた｝える', 'Devant ください, le verbe se met à la forme en て. ｛答|こた｝える est du groupe 2 : on enlève る et on ajoute て.', { 答えって: '｛答|こた｝える est du groupe 2 : pas de petit っ.' })),
        exercice('Construire la demande', TE, expliquer(teTest[1].question, 'Le moment vient d’abord, avec le jour avant l’heure : ｛明日|あした｝｛七時|しちじ｝に. Puis le lieu, ここへ. ｛来|く｝る devient ｛来|き｝て devant ください.'),
          construire('Venez à la gare avec un ami, s’il vous plaît.', '来て 駅へ ください 友だちと', '友だちと駅へ来てください。', 'と dit avec qui : ｛友|とも｝だちと. へ dit où : ｛駅|えき｝へ. ｛来|く｝る devient ｛来|き｝て devant ください, et la demande ferme la phrase.', ['駅へ友だちと来てください。'])),
      ],
    },

    // Séance 4 : う, つ, る.
    {
      titre: 'Les verbes en う, つ et る',
      texte: 'Au groupe 1, la forme en て dépend du dernier kana. Commence par trois fins qui donnent le même résultat : う, つ et る deviennent *って*. Le petit っ marque un court arrêt de la voix. Pour る, il s’agit bien des verbes du groupe 1.',
      schema: ['｛買|か｝う', '｛買|か｝*って*', '｛買|か｝*って*ください'],
      exemples: [
        ex('En う', 'パンを買ってください。', 'Achetez du pain, s’il vous plaît.', '｛買|か｝う : う devient *って*.'),
        ex('En つ', 'この荷物を持ってください。', 'Tenez ce bagage, s’il vous plaît.', '｛持|も｝つ : つ devient *って*.'),
        ex('En る', 'ここに座ってください。', 'Asseyez-vous ici, s’il vous plaît.', '｛座|すわ｝る est du groupe 1, car on dit ｛座|すわ｝ります : る devient *って*.'),
      ],
      exercices: [
        exercice('Trois fins, un résultat', TE,
          demander('Aidez-moi à faire le ménage, s’il vous plaît.', '掃除を[手伝って]ください。', 'てつだって', '｛手伝|てつだ｝う', 'Devant ください, le verbe se met à la forme en て. ｛手伝|てつだ｝う est du groupe 1 et finit par う : ce う devient って.', { 手伝いて: 'Le son « i » appartient à la forme polie. Ici, う devient って.', 手伝て: 'Il manque le petit っ.', 手伝うて: 'う disparaît : il devient って.' }),
          demander('Mettez-vous debout ici, s’il vous plaît.', 'ここに[立って]ください。', 'たって', '｛立|た｝つ', 'Devant ください, le verbe se met à la forme en て. ｛立|た｝つ est du groupe 1 et finit par つ : ce つ devient って.', { 立ちて: 'ち appartient à la forme polie. Ici, つ devient って.', 立て: 'Sans petit っ, ｛立|た｝て est un ordre sec : « debout ! ».', 立つて: 'つ devient un petit っ devant て.' })),
        teSituation[0],
      ],
    },
    {
      titre: 'Deux verbes en る, deux chemins',
      texte: 'Devant un verbe en る, pense à sa forme polie avant de choisir. Si る ~disparaît~ devant ます, c’est le ~groupe 2~ : ajoute ~て~. Si る devient *り*, c’est le *groupe 1* : mets *って*. Attention à ｛借|か｝りる et ｛降|お｝りる : leur り fait partie du verbe, et る ~disparaît~ bien. Ils sont du groupe 2.',
      exemples: [
        ex('Groupe 2', '服を着てください。', 'Mettez vos vêtements, s’il vous plaît.', '｛着|き｝る, « mettre un vêtement », donne ｛着|き｝ます : る disparaît, puis ~て~.'),
        ex('Groupe 1', 'パンを切ってください。', 'Coupez le pain, s’il vous plaît.', '｛切|き｝る, « couper », donne ｛切|き｝ります : る devient *って*. Les deux verbes se lisent きる, mais ne suivent pas le même chemin.'),
        ex('Groupe 1 aussi', '部屋に入ってください。', 'Entrez dans la pièce, s’il vous plaît.', '｛入|はい｝る donne ｛入|はい｝ります : る devient *って*.'),
      ],
      exercices: [exercice('Choisir son chemin', TE,
        demander('Rentrez tôt, s’il vous plaît.', '早く[帰って]ください。', 'かえって', '｛帰|かえ｝る', '｛帰|かえ｝る donne ｛帰|かえ｝ります : on entend « ri », il est donc du groupe 1. Son る devient って devant ください.', { 帰て: 'Tu as suivi le groupe 2. Or on dit ｛帰|かえ｝ります : る devient って.', 帰りて: 'り appartient à la forme polie. Ici, る devient って.' }),
        demander('Courez jusqu’à la gare, s’il vous plaît.', '駅まで[走って]ください。', 'はしって', '｛走|はし｝る', '｛走|はし｝る donne ｛走|はし｝ります : on entend « ri », il est donc du groupe 1. Son る devient って devant ください.', { 走て: 'Tu as suivi le groupe 2. Or on dit ｛走|はし｝ります : る devient って.', 走りて: 'り appartient à la forme polie. Ici, る devient って.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('La bonne demande', TE, reprise(teTest[0]),
          comparer('Demande à ton frère d’envoyer les bagages, avec ｛送|おく｝る (｛送|おく｝ります).', ['｛荷物|にもつ｝を｛送|おく｝てください。', '｛荷物|にもつ｝を｛送|おく｝ってください。', '｛荷物|にもつ｝を｛送|おく｝りてください。'], 1, '« Envoie les bagages, s’il te plaît. » ｛送|おく｝る donne ｛送|おく｝ります : on entend « ri », il est donc du groupe 1, et る devient って.', { 0: 'Cette phrase ne se dit pas. On enlève simplement る au groupe 2. ｛送|おく｝る donne ｛送|おく｝ります : il est du groupe 1, et る devient って.', 2: 'Cette phrase ne se dit pas. り sert devant ます, dans ｛送|おく｝ります. Devant ください, る devient って.' })),
        exercice('Écrire la demande', TE,
          demander('Lavez-vous les mains, s’il vous plaît.', '手を[洗って]ください。', 'あらって', '｛洗|あら｝う', 'Devant ください, le verbe se met à la forme en て. ｛洗|あら｝う est du groupe 1 et finit par う : ce う devient って.', { 洗いて: 'い appartient à la forme polie. Ici, う devient って.', 洗て: 'Il manque le petit っ.' }),
          demander('Chantez une chanson japonaise, s’il vous plaît.', '日本の歌を[歌って]ください。', 'うたって', '｛歌|うた｝う', 'Devant ください, le verbe se met à la forme en て. ｛歌|うた｝う est du groupe 1 et finit par う : ce う devient って.', { 歌いて: 'い appartient à la forme polie. Ici, う devient って.', 歌て: 'Il manque le petit っ.' })),
        exercice('Construire la demande', TE,
          construire('Préparez un plat japonais, s’il vous plaît.', 'ください 料理を 作って 日本の', '日本の料理を作ってください。', '｛日本|にほん｝の précise ｛料理|りょうり｝, « un plat japonais », qui prend を. ｛作|つく｝る donne ｛作|つく｝ります : il est du groupe 1, donc ｛作|つく｝って devant ください.'),
          construire('Prenez le bus devant la gare, s’il vous plaît.', 'バスに ください 駅の前で 乗って', '駅の前でバスに乗ってください。', '｛乗|の｝る donne ｛乗|の｝ります : groupe 1, donc ｛乗|の｝って. Le véhicule où l’on monte prend に.', ['バスに駅の前で乗ってください。'])),
      ],
    },

    // Séance 5 : む, ぶ, ぬ.
    {
      titre: 'Les verbes en む, ぶ et ぬ',
      texte: 'Ces trois fins donnent aussi un seul résultat : む, ぶ et ぬ deviennent *んで*. Après ん, て se change en *で*. C’est la même forme, et on l’appelle toujours « forme en て ».',
      schema: ['｛休|やす｝む', '｛休|やす｝*んで*', '｛休|やす｝*んで*ください'],
      exemples: [
        ex('En む', 'ここで休んでください。', 'Reposez-vous ici, s’il vous plaît.', '｛休|やす｝む : む devient *んで*.'),
        ex('En ぶ', '友だちを呼んでください。', 'Appelez votre ami, s’il vous plaît.', '｛呼|よ｝ぶ : ぶ devient *んで*.'),
        ex('En ぬ', '死ぬ、死んで。', 'mourir : le dictionnaire, puis la forme en て', '｛死|し｝ぬ est le seul verbe courant en ぬ. ぬ devient *んで*.'),
      ],
      exercices: [exercice('Après ん', TE,
        demander('Prenez ce médicament, s’il vous plaît.', 'この薬を[飲んで]ください。', 'のんで', '｛飲|の｝む', 'Le む final de ｛飲|の｝む devient んで. En japonais, on « boit » un médicament.', { 飲んて: 'Après ん, て devient で.', 飲みて: 'み appartient à la forme polie. Ici, む devient んで.', 飲って: 'って vient des verbes en う, つ et る. む devient んで.' }),
        demander('Jouez au parc, s’il vous plaît.', '公園で[遊んで]ください。', 'あそんで', '｛遊|あそ｝ぶ', 'Devant ください, le verbe se met à la forme en て. ｛遊|あそ｝ぶ est du groupe 1 et finit par ぶ : ce ぶ devient んで.', { 遊んて: 'Après ん, て devient で.', 遊びて: 'び appartient à la forme polie. Ici, ぶ devient んで.', 遊って: 'って vient des verbes en う, つ et る. ぶ devient んで.' }))],
    },
    {
      titre: 'って ou んで ?',
      texte: 'Le dernier kana du dictionnaire décide. Avec う, つ et る du groupe 1, mets *って*. Avec む, ぶ et ぬ, mets ~んで~. Deux verbes peuvent alors se prononcer pareil : le kanji et la phrase disent lequel est employé.',
      exemples: [
        ex('Attendre', '友だちを待ってください。', 'Attendez votre ami, s’il vous plaît.', '｛待|ま｝つ finit par つ : *って*.'),
        ex('Appeler', '名前を呼んでください。', 'Appelez-le par son nom, s’il vous plaît.', '｛呼|よ｝ぶ finit par ぶ : ~んで~.'),
        ex('Lire', '名前を読んでください。', 'Lisez le nom, s’il vous plaît.', '｛読|よ｝む finit par む : ~んで~. ｛読|よ｝んで et ｛呼|よ｝んで se prononcent pareil.'),
      ],
      exercices: [exercice('Regarder la fin', TE,
        comparer('Demande à un ami de choisir un livre, avec ｛選|えら｝ぶ.', ['｛本|ほん｝を｛選|えら｝んでください。', '｛本|ほん｝を｛選|えら｝ってください。', '｛本|ほん｝を｛選|えら｝びてください。'], 0, '« Choisis un livre, s’il te plaît. » ｛選|えら｝ぶ est du groupe 1 et finit par ぶ : ce ぶ devient んで devant ください.', { 1: 'Cette phrase ne se dit pas. って vient des verbes en う, つ et る. ｛選|えら｝ぶ finit par ぶ : ce ぶ devient んで.', 2: 'Cette phrase ne se dit pas. び sert devant ます, dans ｛選|えら｝びます. Devant ください, ぶ devient んで.' }),
        comparer('Demande à un ami d’acheter un billet, avec ｛買|か｝う.', ['｛切符|きっぷ｝を｛買|か｝んでください。', '｛切符|きっぷ｝を｛買|か｝いてください。', '｛切符|きっぷ｝を｛買|か｝ってください。'], 2, '« Achète un billet, s’il te plaît. » ｛買|か｝う est du groupe 1 et finit par う : ce う devient って devant ください.', { 0: 'Cette phrase ne se dit pas. んで vient des verbes en む, ぶ et ぬ. ｛買|か｝う finit par う : ce う devient って.', 1: 'Cette phrase ne se dit pas. い sert devant ます, dans ｛買|か｝います. Devant ください, う devient って.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('La bonne demande', TE,
          comparer('Il fait chaud. Demande à ton amie de boire de l’eau, avec ｛飲|の｝む.', ['｛水|みず｝を｛飲|の｝ってください。', '｛水|みず｝を｛飲|の｝んでください。', '｛水|みず｝を｛飲|の｝むください。'], 1, '« Bois de l’eau, s’il te plaît. » ｛飲|の｝む est du groupe 1 et finit par む : ce む devient んで devant ください.', { 0: 'Cette phrase ne se dit pas. って vient des verbes en う, つ et る. ｛飲|の｝む finit par む : ce む devient んで.', 2: 'Cette phrase ne se dit pas. ください ne suit pas la forme du dictionnaire. Il lui faut la forme en て : ｛飲|の｝んで.' }),
          comparer('Il fait beau. Demande aux enfants de jouer dehors, avec ｛遊|あそ｝ぶ.', ['｛外|そと｝で｛遊|あそ｝んてください。', '｛外|そと｝で｛遊|あそ｝ってください。', '｛外|そと｝で｛遊|あそ｝んでください。'], 2, '« Jouez dehors, s’il vous plaît. » ｛遊|あそ｝ぶ est du groupe 1 et finit par ぶ : ce ぶ devient んで devant ください.', { 0: 'Cette phrase ne se dit pas. Après ん, le son s’adoucit : て devient で. On dit ｛遊|あそ｝んで.', 1: 'Cette phrase ne se dit pas. って vient des verbes en う, つ et る. ｛遊|あそ｝ぶ finit par ぶ : ce ぶ devient んで.' })),
        exercice('Écrire la demande', TE,
          demander('Faites la queue ici, s’il vous plaît.', 'ここに[並んで]ください。', 'ならんで', '｛並|なら｝ぶ', 'Devant ください, le verbe se met à la forme en て. ｛並|なら｝ぶ est du groupe 1 et finit par ぶ : ce ぶ devient んで.', { 並んて: 'Après ん, て devient で.', 並びて: 'び appartient à la forme polie. Ici, ぶ devient んで.', 並って: 'って vient des verbes en う, つ et る. ぶ devient んで.' }),
          demander('Transportez ce bagage, s’il vous plaît.', 'この荷物を[運んで]ください。', 'はこんで', '｛運|はこ｝ぶ', 'Devant ください, le verbe se met à la forme en て. ｛運|はこ｝ぶ est du groupe 1 et finit par ぶ : ce ぶ devient んで.', { 運んて: 'Après ん, て devient で.', 運びて: 'び appartient à la forme polie. Ici, ぶ devient んで.', 運って: 'って vient des verbes en う, つ et る. ぶ devient んで.' })),
        exercice('Construire la demande', TE,
          construire('Invitez un ami à la maison, s’il vous plaît.', '呼んで 家に ください 友だちを', '家に友だちを呼んでください。', '｛呼|よ｝ぶ devient ｛呼|よ｝んで. Il veut dire « appeler », et aussi « inviter ».', ['友だちを家に呼んでください。']),
          construire('Aujourd’hui, reposez-vous à la maison, s’il vous plaît.', '休んで 今日は ください 家で', '今日は家で休んでください。', 'Le moment vient d’abord, ｛今日|きょう｝は, puis le lieu où l’on se repose, ｛家|いえ｝で. ｛休|やす｝む finit par む, qui devient んで : ｛休|やす｝んでください.', ['家で今日は休んでください。'])),
      ],
    },

    // Séance 6 : く, ぐ, す, et 行く.
    {
      titre: 'Les verbes en く, ぐ et す',
      texte: 'Les dernières fins se ressemblent moins. く devient *いて*. ぐ devient *いで* : les deux petits traits de ぐ passent sur で. す devient *して*.',
      schema: ['｛書|か｝く', '｛書|か｝*いて*', '｛書|か｝*いて*ください'],
      exemples: [
        ex('En く', '名前を書いてください。', 'Écrivez votre nom, s’il vous plaît.', '｛書|か｝く : く devient *いて*.'),
        ex('En ぐ', '急いでください。', 'Dépêchez-vous, s’il vous plaît.', '｛急|いそ｝ぐ : ぐ devient *いで*, avec les deux petits traits.'),
        ex('En す', 'この本を返してください。', 'Rendez ce livre, s’il vous plaît.', '｛返|かえ｝す : す devient *して*.'),
      ],
      exercices: [
        exercice('La fin す', TE,
          { ...avec(teForme[0].question, { 話す: dico, はなす: dico, 話って: 'って vient des verbes en う, つ et る. す devient して.', はなって: 'って vient des verbes en う, つ et る. す devient して.', 話いて: 'いて vient des verbes en く. す devient して.', はないて: 'いて vient des verbes en く. す devient して.' }) },
          demander('Prêtez-moi votre dictionnaire, s’il vous plaît.', '辞書を[貸して]ください。', 'かして', '｛貸|か｝す', 'Devant ください, le verbe se met à la forme en て. ｛貸|か｝す est du groupe 1 et finit par す : ce す devient して.', { 貸って: 'って vient des verbes en う, つ et る. す devient して.', 貸すて: 'す change de son : il devient し devant て.' })),
        exercice('La fin く', TE,
          { ...avec(reprise(teForme[0]), { 聞く: dico, きく: dico, 聞きて: 'き appartient à la forme polie. Ici, く devient いて.', ききて: 'き appartient à la forme polie. Ici, く devient いて.', 聞いで: 'いで vient des verbes en ぐ. く n’a pas de petits traits, て non plus.', きいで: 'いで vient des verbes en ぐ. く n’a pas de petits traits, て non plus.' }) },
          demander('Posez le bagage ici, s’il vous plaît.', 'ここに荷物を[置いて]ください。', 'おいて', '｛置|お｝く', 'Devant ください, le verbe se met à la forme en て. ｛置|お｝く est du groupe 1 et finit par く : ce く devient いて.', { 置きて: 'き appartient à la forme polie. Ici, く devient いて.', 置いで: 'いで vient des verbes en ぐ. く n’a pas de petits traits, て non plus.', 置って: 'って vient des verbes en う, つ et る. く devient いて.' })),
      ],
    },
    {
      titre: 'Un seul verbe fait exception',
      texte: '｛行|い｝く finit par く, mais ne prend pas いて : il devient *｛行|い｝って*. Retiens-le à part. Les autres verbes courants en く suivent bien la règle, avec ~いて~.',
      schema: ['｛行|い｝く', '｛行|い｝*って*'],
      exemples: [
        ex('L’exception', '学校へ行ってください。', 'Allez à l’école, s’il vous plaît.', '｛行|い｝く devient *｛行|い｝って*.'),
        ex('La règle', '手紙を書いてください。', 'Écrivez une lettre, s’il vous plaît.', '｛書|か｝く suit la règle : く devient ~いて~.'),
      ],
      exercices: [exercice('Revenir à la règle', TE,
        demander('Travaillez ici, s’il vous plaît.', 'ここで[働いて]ください。', 'はたらいて', '｛働|はたら｝く', '｛働|はたら｝く est du groupe 1 et finit par く : ce く devient いて, comme le veut la règle. Seul ｛行|い｝く fait exception, avec ｛行|い｝って.', { 働って: 'って est réservé à ｛行|い｝く parmi les verbes en く. Ici, く devient いて.', 働きて: 'き appartient à la forme polie. Ici, く devient いて.' }),
        demander('Nagez ici, s’il vous plaît.', 'ここで[泳いで]ください。', 'およいで', '｛泳|およ｝ぐ', '｛泳|およ｝ぐ est du groupe 1 et finit par ぐ : ce ぐ devient いで. Les deux petits traits de ぐ passent sur で.', { 泳いて: 'ぐ a deux petits traits : で aussi.', 泳ぎて: 'ぎ appartient à la forme polie. Ici, ぐ devient いで.', 泳って: 'って ne convient pas à ぐ, qui devient いで.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('La nuance', TE, teTest[0].question,
          { ...comparer('Ton ami a de la fièvre. Dis-lui d’aller à l’hôpital, avec ｛行|い｝く.', ['｛病院|びょういん｝へ｛行|い｝きてください。', '｛病院|びょういん｝へ｛行|い｝ってください。', '｛病院|びょういん｝へ｛行|い｝いてください。'], 1, '« Va à l’hôpital, s’il te plaît. » ｛行|い｝く est la seule exception des verbes en く : il devient ｛行|い｝って, et non いて.', { 0: 'Cette phrase ne se dit pas. き sert devant ます, dans ｛行|い｝きます. Devant ください, ｛行|い｝く devient ｛行|い｝って.', 2: 'Cette phrase ne se dit pas. Les autres verbes en く donnent いて, comme ｛書|か｝いて. Mais ｛行|い｝く fait exception : ｛行|い｝って.' }), ordre: [0, 2, 1] } as QuestionJournee),
        exercice('Écrire la demande', TE,
          demander('Éteignez la lumière, s’il vous plaît.', '電気を[消して]ください。', 'けして', '｛消|け｝す', 'Devant ください, le verbe se met à la forme en て. ｛消|け｝す est du groupe 1 et finit par す : ce す devient して.', { 消って: 'って vient des verbes en う, つ et る. す devient して.', 消いて: 'いて vient des verbes en く. す devient して.' }),
          demander('Appuyez sur ce bouton, s’il vous plaît.', 'このボタンを[押して]ください。', 'おして', '｛押|お｝す', 'Devant ください, le verbe se met à la forme en て. ｛押|お｝す est du groupe 1 et finit par す : ce す devient して.', { 押って: 'って vient des verbes en う, つ et る. す devient して.', 押いて: 'いて vient des verbes en く. す devient して.' })),
        exercice('Construire la demande', TE, expliquer(reprise(teTest[1]), 'Le lieu de l’action vient d’abord, ここで, puis l’objet, くつを. ｛脱|ぬ｝ぐ finit par ぐ, qui devient いで : ｛脱|ぬ｝いでください.'),
          construire('Rendez ce livre demain, s’il vous plaît.', 'この本を 返して 明日 ください', '明日この本を返してください。', 'Le moment vient d’abord, ｛明日|あした｝, puis l’objet, この｛本|ほん｝を. ｛返|かえ｝す finit par す, qui devient して : ｛返|かえ｝してください.', ['この本を明日返してください。'])),
      ],
    },

    // Séance 7 : tout mélanger.
    {
      titre: 'Choisir la bonne forme en て',
      texte: 'Toutes les fins sont maintenant mélangées. Pose-toi toujours ces questions dans le même ordre. Est-ce する, ｛来|く｝る ou ｛行|い｝く ? Sinon, est-ce un verbe du groupe 2 ? Sinon, quel est son dernier kana ?',
      schema: ['*1.* する, ｛来|く｝る, ｛行|い｝く : à part', '*2.* Groupe 2 : る part, て arrive', '*3.* Groupe 1 : regarde le dernier kana'],
      exemples: [
        ex('Groupe 2', '見ます、見て。', 'regarder : la forme polie, puis la forme en て', '｛見|み｝る est du groupe 2 : il reste ｛見|み｝, puis *て*.'),
        ex('って', '買います、買って。', 'acheter : la forme polie, puis la forme en て', '｛買|か｝う : う, つ et る du groupe 1 deviennent *って*.'),
        ex('んで', '遊びます、遊んで。', 'jouer : la forme polie, puis la forme en て', '｛遊|あそ｝ぶ : む, ぶ et ぬ deviennent *んで*.'),
        ex('いで', '急ぎます、急いで。', 'se dépêcher : la forme polie, puis la forme en て', '｛急|いそ｝ぐ : ぐ devient *いで*, et く devient *いて*.'),
        ex('して', '話します、話して。', 'parler : la forme polie, puis la forme en て', '｛話|はな｝す : す devient *して*.'),
      ],
      exercices: [exercice('Le bon chemin', TE,
        demander('Descendez à la prochaine gare, s’il vous plaît.', '次の駅で[降りて]ください。', 'おりて', '｛降|お｝りる', '｛降|お｝りる fait partie des verbes du groupe 2 à retenir : る disparaît, puis て.', { 降って: 'って conviendrait à un verbe en る du groupe 1. ｛降|お｝りる est du groupe 2.', 降りって: 'Pas de petit っ au groupe 2.' }),
        demander('Gravissez cette montagne, s’il vous plaît.', 'この山に[登って]ください。', 'のぼって', '｛登|のぼ｝る', '｛登|のぼ｝る donne ｛登|のぼ｝ります : on entend « ri », il est donc du groupe 1. Son る devient って devant ください.', { 登て: 'Ce chemin est celui du groupe 2. Or on dit ｛登|のぼ｝ります.', 登りて: 'り appartient à la forme polie. Ici, る devient って.' }))],
    },
    {
      titre: 'Demander ou dire ce que l’on fait',
      texte: 'La forme en て suivie de ください *demande* à l’autre d’agir. ます ~dit~ que quelqu’un agit ou va agir. Avant de choisir la fin du verbe, demande-toi qui va faire l’action.',
      exemples: [
        ex('Demander', 'この写真を見てください。', 'Regardez cette photo, s’il vous plaît.', 'Tu demandes à l’autre de regarder : *｛見|み｝てください*.'),
        ex('Dire', '私は毎日テレビを見ます。', 'Je regarde la télévision tous les jours.', 'Tu parles de ce que tu fais : ~｛見|み｝ます~.'),
      ],
      exercices: [exercice('Qui va agir ?', TE,
        comparer('Ton amie part acheter du pain. Dis-lui que toi, tu attends ici.', ['ここで｛待|ま｝ちます。', 'ここで｛待|ま｝ってください。', 'ここで｛待|ま｝って。'], 0, '« J’attends ici. » C’est toi qui attends : ｛待|ま｝ちます dit ce que tu vas faire, sans rien demander à l’autre.', { 1: '« Attends ici, s’il te plaît. » てください demande à l’autre d’agir. Or c’est toi qui attends : ｛待|ま｝ちます.', 2: '« Attends ici. » Seule, la forme en て demande aussi à l’autre d’agir, entre proches. Or c’est toi qui attends.' }),
        comparer('Ton voisin est chargé. Demande-lui poliment de poser son sac ici.', ['ここにかばんを｛置|お｝きます。', 'ここにかばんを｛置|お｝いてください。', 'ここにかばんを｛置|お｝く。'], 1, '« Posez votre sac ici, s’il vous plaît. » てください demande poliment à l’autre d’agir. ｛置|お｝く devient ｛置|お｝いて.', { 0: '« Je pose le sac ici. » ｛置|お｝きます dit ce que tu vas faire toi-même. Or tu demandes à ton voisin de le faire.', 2: '« Je pose le sac ici. » ｛置|お｝く dit, sans politesse, ce que tu vas faire. Pour demander, il faut ｛置|お｝いてください.' }))],
    },
    {
      titre: 'À toi de jouer',
      exercices: [
        exercice('La bonne demande', TE,
          comparer('Il fait chaud ici. Propose à un invité d’enlever son manteau, avec ｛脱|ぬ｝ぐ.', ['コートを｛脱|ぬ｝いでください。', 'コートを｛脱|ぬ｝いてください。', 'コートを｛脱|ぬ｝んでください。'], 0, '« Enlevez votre manteau, je vous en prie. » ｛脱|ぬ｝ぐ est du groupe 1 et finit par ぐ : ce ぐ devient いで devant ください.', { 1: 'Cette phrase ne se dit pas. ぐ a deux petits traits, et ils passent sur で : on dit ｛脱|ぬ｝いで.', 2: 'Cette phrase ne se dit pas. んで vient des verbes en む, ぶ et ぬ. ｛脱|ぬ｝ぐ finit par ぐ : ce ぐ devient いで.' }),
          comparer('Ton ami n’a pas le livre. Dis-lui de l’emprunter à l’école, avec ｛借|か｝りる.', ['｛学校|がっこう｝で｛本|ほん｝を｛借|か｝ってください。', '｛学校|がっこう｝で｛本|ほん｝を｛借|か｝りってください。', '｛学校|がっこう｝で｛本|ほん｝を｛借|か｝りてください。'], 2, '« Emprunte le livre à l’école. » ｛借|か｝りる est du groupe 2, même si on entend « i » avant る : on enlève る et on ajoute て.', { 0: 'Cette phrase ne se dit pas. って conviendrait à un verbe en る du groupe 1. ｛借|か｝りる est du groupe 2 : ｛借|か｝りて.', 1: 'Cette phrase ne se dit pas. Au groupe 2, on ajoute て directement, sans petit っ : ｛借|か｝りて.' })),
        exercice('Écrire la demande', TE,
          demander('Utilisez ce stylo, s’il vous plaît.', 'このペンを[使って]ください。', 'つかって', '｛使|つか｝う', 'Devant ください, le verbe se met à la forme en て. ｛使|つか｝う est du groupe 1 et finit par う : ce う devient って.', { 使いて: 'い appartient à la forme polie. Ici, う devient って.', 使て: 'Il manque le petit っ.' }),
          demander('Arrêtez la voiture ici, s’il vous plaît.', 'ここに車を[止めて]ください。', 'とめて', '｛止|と｝める', '｛止|と｝める donne ｛止|と｝めます : る disparaît, il est donc du groupe 2. On enlève る et on ajoute て devant ください.', { 止めって: 'Pas de petit っ au groupe 2.', 止んで: 'Le め fait partie du verbe : il reste devant て.' }, ['停めて', '駐めて'])),
        exercice('Écrire une autre demande', TE,
          demander('Sortez votre cahier, s’il vous plaît.', 'ノートを[出して]ください。', 'だして', '｛出|だ｝す', 'Devant ください, le verbe se met à la forme en て. ｛出|だ｝す est du groupe 1 et finit par す : ce す devient して.', { 出って: 'って vient des verbes en う, つ et る. す devient して.', 出て: '｛出|で｝て vient d’un autre verbe, ｛出|で｝る, « sortir soi-même ». Ici, on sort un objet : ｛出|だ｝す.', でて: 'でて vient d’un autre verbe, ｛出|で｝る, « sortir soi-même ». Ici, on sort un objet : ｛出|だ｝す.' }),
          demander('Tournez à droite, s’il vous plaît.', '右に[曲がって]ください。', 'まがって', '｛曲|ま｝がる', '｛曲|ま｝がる donne ｛曲|ま｝がります : on entend « ri », il est donc du groupe 1. Son る devient って devant ください.', { 曲がて: 'Il manque le petit っ : ce verbe est du groupe 1.', 曲がりて: 'り appartient à la forme polie. Ici, る devient って.' })),
        exercice('Construire la demande', TE,
          construire('Parlez lentement au téléphone, s’il vous plaît.', '話して 電話で ください ゆっくり', '電話でゆっくり話してください。', 'で montre le moyen : ｛電話|でんわ｝で, « au téléphone ». ゆっくり, « lentement », se place devant le verbe. ｛話|はな｝す devient ｛話|はな｝して devant ください.', ['ゆっくり電話で話してください。']),
          construire('Mangez beaucoup de légumes tous les jours, s’il vous plaît.', '食べて 野菜を ください たくさん 毎日', '毎日野菜をたくさん食べてください。', 'Le moment vient d’abord, ｛毎日|まいにち｝, puis l’objet, ｛野菜|やさい｝を. たくさん, « beaucoup », se place devant ｛食|た｝べて. ｛食|た｝べる est du groupe 2.',
            ['毎日たくさん野菜を食べてください。', '野菜を毎日たくさん食べてください。', '野菜をたくさん毎日食べてください。', 'たくさん野菜を毎日食べてください。', 'たくさん毎日野菜を食べてください。'])),
      ],
    },
  ] satisfies (PageRegle | { titre: string; exercices: PageRegle['exercices'] })[]

  return { ...p, pages, lexique: { ...p.lexique, ...nouveaux } }
}
