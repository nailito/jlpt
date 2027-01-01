import { type Pilote, exercice, ecrire, trous, construire, choix, ecoute, selon as cible } from './format.ts'

const forme = (demande: string, phrase: string, options: string[] | string[][], consigne: string, pourquoi: string, erreurs: Record<string, string>) =>
  trous(demande, phrase, pourquoi, options, { consigne, ...cible(pourquoi, erreurs) })
const sens = (demande: string, options: string[], juste: number, phrase: string, traduction: string, pourquoi: string, erreurs: Record<string, string>) =>
  choix(demande, options, juste, pourquoi, phrase, traduction, cible(pourquoi, erreurs))
/** Une tuile en trop : la phrase faite avec elle se dit, mais contredit le français. */
const avecIntrus = (demande: string, mots: string, phrase: string, pourquoi: string, variantes: string[], erreurs: Record<string, string>) =>
  construire(demande, mots, phrase, pourquoi, variantes, cible(pourquoi, erreurs))
/** Les groupes placés avant le verbe peuvent changer de place. */
const ordres = (groupes: string[], fin: string): string[] => groupes.length
  ? groupes.flatMap((g, i) => ordres(groupes.filter((_, j) => j !== i), fin).map(suite => g + suite)) : [fin]

const roles = 'Complète avec は, に et を.'
const verbe = 'Choisis le verbe qui correspond au français.'
const permission = 'Choisis la forme qui demande ou donne une permission.'
const deuxVerbes = 'Choisis le verbe de chaque phrase.'

export default {
  id: 'g4-21',
  introduction: 'Deux amis comparent leurs enfances. Leurs parents étaient-ils aussi sévères les uns que les autres ?',
  objectif: 'Raconter ce que tes parents te disaient, ce qu’ils t’obligeaient à faire et ce qu’ils te laissaient faire.',
  etapes: [
    'Donner un ordre, faire agir, laisser faire, être forcé',
    'Deux amis parlent de leurs parents',
    'Quatre questions sur leur enfance',
    'Tout mélanger, puis raconter une enfance',
  ],
  pages: [
    {
      titre: 'Une consigne avec *なさい*',
      texte: 'Un parent ou un professeur donne une consigne avec *なさい*. On le lit aussi dans les examens. Pars de la forme en ます, enlève ます, puis ajoute *なさい*.',
      schema: ['起きます', '起き', '起きなさい'],
      exemples: [
        { onglet: 'Le matin', jp: '早く起きなさい。', fr: '*Lève-toi* vite.', explication: '｛起|お｝きます perd ます. Il reste ｛起|お｝き, puis on ajoute *なさい*.' },
        { onglet: 'Avant le repas', jp: '手を洗いなさい。', fr: '*Lave-toi* les mains.', explication: '｛洗|あら｝います devient ｛洗|あら｝い, puis ｛洗|あら｝い*なさい*.' },
        { onglet: 'Avec un professeur', jp: '先生、お座りください。', fr: 'Professeur, asseyez-vous, je vous en prie.', explication: 'なさい sonne comme un ordre donné de haut. On ne l’emploie donc pas avec un professeur. Pour l’inviter à s’asseoir, on dit お｛座|すわ｝りください.' },
      ],
      exercices: [
        exercice('La consigne', 'nasai',
          ecrire('Range ta chambre.', '部屋を[片付けなさい]。', 'Un parent donne une consigne. Transforme ｛片付|かたづ｝けます et écris le verbe entier avec なさい.',
            'かたづけなさい', 'なさい donne un ordre, comme un parent à son enfant. Il prend la place de ます : ｛片付|かたづ｝けます devient ｛片付|かたづ｝けなさい.', { 片付けて: 'Tu as choisi la forme en て. Repars de 片付けます.', 片付け: 'Il manque la fin de la consigne.' }, ['片づけなさい']),
          ecrire('Assieds-toi vite.', '早く[座りなさい]。', 'Un parent donne une consigne. Transforme ｛座|すわ｝ります et écris le verbe entier avec なさい.',
            'すわりなさい', 'なさい donne un ordre, comme un parent à son enfant. Il prend la place de ます : ｛座|すわ｝ります garde り et devient ｛座|すわ｝りなさい.')),
      ],
    },
    {
      titre: 'Un ordre direct',
      texte: 'L’impératif est plus brusque que なさい. On l’entend dans une dispute, une urgence ou un encouragement. Un う-verbe finit par le son *e* : ｛走|はし｝る → ｛走|はし｝*れ*. Un る-verbe remplace る par *ろ* : ｛食|た｝べる → ｛食|た｝べ*ろ*.',
      schema: ['走る', '走れ'],
      exemples: [
        { onglet: 'Encourager', jp: '最後まで走れ。', fr: '*Cours* jusqu’au bout !', explication: 'Malgré sa fin en る, ｛走|はし｝る est un う-verbe. る devient *れ*.' },
        { onglet: 'Alerter', jp: '早く逃げろ。', fr: '*Fuis*, vite !', explication: '｛逃|に｝げる est un る-verbe. On enlève る et on ajoute *ろ*.' },
        { onglet: 'する', jp: '早くしろ。', fr: '*Dépêche-toi* !', explication: 'する devient *しろ*. Mot à mot : « fais vite ».' },
        { onglet: '来る', jp: 'こっちへ来い。', fr: '*Viens* par ici !', explication: '｛来|く｝る devient *｛来|こ｝い*. La lecture change aussi.' },
      ],
      exercices: [
        exercice('L’impératif', 'nasai', forme('Mange vite !', '早く[食べろ]。', ['食べれ', '食べる', '食べろ'], 'Choisis l’impératif direct.',
          '食べろ est un ordre très direct. 食べる est du groupe 2 : pour ce groupe, le る final devient ろ.', {
            食べれ: 'La fin en れ convient à un う-verbe en る comme ｛走|はし｝る.',
            食べる: 'La forme du dictionnaire dit « manger », sans donner d’ordre.',
          })),
      ],
    },
    {
      titre: 'Interdire avec ~な~',
      texte: 'Pour interdire très directement, garde le verbe à la forme du dictionnaire et ajoute ~な~. On le lit sur des panneaux. Compare : ｛起|お｝き*ろ* veut dire « lève-toi », ｛起|お｝きる~な~ « ne te lève pas ».',
      schema: ['入る', '入るな'],
      exemples: [
        { onglet: 'Un parent', jp: 'うそをつくな。', fr: '~Ne mens pas.~', explication: 'うそをつく veut dire « mentir ». Avec ~な~, on l’interdit.' },
        { onglet: 'Un panneau', jp: 'たばこを吸うな。', fr: '~Défense de fumer.~', explication: '｛吸|す｝う reste entier devant ~な~. Attention, ｛吸|す｝*え* donnerait l’ordre de fumer.' },
      ],
      exercices: [
        exercice('L’interdiction', 'nasai', sens('Que dit ce panneau ?', ['D’entrer ici', 'De ne pas entrer ici', 'D’attendre ici'], 1, 'ここに入るな。', 'N’entre pas ici.',
          '｛入|はい｝る est à la forme du dictionnaire, suivi de な. C’est une interdiction.', {
            0: 'L’ordre d’entrer serait ｛入|はい｝れ.', 2: '｛入|はい｝る veut dire « entrer », pas « attendre ».',
          })),
      ],
    },
    {
      titre: 'Ordres et interdictions',
      exercices: [
        exercice('Une consigne à la maison', 'nasai',
          ecrire('Fais tes devoirs.', '宿題を[しなさい]。', 'Un parent donne une consigne. Écris する en entier avec なさい.',
            'しなさい', 'なさい donne un ordre, comme un parent à son enfant. Il prend la place de ます : します devient しなさい.', { しろ: 'しろ serait un ordre plus brusque.', して: 'して seul est une demande familière.' }),
          ecrire('Lis ce livre.', 'この本を[読みなさい]。', 'Écris ｛読|よ｝む en entier avec なさい.',
            'よみなさい', 'なさい donne un ordre, comme un parent à son enfant. Il prend la place de ます : 読みます devient 読みなさい.', { 読め: '読め est l’impératif direct.' })),
        exercice('Le bon message', 'nasai',
          forme('Défense de fumer.', 'たばこを[吸うな]。', ['吸え', '吸うな', '吸いなさい'], verbe, 'な après la forme du dictionnaire interdit : ｛吸|す｝うな, « ne fume pas ». C’est très direct, comme sur un panneau.', {
            吸え: '｛吸|す｝え donne l’ordre de fumer.', 吸いなさい: '｛吸|す｝いなさい demande aussi de fumer.',
          }),
          forme('Ne cours pas ici.', 'ここで[走るな]。', ['走りなさい', '走れ', '走るな'], verbe, 'な après la forme du dictionnaire interdit : ｛走|はし｝るな, « ne cours pas ». ｛走|はし｝る reste entier devant な.', {
            走れ: '｛走|はし｝れ veut dire « cours ! ».', 走りなさい: '｛走|はし｝りなさい demande de courir.',
          })),
        exercice('À qui parles-tu ?', 'nasai',
          forme('Professeur, asseyez-vous, je vous en prie.', '先生、[お座りください]。', ['座りなさい', 'お座りください', '座れ'], 'Choisis la formule qui convient à un professeur.',
            'Tu parles à ton professeur : il faut une formule polie. お｛座|すわ｝りください l’invite à s’asseoir. ｛座|すわ｝りなさい serait un ordre.', {
              座りなさい: 'なさい sonne comme un ordre donné de haut.', 座れ: 'L’impératif direct serait très brusque.',
            }),
          forme('Assieds-toi vite.', '早く[座りなさい]。', ['お座りください', '座るな', '座りなさい'], 'Un père parle à son fils. Choisis la consigne.',
            'La consigne est donnée à un enfant ou à un proche : ｛座|すわ｝りなさい. お｛座|すわ｝りください serait une invitation polie.', {
              お座りください: 'Cette formule polie s’adresse plutôt à un professeur ou à un invité.', 座るな: '｛座|すわ｝るな interdit de s’asseoir.',
            })),
      ],
    },
    {
      titre: 'Faire agir quelqu’un',
      texte: 'Avec *させる*, une personne en fait agir une autre. La personne qui décide prend は. Celle qui agit prend *に* quand le verbe a déjà un objet avec を.',
      schema: ['食べる', '食べ', '食べさせる'],
      exemples: [
        { onglet: 'Le repas', jp: '母は子どもに野菜を食べさせます。', fr: 'La mère *fait manger* des légumes à son enfant.', explication: '｛母|はは｝は : elle décide. ｛子|こ｝ども*に* : il mange. ｛野菜|やさい｝を : ce qu’il mange.' },
        { onglet: 'Le ménage', jp: '父は息子に部屋を掃除させます。', fr: 'Le père *fait nettoyer* la chambre à son fils.', explication: 'する devient *させる*. C’est le fils qui nettoie.' },
        { onglet: 'Sans objet', jp: '母は子どもを買い物に行かせます。', fr: 'La mère *envoie* son enfant faire les courses.', explication: '｛行|い｝く n’a pas d’objet. La personne qui agit peut alors prendre を : ｛子|こ｝どもを.' },
      ],
      exercices: [
        exercice('Qui agit ?', 'causatif', sens('Qui boit le lait ?', ['La mère', 'Le fils', 'Les deux'], 1, '母は息子に牛乳を飲ませます。', 'La mère fait boire du lait à son fils.',
          '｛息子|むすこ｝に indique la personne qui agit. Le fils boit, sa mère le lui demande.', {
            0: '｛母|はは｝は indique la personne qui décide.', 2: 'La mère fait boire, elle ne boit pas elle-même.',
          })),
        exercice('Les trois rôles', 'causatif', forme('Le professeur fait travailler les kanji à l’élève.', '先生[は]学生[に]漢字[を]練習させます。', ['に', 'を', 'は'], roles,
          'Le professeur décide : は. L’élève s’exerce : に. Les kanji sont ce qu’il travaille : を.', {
            '0:に': 'Avec ｛先生|せんせい｝に, ce serait le professeur qui s’exerce.',
            '1:は': 'Avec ｛学生|がくせい｝は, ce serait l’élève qui décide.',
            '1:を': 'Le verbe a déjà un objet, ｛漢字|かんじ｝. L’élève prend donc に.',
          })),
      ],
    },
    {
      titre: 'Former le verbe « faire faire »',
      texte: 'Pour un う-verbe, repense à la forme en ない. ｛書|か｝く donne ｛書|か｝かない. Garde ｛書|か｝か et ajoute *せる*. Pour un る-verbe, remplace る par *させる*.',
      schema: ['書く', '書かない', '書か', '書かせる'],
      exemples: [
        { onglet: 'う-verbe', jp: '先生は学生に漢字を書かせます。', fr: 'Le professeur *fait écrire* des kanji à l’élève.', explication: 'く devient か, puis on ajoute *せる*.' },
        { onglet: 'Verbe en う', jp: '先生は子どもに歌を歌わせます。', fr: 'Le professeur *fait chanter* une chanson à l’enfant.', explication: '｛歌|うた｝う donne ｛歌|うた｝わない. On dit donc ｛歌|うた｝*わせる*.' },
        { onglet: 'る-verbe', jp: '父は娘に窓を開けさせます。', fr: 'Le père *fait ouvrir* la fenêtre à sa fille.', explication: '｛開|あ｝ける perd る, puis prend *させる*.' },
        { onglet: '来る', jp: '部長は田中さんを会社に来させました。', fr: 'Le chef *a fait venir* Tanaka au bureau.', explication: 'Deux verbes à retenir : する devient *させる*, et ｛来|く｝る devient *｛来|こ｝させる*.' },
      ],
      exercices: [
        exercice('Un う-verbe', 'causatif', forme('Le professeur fait lire un livre à l’élève.', '先生は学生に本を[読ませます]。', ['読めます', '読ませます', '読まれます'], verbe,
          'Le professeur fait faire l’action à un autre. 読む devient 読まない à la négation : on garde 読ま et on ajoute せる.', {
            読めます: '｛読|よ｝めます veut dire « pouvoir lire ».', 読まれます: '｛読|よ｝まれます est le passif : « être lu ».',
          })),
        exercice('Un verbe en う', 'causatif', forme('Le père fait apprendre le piano à sa fille.', '父は娘にピアノを[習わせます]。', ['習あせます', '習われます', '習わせます'], verbe,
          'Le père fait faire l’action à sa fille. ｛習|なら｝う devient ｛習|なら｝わない à la négation : on garde ｛習|なら｝わ et on ajoute せる.', {
            習あせます: 'La fin う devient わ, jamais あ.', 習われます: 'Avec れます, on forme le passif. Pour « faire faire », il faut せます.',
          })),
      ],
    },
    {
      titre: 'Faire ou laisser ?',
      texte: 'La même forme peut dire « faire faire » ou « laisser faire ». Le contexte décide. Avec le causatif suivi de *てくれる*, tu présentes la permission comme une faveur. Pour la demander, mets le causatif à la forme en *て* puis ajoute *ください*. Ainsi, ｛帰|かえ｝らせてください signifie « laissez-moi rentrer » et ｛帰|かえ｝ってください signifie « rentrez, s’il vous plaît ».',
      exemples: [
        { onglet: 'Obliger', jp: '母は毎日子どもに部屋を掃除させます。', fr: 'La mère *fait nettoyer* la chambre à son enfant tous les jours.', explication: 'Le ménage tous les jours : on comprend que l’enfant y est obligé.' },
        { onglet: 'Laisser', jp: '母は好きな本を読ませてくれました。', fr: 'Ma mère *me laissait lire* les livres que j’aimais.', explication: '*くれました* montre que c’était une faveur pour moi. On comprend une permission.' },
        { onglet: 'Demander', jp: '私に行かせてください。', fr: '*Laissez-moi* y aller.', explication: 'C’est moi qui irai. Pour demander cette permission, on peut dire ｛私|わたし｝*に* ou ｛私|わたし｝*を* devant ｛行|い｝かせてください.' },
        { onglet: 'Remercier', jp: '先生に説明していただきました。', fr: 'Mon professeur a eu la gentillesse de m’expliquer.', explication: 'Pour remercier un professeur, évite させました : on croirait que tu l’as fait travailler. していただきました dit que tu as reçu son aide.' },
      ],
      exercices: [
        exercice('Demander la permission', 'causatif', forme('Laissez-moi rentrer tôt aujourd’hui.', '今日は早く[帰らせて]ください。', ['帰って', '帰られて', '帰らせて'], permission,
          '｛帰|かえ｝らせる veut dire « laisser rentrer ». Le causatif ｛帰|かえ｝らせる donne ｛帰|かえ｝らせて devant ください pour demander cette permission.', {
            帰って: '｛帰|かえ｝ってください demande à l’autre de rentrer.', 帰られて: '｛帰|かえ｝られて ne demande aucune permission.',
          })),
      ],
    },
    {
      titre: 'Faire et laisser faire',
      exercices: [
        exercice('Qui agit ?', 'causatif',
          sens('Qui a nettoyé la chambre ?', ['Ma mère', 'Moi', 'Mon grand frère'], 2, '母は兄に部屋を掃除させました。', 'Ma mère a fait nettoyer la chambre à mon grand frère.',
            'させました veut dire « a fait faire ». は montre qui décide : la mère. に montre qui fait le ménage : ｛兄|あに｝に, le grand frère.', { 0: 'Ma mère a décidé, elle n’a pas nettoyé.', 1: 'La phrase parle de ｛兄|あに｝, mon grand frère.' }),
          sens('Qui a écrit le nom ?', ['L’élève', 'Le professeur', 'Les deux'], 0, '先生は学生に名前を書かせました。', 'Le professeur a fait écrire son nom à l’élève.',
            '書かせました veut dire « a fait écrire ». は montre qui décide : le professeur. に montre qui écrit : 学生に, l’élève.', { 1: '｛先生|せんせい｝は indique la personne qui a décidé.', 2: 'Le professeur a fait écrire, il n’a pas écrit.' })),
        exercice('Donner la parole', 'causatif',
          ecrire('Le professeur a laissé tout le monde donner son avis.', '先生はみんなに意見を[言わせて]くれました。', 'Transforme ｛言|い｝う pour exprimer « laisser dire » devant くれました.',
            'いわせて', '言わせる veut dire « laisser dire ». くれました montre que le professeur leur a fait plaisir. Devant lui, il faut la forme en て : 言わせて.', { 言って: 'Avec 言ってくれました, c’est le professeur qui a donné son avis.', 言われて: '言われて est au passif.' }),
          ecrire('Mon père m’a laissé utiliser la voiture.', '父は私に車を[使わせて]くれました。', 'Transforme ｛使|つか｝う pour exprimer « laisser utiliser » devant くれました.',
            'つかわせて', '｛使|つか｝わせる veut dire « laisser utiliser ». くれました montre que ton père t’a fait plaisir. Devant lui, il faut la forme en て : ｛使|つか｝わせて.', { 使って: 'Avec 使ってくれました, c’est ton père qui a utilisé la voiture.' })),
        exercice('Obligation ou permission', 'causatif',
          sens('Qu’a fait mon père ?', ['Il m’a forcé à y aller.', 'Il m’a laissé y aller.', 'Il y est allé à ma place.'], 1, '父は友達の家に行かせてくれました。', 'Mon père m’a laissé aller chez un ami.',
            '｛行|い｝かせて suivi de くれました présente l’action comme une faveur. C’est une permission.', {
              0: 'くれました indique une faveur, pas une contrainte.', 2: 'C’est moi qui y suis allé. Mon père a donné la permission.',
            }),
          sens('Qu’a fait ma mère ?', ['Elle m’a laissé lire un manga.', 'Elle m’a lu un manga.', 'Elle m’a forcé à lire un manga.'], 0, '母は漫画を読ませてくれました。', 'Ma mère m’a laissé lire un manga.',
            '｛読|よ｝ませて dit que quelqu’un d’autre lit, et くれました présente cela comme une faveur.', {
              1: '« Elle m’a lu » se dirait ｛読|よ｝んでくれました.', 2: 'くれました indique une faveur, pas une contrainte.',
            })),
        exercice('Construis la phrase', 'causatif',
          construire('Je fais nettoyer la chambre à mon enfant.', '掃除させます を 子ども に 部屋 で', '子どもに部屋を掃除させます。',
            'L’enfant nettoie, donc ｛子|こ｝どもに. La chambre est ce qu’il nettoie, donc ｛部屋|へや｝を.', ['部屋を子どもに掃除させます。']),
          construire('Je fais écrire des kanji à l’élève.', 'に 書かせます 漢字 で 学生 を', '学生に漢字を書かせます。',
            'L’élève écrit, donc ｛学生|がくせい｝に. Les kanji sont ce qu’il écrit, donc ｛漢字|かんじ｝を.', ['漢字を学生に書かせます。'])),
      ],
    },
    {
      titre: 'Être forcé de faire',
      texte: 'Tu agis, mais quelqu’un d’autre l’a voulu. Utilise ~させられる~. La personne qui agit malgré elle prend は. Celle qui la force prend ~に~.',
      schema: ['練習する', '練習させる', '練習させられる'],
      exemples: [
        { onglet: 'Le piano', jp: '私は毎日母にピアノを練習させられました。', fr: 'Tous les jours, ma mère ~m’obligeait à travailler~ le piano.', explication: 'Je joue, donc ｛私|わたし｝は. Ma mère m’y oblige, donc ｛母|はは｝~に~.' },
        { onglet: 'Le ménage', jp: '兄は父に部屋を掃除させられました。', fr: 'Mon grand frère ~a été forcé~ par mon père ~de nettoyer~ la chambre.', explication: 'Mon grand frère fait le ménage. ｛父|ちち｝~に~ indique qui l’a forcé.' },
      ],
      exercices: [
        exercice('Qui agit malgré lui ?', 'causatif-passif', sens('Qui a mangé le poisson ?', ['Ma mère', 'Moi', 'Mon petit frère'], 2, '弟は母に魚を食べさせられました。', 'Mon petit frère a été forcé par ma mère de manger du poisson.',
          '｛弟|おとうと｝は indique la personne qui a mangé. ｛母|はは｝に indique la personne qui l’a forcée.', {
            0: 'Avec ｛食|た｝べさせられる, に indique la personne qui force.', 1: 'La phrase parle de ｛弟|おとうと｝, mon petit frère.',
          })),
      ],
    },
    {
      titre: 'Former le verbe « être forcé »',
      texte: 'Pour un う-verbe, enlève ない de la forme négative et ajoute ~される~. Exception pour les verbes en す, où l’on remplace す par ~させられる~. Pour un る-verbe, remplace る par ~させられる~.',
      schema: ['飲む', '飲まない', '飲ま', '飲まされる'],
      exemples: [
        { onglet: 'う-verbe', jp: '私は部長にお酒を飲まされました。', fr: 'Le chef ~m’a forcé à boire~ de l’alcool.', explication: 'む devient ま, puis on ajoute ~される~. La forme longue ｛飲|の｝ませられる existe aussi.' },
        { onglet: 'Verbe en う', jp: '私は先生に歌を歌わされました。', fr: 'Le professeur ~m’a forcé à chanter~ une chanson.', explication: 'う devient わ. On peut dire ｛歌|うた｝~わされる~ ou ｛歌|うた｝~わせられる~.' },
        { onglet: 'Verbe en す', jp: '私は母に理由を話させられました。', fr: 'Ma mère ~m’a forcé à dire~ la raison.', explication: 'す devient さ. On dit ｛話|はな｝~させられる~, car さされる ne s’emploie pas.' },
        { onglet: '来る', jp: '私は日曜日に会社に来させられました。', fr: 'On ~m’a forcé à venir~ au bureau dimanche.', explication: '｛来|く｝る devient ｛来|こ｝~させられる~, et する devient ~させられる~.' },
      ],
      exercices: [
        exercice('Un verbe en う', 'causatif-passif', forme('Mon grand frère m’a forcé à l’aider pour son déménagement.', '私は兄に引っ越しを[手伝わされました]。', ['手伝わせました', '手伝わされました', '手伝いました'], verbe,
          '｛手伝|てつだ｝う donne ｛手伝|てつだ｝わない, puis ｛手伝|てつだ｝わされる. C’est toi qui aides, sous la contrainte.', {
            手伝わせました: '｛手伝|てつだ｝わせました dirait que tu as fait travailler ton frère.', 手伝いました: 'Pour dire que tu as aidé ton frère, tu dirais 兄の引っ越しを手伝いました. Ici, 兄に indique qui te force.',
          })),
        exercice('Un verbe en す', 'causatif-passif', forme('Le professeur m’a forcé à parler en anglais.', '私は先生に英語で[話させられました]。', ['話さされました', '話させました', '話させられました'], verbe,
          'Tu as été forcé de le faire : 先生に montre par qui. 話す finit par す : il devient 話さ, puis on ajoute せられました.', {
            話さされました: 'On n’enchaîne pas さされる avec un verbe en す.', 話させました: '｛話|はな｝させました dirait que tu as fait parler le professeur.',
          })),
      ],
    },
    {
      titre: 'Une scène, deux points de vue',
      texte: 'La scène reste la même, l’enfant mange dans les deux phrases. Regarde d’abord le verbe. Avec *させる*, に suit la personne qui agit. Avec ~させられる~, に suit la personne qui force.',
      exemples: [
        { onglet: 'La mère', jp: '母は子どもに野菜を食べさせます。', fr: 'La mère *fait manger* des légumes à son enfant.', explication: 'On suit la mère, celle qui décide. ｛子|こ｝ども*に* indique qui mange.' },
        { onglet: 'L’enfant', jp: '子どもは母に野菜を食べさせられます。', fr: 'L’enfant ~est forcé~ par sa mère ~de manger~ des légumes.', explication: 'On suit l’enfant, celui qui mange. ｛母|はは｝~に~ indique qui le force.' },
      ],
      exercices: [
        exercice('Changer de point de vue', 'causatif-passif', forme('Le père fait laver la voiture à son fils. Le fils est forcé par son père de laver la voiture.',
          '父は息子に車を[洗わせます]。息子は父に車を[洗わされます]。', ['洗わされます', '洗わせます'], deuxVerbes,
          'Le fils lave la voiture dans les deux phrases. ｛洗|あら｝わせる suit la personne qui décide, ｛洗|あら｝わされる celle qui agit malgré elle.', {
            '0:洗わされます': 'Dans la première phrase, ｛父|ちち｝は désigne la personne qui décide. Il faut ｛洗|あら｝わせます.',
            '1:洗わせます': 'Dans la seconde phrase, le fils agit malgré lui. Il faut ｛洗|あら｝わされます.',
          })),
      ],
    },
    {
      titre: 'Faire faire ou être forcé',
      exercices: [
        exercice('Subir une contrainte', 'causatif-passif',
          ecrire('Mon ami m’a fait attendre une heure.', '私は友達に一時間[待たされました]。', 'Écris ｛待|ま｝つ au causatif-passif, au passé poli. Forme courte ou longue.',
            'またされました', 'C’est moi qui attends à cause de mon ami. On peut dire 待たされました ou 待たせられました.', { 待たせました: 'Cette forme inverse les rôles. C’est toi qui ferais attendre ton ami.' },
            ['待たせられました', 'またせられました']),
          ecrire('Le chef m’a forcé à chanter.', '私は部長に歌を[歌わされました]。', 'Écris ｛歌|うた｝う au causatif-passif, au passé poli. Forme courte ou longue.',
            'うたわされました', 'C’est moi qui chante sous la contrainte. 歌わされました et 歌わせられました sont toutes les deux possibles.', { 歌わせました: 'Cette forme ferait chanter le chef.' },
            ['歌わせられました', 'うたわせられました'])),
        exercice('Les trois rôles', 'causatif-passif',
          forme('Mon grand frère a forcé mon petit frère à porter les bagages.', '弟[は]兄[に]荷物[を]持たされました。', ['を', 'は', 'に'], roles,
            'Le petit frère porte : は. Le grand frère le force : に. Les bagages sont ce qu’il porte : を.', {
              '0:に': 'Avec ｛弟|おとうと｝に, ce serait le petit frère qui force.', '1:は': 'Avec ｛兄|あに｝は, ce serait le grand frère qui porte malgré lui.', '1:を': 'を suit ce que l’on porte. La personne qui force prend に.',
            }),
          forme('Ma grande sœur m’a forcé à laver les assiettes.', '私[は]姉[に]皿[を]洗わされました。', ['に', 'は', 'を'], roles,
            'Je lave : は. Ma sœur me force : に. Les assiettes sont ce que je lave : を.', {
              '0:に': 'Avec ｛私|わたし｝に, ce serait moi qui force.', '1:は': 'Avec ｛姉|あね｝は, ce serait ma sœur qui lave malgré elle.', '1:を': 'を suit ce que l’on lave. La personne qui force prend に.',
            })),
        exercice('Qui l’a fait ?', 'causatif-passif',
          sens('Qui a lavé la voiture ?', ['Mon grand frère', 'Moi', 'Nous deux'], 1, '私は兄に車を洗わされました。', 'Mon grand frère m’a forcé à laver la voiture.',
            '｛洗|あら｝わされました dit que j’ai agi malgré moi. ｛兄|あに｝に indique qui m’a forcé.', {
              0: 'Ce serait vrai avec ｛洗|あら｝わせました. Ici, le verbe est ｛洗|あら｝わされました.', 2: 'Une seule personne a lavé : celle qui prend は.',
            }),
          sens('Qui a lavé les assiettes ?', ['Mon petit frère', 'Moi', 'Nous deux'], 0, '私は弟に皿を洗わせました。', 'J’ai fait laver les assiettes à mon petit frère.',
            '｛洗|あら｝わせました veut dire « j’ai fait laver ». ｛弟|おとうと｝に indique qui a lavé.', {
              1: 'Ce serait vrai avec ｛洗|あら｝わされました. Ici, le verbe est ｛洗|あら｝わせました.', 2: 'J’ai fait laver, je n’ai pas lavé.',
            })),
      ],
    },
  ],
  dialogue: {
    titre: 'Des parents sévères',
    consigne: 'Écoute les deux amis. Repère ce qu’on leur ordonnait, ce qu’on leur imposait et ce qu’on leur permettait.',
    onglets: ['Le matin', 'Le piano', 'Livres et mensonges'],
  },
  comprehension: [
    exercice('Le réveil', 'nasai',
      ecoute('Quelle est l’intention de la mère quand elle parle du réveil ?', ['Elle permet à son fils de se lever vite.', 'Elle donne à son fils l’ordre de se lever vite.', 'Elle lui défend de se lever vite.'], 1, 1, 'Dans ｛起|お｝きなさい, なさい marque la consigne d’un parent à son enfant.'),
      ecoute('Quel est le rôle du fils dans cette scène du matin ?', ['Il donne à sa mère l’ordre de se lever.', 'Il demande à sa mère la permission de se lever.', 'Il reçoit de sa mère l’ordre de se lever.'], 2, 1, 'なさい indique un ordre. ｛言|い｝われました signifie ici « on m’a dit ». Le fils rapporte la consigne reçue.')),
    exercice('Le piano', 'causatif-passif',
      ecoute('Que raconte la femme au sujet du piano ?', ['On l’obligeait à travailler le piano.', 'On la laissait travailler le piano.', 'Elle obligeait quelqu’un à travailler le piano.'], 0, 2, '｛練習|れんしゅう｝させられました met la femme du côté de la personne contrainte de travailler le piano.'),
      ecoute('Quel rôle la femme avait-elle dans les séances de piano ?', ['Elle imposait les séances à quelqu’un.', 'Elle subissait les séances imposées.', 'Elle décidait librement des séances.'], 1, 2, 'Avec させられました, elle subit la contrainte. Avec させました, elle ferait travailler quelqu’un d’autre.')),
    exercice('Les livres', 'causatif',
      ecoute('Quelle situation décrit-elle à propos de ses livres préférés ?', ['On les lui lisait à voix haute.', 'On l’obligeait à les lire.', 'On la laissait les lire.'], 2, 4, '｛読|よ｝ませてくれました indique qu’on lui permettait de lire. 読んでくれました signifierait que quelqu’un lisait pour elle.'),
      ecoute('Comment les choses se passaient-elles pour la lecture ?', ['Elle lisait avec l’autorisation de ses parents.', 'Ses parents lisaient avec son autorisation.', 'Elle lisait sur ordre de ses parents.'], 0, 4, '読ませて présente la personne qu’on laisse lire. くれました indique que la femme bénéficiait de cette permission.')),
    exercice('Les paroles du père', 'nasai',
      ecoute('Que fait le père quand il parle de mentir ?', ['Il demande si son fils a menti.', 'Il interdit à son fils de mentir.', 'Il accuse son fils d’avoir menti.'], 1, 5, '｛言|い｝いました rapporte les mots du père. Dans うそをつくな, な après le verbe interdit de mentir.'),
      ecoute('Comment reformuler les paroles du père ?', ['Tu n’as pas menti.', 'Tu n’es pas obligé de mentir.', 'Ne mens pas.'], 2, 5, 'つくな donne un ordre négatif. Ce n’est ni un constat ni une absence d’obligation.')),
  ],
  fin: {
    titre: 'Raconter une enfance',
    exercices: [
      exercice('Encourager ou interdire', 'nasai',
        ecrire('Cours jusqu’au bout !', '最後まで[走れ]。', 'Écris ｛走|はし｝る à l’impératif direct.',
          'はしれ', '｛走|はし｝れ est un ordre très direct, comme un cri pour encourager. ｛走|はし｝る est du groupe 1 : son dernier son passe de « u » à « e ».', { 走ろ: 'La terminaison ろ sert aux verbes du deuxième groupe.', 走りなさい: 'C’est une consigne en なさい. On cherche ici l’impératif direct.' }),
        ecrire('Ne mens pas.', 'うそを[つくな]。', 'Écris l’interdiction directe à partir de つく.',
          'つくな', 'Garde le verbe du dictionnaire et ajoute な. Le père dit うそをつくな.', {}, ['吐くな'])),
      exercice('Demander la permission', 'causatif',
        forme('Laissez-moi utiliser cet ordinateur.', '私にこのパソコンを[使わせて]ください。', ['使わせて', '使って', '使われて'], permission, '｛使|つか｝わせてください veut dire « laissez-moi utiliser ». ｛使|つか｝って seul demanderait à l’autre de l’utiliser. 私に montre que c’est toi.', {
          使って: '｛使|つか｝ってください demande à l’autre d’utiliser l’ordinateur.', 使われて: '｛使|つか｝われて est le passif. Il ne demande pas la permission.',
        }),
        forme('Laissez-moi lire cette lettre.', '私にこの手紙を[読ませて]ください。', ['読まれて', '読ませて', '読んで'], permission, '読ませてください veut dire « laissez-moi lire ». 読んで seul demanderait à l’autre de lire. 私に montre que c’est toi.', {
          読んで: '｛読|よ｝んでください demande à l’autre de te lire la lettre.', 読まれて: '｛読|よ｝まれて est le passif. Il ne demande pas la permission.',
        })),
      exercice('Forcé, puis autorisé', 'causatif-passif',
        forme('Ma mère m’a forcé à étudier l’anglais. Mon père m’a laissé regarder la télévision.', '私は母に英語を勉強[させられました]。父はテレビを[見させて]くれました。',
          [['させました', 'させられました'], ['見させて', '見て']], deuxVerbes, 'させられました exprime la contrainte que j’ai subie. ｛見|み｝させてくれました exprime une permission.', {
            させました: '｛勉強|べんきょう｝させました dirait que j’ai fait étudier ma mère.', 見て: 'Avec ｛見|み｝てくれました, c’est mon père qui aurait regardé.',
          }),
        forme('Mon père m’a forcé à nettoyer la chambre. Ma mère m’a laissé jouer à un jeu vidéo.', '私は父に部屋を掃除[させられました]。母はゲームを[させて]くれました。',
          [['させられました', 'させました'], ['して', 'させて']], deuxVerbes, 'させられました exprime la contrainte que j’ai subie. させてくれました exprime une permission.', {
            させました: '｛掃除|そうじ｝させました dirait que j’ai fait nettoyer mon père.', して: 'Avec してくれました, c’est ma mère qui aurait joué.',
          })),
      exercice('Ce qu’on te disait', 'nasai',
        avecIntrus('Ma mère m’a dit : lève-toi vite.', 'と 起きるな 早く 母 起きなさい は 言いました', '母は早く起きなさいと言いました。',
          '母は dit qui parle. Ses mots viennent ensuite : ｛早|はや｝く｛起|お｝きなさい, « lève-toi vite ». と les relie à 言いました, « a dit ».', ['早く起きなさいと母は言いました。'], {
            起きるな: 'Avec ｛早|はや｝く｛起|お｝きるな, ta mère te dirait de ne pas te lever tôt. Après un verbe à la forme du dictionnaire, な exprime une interdiction. Ici, elle te demande de te lever.',
          }),
        avecIntrus('Mon père m’a dit : ne mens pas.', 'つくな は うそ と 父 を つきなさい 言いました', '父はうそをつくなと言いました。',
          '父は dit qui parle. Ses mots viennent ensuite : うそをつくな, « ne mens pas ». と les relie à 言いました, « a dit ».', ['うそをつくなと父は言いました。'], {
            つきなさい: 'Avec うそをつきなさい, ton père te dirait de mentir. Ici, il te l’interdit.',
          })),
      exercice('Ce qu’on t’imposait', 'causatif-passif',
        avecIntrus('Tous les jours, ma mère m’obligeait à travailler le piano.', '練習させられました ピアノ に 毎日 を 練習させました 母', '毎日母にピアノを練習させられました。',
          'Ma mère me force, donc ｛母|はは｝に. Le verbe finit par させられました, car je subis cette obligation.', ordres(['毎日', '母に', 'ピアノを'], '練習させられました。').slice(1), {
            練習させました: 'Avec ｛練習|れんしゅう｝させました, ce serait ta mère qui jouerait du piano à ta demande. Ici, c’est elle qui t’oblige à jouer.',
          }),
        avecIntrus('Tous les jours, mon père m’obligeait à nettoyer la chambre.', '父 掃除させました を 毎日 掃除させられました 部屋 に', '毎日父に部屋を掃除させられました。',
          'Mon père me force, donc ｛父|ちち｝に. Le verbe finit par させられました, car je subis cette obligation.', ordres(['毎日', '父に', '部屋を'], '掃除させられました。').slice(1), {
            掃除させました: 'Avec ｛掃除|そうじ｝させました, ce serait ton père qui nettoierait la chambre à ta demande. Ici, c’est lui qui t’oblige à la nettoyer.',
          })),
      exercice('Ce qu’on te laissait faire', 'causatif',
        construire('Mais ma mère me laissait lire les livres que j’aimais.', '読ませて 好きな を でも 読んで 母 くれました 本 は', 'でも母は好きな本を読ませてくれました。',
          '｛読|よ｝ませてくれました veut dire « elle me laissait lire ». Avec ｛読|よ｝んでくれました, c’est elle qui lirait pour moi.', ['でも好きな本を母は読ませてくれました。']),
        construire('Mais mon père me laissait jouer aux jeux que j’aimais.', 'ゲーム くれました は でも して 父 を させて 好きな', 'でも父は好きなゲームをさせてくれました。',
          'させてくれました veut dire « il me laissait faire ». Avec してくれました, c’est lui qui jouerait pour moi.', ['でも好きなゲームを父はさせてくれました。'])),
    ],
  },
  nbObjectifs: 3,
  lexique: {
    // Particules et petits mots.
    は: ['わ', 'introduit le thème'], に: ['に', 'particule : qui agit, qui force, ou destination'], を: ['お', 'marque l’objet du verbe'], で: ['で', 'lieu de l’action ou moyen'],
    へ: ['え', 'direction'], の: ['の', 'relie deux noms'], と: ['と', 'introduit les paroles rapportées'], か: ['か', 'marque la question'], よ: ['よ', 'insiste sur l’information'],
    まで: ['まで', 'jusqu’à'], でも: ['でも', 'mais'], ええ: ['ええ', 'oui'], よく: ['よく', 'souvent'],
    でした: ['でした', 'était (poli)'], この: ['この', 'ce, cette'], ここ: ['ここ', 'ici'], こっち: ['こっち', 'par ici'],
    // Personnes.
    私: ['わたし', 'moi, je'], 母: ['はは', 'mère, ma mère'], お母さん: ['おかあさん', 'mère, ta mère'], 父: ['ちち', 'père, mon père'], 兄: ['あに', 'mon grand frère'], 姉: ['あね', 'ma grande sœur'],
    弟: ['おとうと', 'mon petit frère'], 息子: ['むすこ', 'fils'], 娘: ['むすめ', 'fille'], 子ども: ['こども', 'enfant'], 先生: ['せんせい', 'professeur'], 学生: ['がくせい', 'élève, étudiant'],
    部長: ['ぶちょう', 'chef de service'], 田中さん: ['たなかさん', 'Tanaka'], 友達: ['ともだち', 'ami'], みんな: ['みんな', 'tout le monde'],
    // Temps.
    とき: ['とき', 'moment, quand'], 毎朝: ['まいあさ', 'tous les matins'], 毎日: ['まいにち', 'tous les jours'], 今日: ['きょう', 'aujourd’hui'], 日曜日: ['にちようび', 'dimanche'],
    一時間: ['いちじかん', 'une heure (durée)'], 早く: ['はやく', 'vite, tôt'], 最後: ['さいご', 'fin, bout'],
    // Choses et lieux.
    ピアノ: ['ぴあの', 'piano'], 本: ['ほん', 'livre'], 漫画: ['まんが', 'manga'], 手紙: ['てがみ', 'lettre'], うそ: ['うそ', 'mensonge'], 手: ['て', 'main'], 部屋: ['へや', 'chambre'], 家: ['いえ', 'maison'],
    会社: ['かいしゃ', 'bureau, entreprise'], 窓: ['まど', 'fenêtre'], 車: ['くるま', 'voiture'], 皿: ['さら', 'assiette'], 荷物: ['にもつ', 'bagages'], 野菜: ['やさい', 'légumes'], 魚: ['さかな', 'poisson'],
    牛乳: ['ぎゅうにゅう', 'lait'], お酒: ['おさけ', 'alcool'], たばこ: ['たばこ', 'tabac, cigarette'], 買い物: ['かいもの', 'courses'], 引っ越し: ['ひっこし', 'déménagement'], 宿題: ['しゅくだい', 'devoirs'],
    漢字: ['かんじ', 'kanji'], 名前: ['なまえ', 'nom'], 歌: ['うた', 'chanson'], 意見: ['いけん', 'avis'], 理由: ['りゆう', 'raison'], 英語: ['えいご', 'anglais'], テレビ: ['てれび', 'télévision'],
    ゲーム: ['げーむ', 'jeu vidéo'], パソコン: ['ぱそこん', 'ordinateur'], 掃除: ['そうじ', 'ménage'], 勉強: ['べんきょう', 'étude'],
    厳しかったです: ['きびしかったです', 'était sévère'], 嫌: ['いや', 'désagréable, qu’on n’aime pas'], 好きな: ['すきな', 'que l’on aime'],
    // Consignes, ordres et interdictions.
    なさい: ['なさい', 'consigne, après le verbe sans ます'], 起きます: ['おきます', 'se lever'], 起き: ['おき', 'se lever, sans ます'], 起きなさい: ['おきなさい', 'lève-toi'], 起きるな: ['おきるな', 'ne te lève pas'], 洗いなさい: ['あらいなさい', 'lave'],
    お座りください: ['おすわりください', 'asseyez-vous, je vous en prie'], 座りなさい: ['すわりなさい', 'assieds-toi'], 座れ: ['すわれ', 'assieds-toi ! (direct)'], 座るな: ['すわるな', 'ne t’assieds pas'],
    片付け: ['かたづけ', 'ranger, sans ます'], 片付けて: ['かたづけて', 'ranger, forme en て'], 片付ける: ['かたづける', 'ranger'],
    し: ['し', 'faire, sans ます'], する: ['する', 'faire'], して: ['して', 'faire, forme en て'], しろ: ['しろ', 'fais ! (direct)'],
    読み: ['よみ', 'lire, sans ます'], 読む: ['よむ', 'lire'], 読んで: ['よんで', 'lire, forme en て'],
    走る: ['はしる', 'courir'], 走れ: ['はしれ', 'cours ! (direct)'], 走ろ: ['はしろ', 'forme incorrecte'], 走るな: ['はしるな', 'ne cours pas'], 走りなさい: ['はしりなさい', 'cours (consigne)'],
    逃げろ: ['にげろ', 'fuis ! (direct)'], 来い: ['こい', 'viens ! (direct)'], 食べろ: ['たべろ', 'mange ! (direct)'], 食べれ: ['たべれ', 'forme incorrecte'],
    入る: ['はいる', 'entrer'], 入るな: ['はいるな', 'n’entre pas'], つくな: ['つくな', 'ne dis pas (un mensonge)'], つけ: ['つけ', 'dis ! (un mensonge)'], つきなさい: ['つきなさい', 'dis (un mensonge), consigne'],
    吸うな: ['すうな', 'ne fume pas'], 吸え: ['すえ', 'fume ! (direct)'], 吸いなさい: ['すいなさい', 'fume (consigne)'],
    // Faire faire, laisser faire.
    食べる: ['たべる', 'manger'], 食べ: ['たべ', 'manger, sans る'], 食べさせる: ['たべさせる', 'faire manger'], 食べさせます: ['たべさせます', 'faire manger'],
    書く: ['かく', 'écrire'], 書かない: ['かかない', 'ne pas écrire'], 書か: ['かか', 'écrire, base de la forme en ない'], 書かせる: ['かかせる', 'faire écrire'], 書かせます: ['かかせます', 'faire écrire'], 書かせました: ['かかせました', 'a fait écrire'],
    掃除させます: ['そうじさせます', 'faire nettoyer'], 掃除させました: ['そうじさせました', 'a fait nettoyer'], 練習する: ['れんしゅうする', 's’exercer'], 練習させる: ['れんしゅうさせる', 'faire travailler'], 練習させます: ['れんしゅうさせます', 'faire travailler'], 練習させました: ['れんしゅうさせました', 'a fait travailler'],
    行かせます: ['いかせます', 'faire aller, envoyer'], 行かせて: ['いかせて', 'laisser aller, forme en て'], 飲ませます: ['のませます', 'faire boire'], 歌わせます: ['うたわせます', 'faire chanter'], 歌わせました: ['うたわせました', 'a fait chanter'],
    開けさせます: ['あけさせます', 'faire ouvrir'], 来させました: ['こさせました', 'a fait venir'], 読ませます: ['よませます', 'faire lire'], 読ませて: ['よませて', 'laisser lire, forme en て'],
    習わせます: ['ならわせます', 'faire apprendre'], 習あせます: ['ならあせます', 'forme incorrecte'], 帰らせて: ['かえらせて', 'laisser rentrer, forme en て'], 言わせて: ['いわせて', 'laisser dire, forme en て'],
    使わせて: ['つかわせて', 'laisser utiliser, forme en て'], 見させて: ['みさせて', 'laisser regarder, forme en て'], させて: ['させて', 'laisser faire, forme en て'], させました: ['させました', 'a fait faire'],
    手伝わせました: ['てつだわせました', 'a fait aider'], 話させました: ['はなさせました', 'a fait parler'], 洗わせます: ['あらわせます', 'faire laver'], 洗わせました: ['あらわせました', 'a fait laver'], 待たせました: ['またせました', 'a fait attendre'],
    // Être forcé.
    練習させられる: ['れんしゅうさせられる', 'être forcé de travailler'], 練習させられました: ['れんしゅうさせられました', 'a été forcé de travailler'], 掃除させられました: ['そうじさせられました', 'a été forcé de nettoyer'], させられました: ['させられました', 'a été forcé de faire'],
    食べさせられます: ['たべさせられます', 'être forcé de manger'], 食べさせられました: ['たべさせられました', 'a été forcé de manger'],
    飲む: ['のむ', 'boire'], 飲まない: ['のまない', 'ne pas boire'], 飲ま: ['のま', 'boire, base de la forme en ない'], 飲まされる: ['のまされる', 'être forcé de boire'], 飲まされました: ['のまされました', 'a été forcé de boire'],
    歌わされました: ['うたわされました', 'a été forcé de chanter'], 話させられました: ['はなさせられました', 'a été forcé de parler'], 話さされました: ['はなさされました', 'forme incorrecte'], 来させられました: ['こさせられました', 'a été forcé de venir'],
    手伝わされました: ['てつだわされました', 'a été forcé d’aider'], 洗わされます: ['あらわされます', 'être forcé de laver'], 洗わされました: ['あらわされました', 'a été forcé de laver'],
    待たされました: ['またされました', 'a dû attendre malgré soi'], 持たされました: ['もたされました', 'a été forcé de porter'],
    // Les autres formes.
    言いました: ['いいました', 'a dit'], 言われました: ['いわれました', 'on m’a dit'], 言って: ['いって', 'dire, forme en て'], 言われて: ['いわれて', 'être dit, forme en て'],
    読めます: ['よめます', 'pouvoir lire'], 読まれます: ['よまれます', 'être lu'], 読まれて: ['よまれて', 'être lu, forme en て'], 習われます: ['ならわれます', 'être appris'],
    帰って: ['かえって', 'rentrer, forme en て'], 帰られて: ['かえられて', 'rentrer, passif en て'], 使って: ['つかって', 'utiliser, forme en て'], 使われて: ['つかわれて', 'être utilisé, forme en て'], 見て: ['みて', 'regarder, forme en て'],
    手伝いました: ['てつだいました', 'a aidé'], 待ちました: ['まちました', 'a attendu'], 歌いました: ['うたいました', 'a chanté'],
    説明していただきました: ['せつめいしていただきました', 'a eu la gentillesse d’expliquer'], ください: ['ください', 's’il vous plaît'], くれました: ['くれました', 'on l’a fait pour moi'],
  },
  couleurs: [
    ['なさい', '起きなさい', '洗いなさい', 'つきなさい', '走れ', '逃げろ', 'しろ', '来い',
      '食べさせる', '食べさせます', '書かせる', '書かせます', '書かせました', '掃除させます', '掃除させました', '練習させる', '練習させます', '練習させました', '行かせます', '行かせて', '飲ませます', '歌わせます',
      '開けさせます', '来させました', '読ませて', '洗わせます', '洗わせました'],
    ['入るな', 'つくな', '起きるな', '吸うな', '練習させられる', '練習させられました', '掃除させられました', '食べさせられます', '食べさせられました', '飲まされる', '飲まされました', '歌わされました', '話させられました',
      '来させられました', '洗わされました', '持たされました'],
  ],
} satisfies Pilote
