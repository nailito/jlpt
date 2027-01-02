import type { EvaluationOrale } from './types.ts'

export default [
  {
    id: 'g4-1',
    repliques: [
      { qui: 'F', jp: 'すみません。｛夜|よる｝、｛洗濯機|せんたくき｝を｛使|つか｝ってもいいですか。', fr: 'Excusez-moi, est-ce que je peux utiliser la machine à laver le soir ?' },
      { qui: 'M', jp: 'いいですよ。でも、｛九時|くじ｝までに｛終|お｝わらなければなりません。', fr: 'Oui. Mais il faut avoir fini à neuf heures au plus tard.' },
      { qui: 'F', jp: '｛自転車|じてんしゃ｝は｛部屋|へや｝に｛入|い｝れなければなりませんか。', fr: 'Est-ce que je dois rentrer mon vélo dans ma chambre ?' },
      { qui: 'M', jp: 'いいえ、｛入|い｝れなくてもいいですよ。でも、｛入|い｝り｛口|ぐち｝に｛止|と｝めてはいけません。', fr: 'Non, vous n’êtes pas obligée. Mais il est interdit de le garer à l’entrée.' },
    ],
    questions: [
      {
        demande: 'Quelle est la règle pour la machine à laver ?',
        choix: ['Elle est réservée à la journée.', 'Il faut avoir terminé à neuf heures.', 'On peut la lancer à partir de neuf heures.'],
        juste: 1,
        preuves: [0, 1],
        explication: '｛九時|くじ｝までに｛終|お｝わらなければなりません fixe une limite : il faut avoir fini à neuf heures au plus tard. L’homme vient de dire いいですよ, donc on peut aussi laver son linge le soir.',
      },
      {
        demande: 'Où est-il interdit de laisser son vélo ?',
        choix: ['À l’entrée', 'Dans la chambre', 'Dans la cour'],
        juste: 0,
        preuves: [3],
        explication: '｛止|と｝めてはいけません exprime l’interdiction et concerne ｛入|い｝り｛口|ぐち｝, l’entrée. Pour la chambre, ｛入|い｝れなくてもいい dit seulement que ce n’est pas obligatoire.',
      },
    ],
  },
  {
    id: 'g4-2',
    repliques: [
      { qui: 'M', jp: '｛目|め｝が｛赤|あか｝いですね。どうしたんですか。', fr: 'Vous avez les yeux rouges. Qu’est-ce qui vous arrive ?' },
      { qui: 'F', jp: '｛昨日|きのう｝の｛夜|よる｝、ゲームをしすぎたんです。', fr: 'C’est que j’ai trop joué aux jeux vidéo hier soir.' },
      { qui: 'M', jp: '｛今晩|こんばん｝は｛早|はや｝く｛寝|ね｝たほうがいいですよ。', fr: 'Ce soir, vous feriez mieux de vous coucher tôt.' },
      { qui: 'F', jp: 'でも、｛明日|あした｝はテストなんです。｛今晩|こんばん｝は｛勉強|べんきょう｝します。', fr: 'Mais j’ai un examen demain. Ce soir, je révise.' },
    ],
    questions: [
      {
        demande: 'Pourquoi la femme a-t-elle les yeux rouges ?',
        choix: ['Elle a trop étudié.', 'Elle a pleuré.', 'Elle a trop joué.'],
        juste: 2,
        preuves: [1],
        explication: 'ゲームをしすぎた veut dire « avoir trop joué », et んです donne l’explication. Les révisions sont pour ce soir, elles ne sont pas la cause.',
      },
      {
        demande: 'Que lui conseille l’homme ?',
        choix: ['De se coucher tôt', 'De réviser ce soir', 'De rester chez elle demain'],
        juste: 0,
        preuves: [2],
        explication: '｛早|はや｝く｛寝|ね｝たほうがいい est un conseil : « tu ferais mieux de te coucher tôt ». Réviser, c’est ce que la femme a l’intention de faire, pas le conseil qu’elle reçoit.',
      },
    ],
  },
  {
    id: 'g4-3',
    repliques: [
      { qui: 'F', jp: '｛冬休|ふゆやす｝みは｛何|なに｝をするの？', fr: 'Tu fais quoi pendant les vacances d’hiver ?' },
      { qui: 'M', jp: '｛祖母|そぼ｝の｛家|いえ｝に｛行|い｝くつもりだよ。', fr: 'Je compte aller chez ma grand-mère.' },
      { qui: 'F', jp: 'いいね。スキーもするの？', fr: 'Super. Tu vas aussi faire du ski ?' },
      { qui: 'M', jp: 'ううん。したことはあるけど、｛今年|ことし｝は｛温泉|おんせん｝に｛入|はい｝ろうと｛思|おも｝っているんだ。', fr: 'Non. J’en ai déjà fait, mais cette année, je pense plutôt me baigner dans une source chaude.' },
    ],
    questions: [
      {
        demande: 'Où l’homme compte-t-il aller ?',
        choix: ['Chez un ami', 'Chez sa grand-mère', 'Chez ses parents'],
        juste: 1,
        preuves: [1],
        explication: 'Il dit ｛祖母|そぼ｝の｛家|いえ｝, la maison de sa grand-mère. つもり montre que c’est son intention.',
      },
      {
        demande: 'Que dit-il à propos du ski ?',
        choix: ['Il n’en a jamais fait.', 'Il en fera cet hiver.', 'Il en a déjà fait.'],
        juste: 2,
        preuves: [3],
        explication: 'したことはある parle d’une expérience déjà vécue. Mais ううん répond non pour ces vacances : il pense aller dans une source chaude.',
      },
    ],
  },
  {
    id: 'g4-4',
    repliques: [
      { qui: 'M', jp: '｛来月|らいげつ｝から、｛東京|とうきょう｝の｛店|みせ｝で｛働|はたら｝くことになりました。', fr: 'À partir du mois prochain, je vais travailler dans le magasin de Tokyo.' },
      { qui: 'F', jp: 'じゃ、｛東京|とうきょう｝に｛引|ひ｝っ｛越|こ｝すんですか。', fr: 'Alors, vous déménagez à Tokyo ?' },
      { qui: 'M', jp: 'いいえ。｛東京|とうきょう｝は｛家賃|やちん｝が｛高|たか｝いです。それで、｛今|いま｝の｛家|いえ｝から｛電車|でんしゃ｝で｛通|かよ｝うことにしました。', fr: 'Non. Les loyers sont chers à Tokyo. Alors j’ai décidé de faire le trajet en train depuis chez moi.' },
      { qui: 'F', jp: '｛毎日|まいにち｝｛電車|でんしゃ｝は｛大変|たいへん｝ですね。', fr: 'Le train tous les jours, ce n’est pas facile.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce qui va changer pour l’homme le mois prochain ?',
        choix: ['Son lieu de travail', 'Son logement', 'Son jour de congé'],
        juste: 0,
        preuves: [0, 2],
        explication: '｛働|はたら｝くことになりました annonce qu’il travaillera à Tokyo. Mais il répond いいえ à la question du déménagement : il garde sa maison.',
      },
      {
        demande: 'Qu’est-ce qui le dérange à Tokyo ?',
        choix: ['Les trains bondés', 'Le bruit', 'Le prix des loyers'],
        juste: 2,
        preuves: [2],
        explication: 'Il dit que ｛家賃|やちん｝, le loyer, est ｛高|たか｝い. それで présente ensuite sa décision comme la conséquence. Il parle du train seulement comme moyen de transport.',
      },
    ],
  },
  {
    id: 'g4-5',
    repliques: [
      { qui: 'M', jp: '｛上手|じょうず｝ですね。｛前|まえ｝から｛泳|およ｝げたんですか。', fr: 'Vous nagez bien. Vous saviez déjà nager avant ?' },
      { qui: 'F', jp: 'いいえ。｛三|さん｝か｛月|げつ｝｛前|まえ｝は｛泳|およ｝げませんでした。やっと｛五十|ごじゅう｝メートル｛泳|およ｝げるようになったんです。', fr: 'Non. Il y a trois mois, je ne savais pas nager. J’arrive enfin à faire cinquante mètres.' },
      { qui: 'M', jp: '｛毎日|まいにち｝｛練習|れんしゅう｝しているんですか。', fr: 'Vous vous entraînez tous les jours ?' },
      { qui: 'F', jp: '｛毎日|まいにち｝は｛来|こ｝られません。でも、｛週|しゅう｝に｛二回|にかい｝｛来|く｝るようにしています。', fr: 'Je ne peux pas venir tous les jours. Mais je m’efforce de venir deux fois par semaine.' },
    ],
    questions: [
      {
        demande: 'Quel était le niveau de la femme il y a trois mois ?',
        choix: ['Elle nageait cinquante mètres.', 'Elle ne savait pas nager.', 'Elle savait nager, mais lentement.'],
        juste: 1,
        preuves: [1],
        explication: '｛泳|およ｝げませんでした veut dire « je ne savais pas nager ». Les cinquante mètres viennent avec ようになった : c’est ce qu’elle arrive à faire maintenant.',
      },
      {
        demande: 'À quel rythme vient-elle s’entraîner ?',
        choix: ['Deux fois par semaine', 'Tous les jours', 'Deux fois par mois'],
        juste: 0,
        preuves: [3],
        explication: '｛週|しゅう｝に｛二回|にかい｝ veut dire « deux fois par semaine ». ｛来|く｝るようにしています montre qu’elle s’y tient. Tous les jours, elle ne peut pas : ｛来|こ｝られません.',
      },
    ],
  },
  {
    id: 'g4-6',
    repliques: [
      { qui: 'F', jp: '｛遅|おそ｝いよ。｛映画|えいが｝はもう｛始|はじ｝まってしまったよ。', fr: 'Tu es en retard. Le film a déjà commencé.' },
      { qui: 'M', jp: 'ごめん。｛電車|でんしゃ｝で｛寝|ね｝てしまって、｛次|つぎ｝の｛駅|えき｝まで｛行|い｝ってしまったんだ。', fr: 'Pardon. Je me suis endormi dans le train et je suis allé jusqu’à la station suivante.' },
      { qui: 'F', jp: '｛次|つぎ｝の｛映画|えいが｝は｛七時|しちじ｝からなので、｛先|さき｝にご｛飯|はん｝を｛食|た｝べよう。', fr: 'La prochaine séance est à sept heures, alors mangeons d’abord.' },
      { qui: 'M', jp: 'うん。｛今日|きょう｝は｛僕|ぼく｝が｛払|はら｝うよ。', fr: 'D’accord. Aujourd’hui, c’est moi qui paie.' },
    ],
    questions: [
      {
        demande: 'Pourquoi l’homme est-il en retard ?',
        choix: ['Son train s’est arrêté.', 'Il s’est trompé d’heure.', 'Il s’est endormi en route.'],
        juste: 2,
        preuves: [1],
        explication: '｛電車|でんしゃ｝で｛寝|ね｝てしまって veut dire qu’il s’est endormi dans le train sans le vouloir. Le train a bien roulé : il a même emmené l’homme trop loin.',
      },
      {
        demande: 'Que vont-ils faire tout de suite ?',
        choix: ['Entrer dans la salle', 'Aller manger', 'Rentrer chez eux'],
        juste: 1,
        preuves: [2, 3],
        explication: '｛先|さき｝に veut dire « d’abord » : ils mangent avant la séance de sept heures. Le premier film est déjà commencé, donc ils attendent le suivant.',
      },
    ],
  },
  {
    id: 'g4-7',
    repliques: [
      { qui: 'M', jp: '｛明日|あした｝はお｛母|かあ｝さんの｛誕生日|たんじょうび｝だね。｛何|なに｝か｛買|か｝った？', fr: 'Pour l’anniversaire de maman demain, tu as acheté quelque chose ?' },
      { qui: 'F', jp: '｛花|はな｝はもう｛買|か｝ってあるよ。ケーキは｛明日|あした｝の｛朝|あさ｝｛作|つく｝っておくね。', fr: 'Les fleurs sont déjà achetées. Le gâteau, je le ferai demain matin.' },
      { qui: 'M', jp: 'ありがとう。みんなは｛六時|ろくじ｝に｛来|く｝るよ。', fr: 'Merci. Tout le monde arrive à six heures.' },
      { qui: 'F', jp: 'じゃ、｛五時半|ごじはん｝までにテーブルを｛準備|じゅんび｝しておこう。', fr: 'Alors, préparons la table pour cinq heures et demie au plus tard.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce qui est déjà prêt ?',
        choix: ['Les fleurs', 'Le gâteau', 'La table'],
        juste: 0,
        preuves: [1],
        explication: 'もう｛買|か｝ってある montre que l’achat des fleurs est fait. ておく s’emploie ici pour ce qui reste à préparer : le gâteau demain matin, puis la table.',
      },
      {
        demande: 'Pour quelle heure la table doit-elle être prête au plus tard ?',
        choix: ['Cinq heures', 'Cinq heures et demie', 'Six heures'],
        juste: 1,
        preuves: [3],
        explication: '｛五時半|ごじはん｝までに fixe la limite à cinq heures et demie. Six heures, c’est l’arrivée des invités.',
      },
    ],
  },
  {
    id: 'g4-8',
    repliques: [
      { qui: 'F', jp: 'すみません、この｛近|ちか｝くに｛本屋|ほんや｝がありますか。', fr: 'Excusez-moi, est-ce qu’il y a une librairie près d’ici ?' },
      { qui: 'M', jp: 'ええ。あの｛信号|しんごう｝を｛左|ひだり｝に｛曲|ま｝がると、「みどり」という｛喫茶店|きっさてん｝があります。その｛隣|となり｝です。', fr: 'Oui. En tournant à gauche au feu, il y a un café qui s’appelle « Midori ». C’est juste à côté.' },
      { qui: 'F', jp: 'もう｛開|あ｝いていますか。', fr: 'Elle est déjà ouverte ?' },
      { qui: 'M', jp: 'いいえ、｛十時|じゅうじ｝になると｛開|あ｝きます。あと｛五分|ごふん｝ぐらいですよ。', fr: 'Non, elle ouvre à dix heures. C’est dans cinq minutes environ.' },
    ],
    questions: [
      {
        demande: 'Où se trouve la librairie ?',
        choix: ['En face d’un café', 'Avant le feu, à gauche', 'À côté d’un café'],
        juste: 2,
        preuves: [1],
        explication: 'その｛隣|となり｝ veut dire « juste à côté », et その renvoie au café Midori. ｛曲|ま｝がると montre qu’il faut d’abord tourner au feu : elle n’est donc pas avant.',
      },
      {
        demande: 'Quand la librairie ouvre-t-elle ?',
        choix: ['Dans environ cinq minutes.', 'Elle est déjà ouverte.', 'Demain matin seulement.'],
        juste: 0,
        preuves: [3],
        explication: '｛十時|じゅうじ｝になると｛開|あ｝きます : la librairie ouvre quand il est dix heures. Il reste cinq minutes environ, donc elle est encore fermée, mais pas pour longtemps.',
      },
    ],
  },
  {
    id: 'g4-9',
    repliques: [
      { qui: 'M', jp: '｛旅行|りょこう｝で｛使|つか｝うカメラがほしいんです。', fr: 'Je voudrais un appareil photo pour mes voyages.' },
      { qui: 'F', jp: '｛旅行|りょこう｝なら、これがいいですよ。｛軽|かる｝いし、｛安|やす｝いし。', fr: 'Pour voyager, celui-ci est bien. Il est léger et pas cher.' },
      { qui: 'M', jp: 'でも、ボタンが｛小|ちい｝さくて、｛使|つか｝いにくいですね。', fr: 'Mais les boutons sont petits, il n’est pas facile à utiliser.' },
      { qui: 'F', jp: 'じゃ、こちらはどうですか。｛少|すこ｝し｛重|おも｝いですが、ボタンが｛大|おお｝きくて、｛使|つか｝いやすいですよ。', fr: 'Alors, que dites-vous de celui-là ? Il est un peu lourd, mais il a de gros boutons et il est facile à utiliser.' },
    ],
    questions: [
      {
        demande: 'Que reproche l’homme au premier appareil ?',
        choix: ['Il coûte trop cher.', 'Il n’est pas pratique.', 'Il pèse trop lourd.'],
        juste: 1,
        preuves: [2],
        explication: '｛使|つか｝いにくい veut dire « difficile à utiliser », à cause des petits boutons. La vendeuse a présenté cet appareil comme léger et bon marché.',
      },
      {
        demande: 'Quel est le défaut du deuxième appareil ?',
        choix: ['Ses boutons sont petits.', 'Il est compliqué.', 'Il est un peu lourd.'],
        juste: 2,
        preuves: [3],
        explication: '｛少|すこ｝し｛重|おも｝いですが annonce le défaut avant les qualités. Ses boutons sont gros, et ｛使|つか｝いやすい veut dire « facile à utiliser ».',
      },
    ],
  },
  {
    id: 'g4-10',
    repliques: [
      { qui: 'F', jp: '｛日曜日|にちようび｝、｛山|やま｝に｛行|い｝くよね。｛雨|あめ｝が｛降|ふ｝ったらどうする？', fr: 'On va bien à la montagne dimanche ? On fait quoi s’il pleut ?' },
      { qui: 'M', jp: '｛雨|あめ｝だったら、｛映画|えいが｝を｛見|み｝よう。', fr: 'S’il pleut, allons voir un film.' },
      { qui: 'F', jp: 'じゃ、｛寒|さむ｝かったら？', fr: 'Et s’il fait froid ?' },
      { qui: 'M', jp: '｛寒|さむ｝くても｛山|やま｝に｛行|い｝こう。｛熱|あつ｝いお｛茶|ちゃ｝を｛持|も｝っていくよ。', fr: 'Même s’il fait froid, allons à la montagne. J’emporterai du thé chaud.' },
    ],
    questions: [
      {
        demande: 'Que propose l’homme en cas de pluie ?',
        choix: ['De voir un film', 'De partir un autre jour', 'De boire un thé à la maison'],
        juste: 0,
        preuves: [1],
        explication: '｛雨|あめ｝だったら pose le cas de la pluie, et la suite donne la sortie prévue : ｛映画|えいが｝を｛見|み｝よう. Le thé chaud est prévu pour la montagne.',
      },
      {
        demande: 'Et s’il fait froid sans pleuvoir, que veut-il faire ?',
        choix: ['Annuler la sortie', 'Partir plus tard dans la journée', 'Aller à la montagne comme prévu'],
        juste: 2,
        preuves: [3],
        explication: '｛寒|さむ｝くても veut dire « même s’il fait froid » : le froid ne change pas le projet. Il pense seulement à emporter du thé chaud.',
      },
    ],
  },
  {
    id: 'g4-11',
    repliques: [
      { qui: 'M', jp: '｛英語|えいご｝のニュースが｛分|わ｝からないんです。どうしたらいいですか。', fr: 'Je ne comprends pas les informations en anglais. Que dois-je faire ?' },
      { qui: 'F', jp: '｛短|みじか｝いニュースを｛何回|なんかい｝も｛聞|き｝けば、｛分|わ｝かるようになりますよ。', fr: 'Si vous écoutez plusieurs fois une information courte, vous finirez par comprendre.' },
      { qui: 'M', jp: '｛字|じ｝を｛読|よ｝みながら｛聞|き｝いてもいいですか。', fr: 'Je peux lire le texte en écoutant ?' },
      { qui: 'F', jp: 'ええ。でも、｛一回目|いっかいめ｝は｛読|よ｝まないで、｛聞|き｝くだけにしたらどうですか。', fr: 'Oui. Mais la première fois, pourquoi ne pas seulement écouter, sans lire ?' },
    ],
    questions: [
      {
        demande: 'Que conseille la femme pour s’entraîner ?',
        choix: ['Des reportages sur son pays', 'Des bulletins d’information courts', 'Des journaux lus lentement'],
        juste: 1,
        preuves: [1],
        explication: 'Elle parle de ｛短|みじか｝いニュース, des informations courtes. ｛何回|なんかい｝も｛聞|き｝けば donne la condition pour progresser : les écouter plusieurs fois. Elle ne parle pas de vitesse.',
      },
      {
        demande: 'Que lui suggère-t-elle pour la première écoute ?',
        choix: ['De ne pas regarder le texte', 'De suivre le texte en même temps', 'De noter les mots inconnus'],
        juste: 0,
        preuves: [2, 3],
        explication: '｛一回目|いっかいめ｝は｛読|よ｝まないで veut dire « la première fois, sans lire ». Lire en écoutant, ｛読|よ｝みながら, est l’idée de l’homme. Elle l’accepte, mais pas pour commencer.',
      },
    ],
  },
  {
    id: 'g4-12',
    repliques: [
      { qui: 'F', jp: '｛毎朝|まいあさ｝｛早|はや｝く｛会社|かいしゃ｝に｛来|き｝ていますね。', fr: 'Vous arrivez tôt au bureau tous les matins.' },
      { qui: 'M', jp: 'ええ。｛静|しず｝かなところで｛勉強|べんきょう｝するために、｛早|はや｝く｛来|く｝るんです。', fr: 'Oui. Je viens tôt pour étudier au calme.' },
      { qui: 'F', jp: '｛何|なに｝を｛勉強|べんきょう｝しているんですか。', fr: 'Qu’est-ce que vous étudiez ?' },
      { qui: 'M', jp: '｛中国語|ちゅうごくご｝です。お｛客|きゃく｝さんと｛話|はな｝せるように、｛練習|れんしゅう｝しています。', fr: 'Le chinois. Je m’entraîne pour pouvoir parler avec les clients.' },
    ],
    questions: [
      {
        demande: 'Pourquoi l’homme arrive-t-il tôt ?',
        choix: ['Pour éviter les trains bondés', 'Pour finir son travail plus tôt', 'Pour étudier au calme'],
        juste: 2,
        preuves: [1],
        explication: '｛勉強|べんきょう｝するために donne son but, et ｛静|しず｝かなところで précise « dans un endroit calme ». Il ne parle ni des trains ni d’un travail à finir.',
      },
      {
        demande: 'Que veut-il arriver à faire ?',
        choix: ['Vivre en Chine', 'Parler avec des clients', 'Traduire des documents'],
        juste: 1,
        preuves: [3],
        explication: '｛話|はな｝せるように montre la capacité visée : pouvoir parler avec les clients. Il apprend le chinois, mais il n’annonce aucun projet de départ.',
      },
    ],
  },
  {
    id: 'g4-13',
    repliques: [
      { qui: 'F', jp: 'もしもし、｛木村|きむら｝です。｛森|もり｝｛先生|せんせい｝はいらっしゃいますか。', fr: 'Allô, c’est Kimura. Est-ce que le professeur Mori est là ?' },
      { qui: 'M', jp: '｛今|いま｝、｛教室|きょうしつ｝です。｛何|なに｝か｛伝|つた｝えましょうか。', fr: 'Il est en classe. Vous voulez lui laisser un message ?' },
      { qui: 'F', jp: '｛熱|ねつ｝があるので、｛明日|あした｝｛学校|がっこう｝に｛行|い｝けるかどうか｛分|わ｝からないんです。', fr: 'J’ai de la fièvre, alors je ne sais pas si je pourrai aller à l’école demain.' },
      { qui: 'M', jp: '｛分|わ｝かりました。｛先生|せんせい｝は、｛休|やす｝むときはメールを｛送|おく｝るように｛言|い｝っていましたよ。', fr: 'Je comprends. Le professeur a demandé d’envoyer un courriel en cas d’absence.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce que Kimura ne sait pas encore ?',
        choix: ['Si elle pourra venir demain', 'Où est le professeur', 'Quand elle verra un médecin'],
        juste: 0,
        preuves: [2],
        explication: '｛行|い｝けるかどうか｛分|わ｝からない veut dire « je ne sais pas si je pourrai y aller ou non ». L’homme lui a déjà dit où était le professeur.',
      },
      {
        demande: 'Que demande le professeur aux élèves absents ?',
        choix: ['De lui téléphoner', 'De rattraper le cours', 'De lui écrire'],
        juste: 2,
        preuves: [3],
        explication: 'メールを｛送|おく｝るように｛言|い｝っていました rapporte la consigne : envoyer un message écrit. Téléphoner, c’est ce que Kimura vient de faire.',
      },
    ],
  },
  {
    id: 'g4-14',
    repliques: [
      { qui: 'M', jp: '｛外|そと｝を｛見|み｝て。｛明|あか｝るくなってきたよ。', fr: 'Regarde dehors. Ça s’éclaircit.' },
      { qui: 'F', jp: '｛本当|ほんとう｝だ。｛雨|あめ｝がやみそうだね。', fr: 'C’est vrai. On dirait que la pluie va s’arrêter.' },
      { qui: 'M', jp: 'ラジオによると、｛午後|ごご｝は｛晴|は｝れるそうだよ。', fr: 'D’après la radio, il fera beau cet après-midi.' },
      { qui: 'F', jp: 'よかった。じゃ、｛今|いま｝、｛傘|かさ｝を｛持|も｝ってパンを｛買|か｝ってくるね。', fr: 'Tant mieux. Bon, je prends un parapluie et je vais acheter du pain. Je reviens.' },
    ],
    questions: [
      {
        demande: 'Quel temps fait-il pendant qu’ils parlent ?',
        choix: ['Il ne pleut plus.', 'Il pleut encore.', 'Il fait déjà beau.'],
        juste: 1,
        preuves: [1, 2, 3],
        explication: 'やみそう veut dire que la pluie semble sur le point de s’arrêter : elle tombe donc encore, et la femme prend un parapluie. Le beau temps, ｛晴|は｝れるそうだ, est annoncé pour l’après-midi.',
      },
      {
        demande: 'Que va faire la femme maintenant ?',
        choix: ['Attendre l’après-midi pour sortir', 'Aller chez une amie', 'Faire une course et revenir'],
        juste: 2,
        preuves: [3],
        explication: '｛買|か｝ってくる veut dire qu’elle va acheter quelque chose puis revient. Elle dit ｛今|いま｝, « maintenant » : elle n’attend pas le beau temps.',
      },
    ],
  },
  {
    id: 'g4-15',
    repliques: [
      { qui: 'F', jp: '｛林|はやし｝さんはまだですか。', fr: 'Hayashi n’est pas encore là ?' },
      { qui: 'M', jp: '｛朝|あさ｝は｛病院|びょういん｝ですから、｛午後|ごご｝に｛来|く｝るはずです。', fr: 'Il est à l’hôpital ce matin, il devrait donc arriver cet après-midi.' },
      { qui: 'F', jp: 'でも、｛林|はやし｝さんのかばんがありますよ。', fr: 'Pourtant, son sac est là.' },
      { qui: 'M', jp: 'じゃ、もう｛来|き｝ているようですね。｛食堂|しょくどう｝にいるかもしれません。', fr: 'Alors, on dirait qu’il est déjà arrivé. Il est peut-être à la cantine.' },
    ],
    questions: [
      {
        demande: 'Au début, que pense l’homme à propos de Hayashi ?',
        choix: ['Il viendra l’après-midi.', 'Il sera absent toute la journée.', 'Il a oublié de venir.'],
        juste: 0,
        preuves: [1],
        explication: '｛午後|ごご｝に｛来|く｝るはず montre ce à quoi l’homme s’attend : Hayashi arrivera l’après-midi. L’hôpital n’occupe que sa matinée.',
      },
      {
        demande: 'Finalement, où pense-t-il que Hayashi peut être ?',
        choix: ['À l’hôpital', 'À la cantine', 'Sur la route'],
        juste: 1,
        preuves: [3],
        explication: '｛食堂|しょくどう｝にいるかもしれません : il est peut-être à la cantine. Le sac montre que Hayashi est déjà arrivé, donc il n’est plus à l’hôpital.',
      },
    ],
  },
  {
    id: 'g4-16',
    repliques: [
      { qui: 'M', jp: 'もしもし、もうレストランに｛着|つ｝いた？', fr: 'Allô, tu es déjà arrivée au restaurant ?' },
      { qui: 'F', jp: 'うん、｛着|つ｝いたばかり。｛今|いま｝、｛店|みせ｝の｛前|まえ｝だよ。', fr: 'Oui, je viens d’arriver. Je suis devant.' },
      { qui: 'M', jp: 'ごめん。｛今|いま｝から｛会社|かいしゃ｝を｛出|で｝るところなんだ。', fr: 'Pardon. Je m’apprête seulement à quitter le bureau.' },
      { qui: 'F', jp: '｛分|わ｝かった。｛寒|さむ｝いから、｛先|さき｝に｛中|なか｝に｛入|はい｝っているね。', fr: 'D’accord. Il fait froid, alors j’entre et je t’attends.' },
    ],
    questions: [
      {
        demande: 'Où est l’homme quand il téléphone ?',
        choix: ['Dans la rue', 'Devant le restaurant', 'À son travail'],
        juste: 2,
        preuves: [2],
        explication: '｛出|で｝るところ, avec ｛今|いま｝から, veut dire « être sur le point de sortir » : il est encore au bureau. C’est la femme qui est devant le restaurant.',
      },
      {
        demande: 'Que va faire la femme ?',
        choix: ['L’attendre au chaud', 'Aller le chercher', 'Rester dehors'],
        juste: 0,
        preuves: [3],
        explication: '｛先|さき｝に｛中|なか｝に｛入|はい｝っている veut dire qu’elle entre avant lui et reste à l’intérieur. Elle le fait justement parce qu’il fait froid dehors.',
      },
    ],
  },
  {
    id: 'g4-17',
    repliques: [
      { qui: 'F', jp: '｛先週|せんしゅう｝、パンを｛作|つく｝り｛始|はじ｝めました。これ、｛食|た｝べてみてください。', fr: 'J’ai commencé à faire du pain la semaine dernière. Tenez, goûtez.' },
      { qui: 'M', jp: 'おいしいですね。｛中|なか｝に｛何|なに｝か｛入|はい｝っていますか。', fr: 'C’est bon. Il y a quelque chose dedans ?' },
      { qui: 'F', jp: 'ええ。｛今日|きょう｝は、りんごを｛入|い｝れてみました。', fr: 'Oui. Aujourd’hui, j’ai essayé de mettre des pommes.' },
      { qui: 'M', jp: '｛私|わたし｝も｛作|つく｝りたいです。｛食|た｝べ｛終|お｝わったら、｛作|つく｝り｛方|かた｝を｛教|おし｝えてください。', fr: 'J’ai envie d’en faire, moi aussi. Quand on aura fini de manger, montrez-moi comment faire.' },
    ],
    questions: [
      {
        demande: 'Qu’a essayé la femme aujourd’hui ?',
        choix: ['De faire du pain pour la première fois', 'D’ajouter des pommes', 'D’utiliser moins de sucre'],
        juste: 1,
        preuves: [2],
        explication: 'りんごを｛入|い｝れてみました : elle a mis des pommes pour voir ce que cela donnerait. Ce n’est pas son premier pain, car elle a commencé la semaine dernière.',
      },
      {
        demande: 'Que demande l’homme ?',
        choix: ['De lui apprendre la recette', 'De lui en donner un autre', 'De lui dire où on l’achète'],
        juste: 0,
        preuves: [3],
        explication: '｛作|つく｝り｛方|かた｝を｛教|おし｝えてください veut dire « apprenez-moi comment le faire ». ｛食|た｝べ｛終|お｝わったら précise seulement quand : après avoir mangé.',
      },
    ],
  },
  {
    id: 'g4-18',
    repliques: [
      { qui: 'M', jp: '｛昨日|きのう｝の｛喫茶店|きっさてん｝、｛人|ひと｝が｛多|おお｝かった？', fr: 'Il y avait du monde au café, hier ?' },
      { qui: 'F', jp: 'ううん。｛日曜日|にちようび｝なのに、お｛客|きゃく｝さんは｛二人|ふたり｝しかいなかったよ。', fr: 'Non. C’était dimanche, et pourtant il n’y avait que deux clients.' },
      { qui: 'M', jp: 'コーヒーがおいしくないの？', fr: 'Le café n’est pas bon ?' },
      { qui: 'F', jp: 'コーヒーはおいしいよ。でも、ケーキは｛写真|しゃしん｝ほど｛大|おお｝きくなかった。', fr: 'Si, le café est bon. Mais le gâteau n’était pas aussi gros que sur la photo.' },
    ],
    questions: [
      {
        demande: 'Comment était l’endroit dimanche ?',
        choix: ['Complet', 'Fermé', 'Presque vide'],
        juste: 2,
        preuves: [1],
        explication: '｛二人|ふたり｝しかいなかった veut dire « il n’y avait que deux personnes ». のに marque la surprise : un dimanche, on s’attendrait à plus de monde.',
      },
      {
        demande: 'Qu’est-ce qui a déçu la femme ?',
        choix: ['Le goût du café', 'La taille du gâteau', 'Le prix'],
        juste: 1,
        preuves: [3],
        explication: '｛写真|しゃしん｝ほど｛大|おお｝きくなかった : le gâteau était moins gros que sur la photo. Elle précise que le café, lui, est bon.',
      },
    ],
  },
  {
    id: 'g4-19',
    repliques: [
      { qui: 'F', jp: '｛引|ひ｝っ｛越|こ｝しの｛荷物|にもつ｝、｛重|おも｝そうですね。｛運|はこ｝びましょうか。', fr: 'Vos affaires de déménagement ont l’air lourdes. Je les porte ?' },
      { qui: 'M', jp: 'ありがとうございます。でも、｛兄|あに｝が｛運|はこ｝んでくれるので、｛大丈夫|だいじょうぶ｝です。', fr: 'Merci. Mais mon grand frère va s’en charger, ça ira.' },
      { qui: 'F', jp: 'ほかに｛何|なに｝か｛手伝|てつだ｝いましょうか。', fr: 'Je peux vous aider pour autre chose ?' },
      { qui: 'M', jp: 'すみませんが、このかぎを｛山田|やまだ｝さんに｛渡|わた｝していただけませんか。', fr: 'Excusez-moi, mais pourriez-vous remettre cette clé à Yamada ?' },
    ],
    questions: [
      {
        demande: 'Qui va porter les affaires ?',
        choix: ['Le frère de l’homme', 'La femme', 'Yamada'],
        juste: 0,
        preuves: [1],
        explication: '｛兄|あに｝が｛運|はこ｝んでくれる : c’est son grand frère qui rend ce service. La femme l’a proposé, mais でも et ｛大丈夫|だいじょうぶ｝です refusent poliment son aide.',
      },
      {
        demande: 'Que demande l’homme à la femme ?',
        choix: ['De garder une clé chez elle', 'De fermer la porte à clé', 'De donner une clé à quelqu’un'],
        juste: 2,
        preuves: [3],
        explication: '｛渡|わた｝していただけませんか est une demande très polie : « pourriez-vous remettre… ». に marque Yamada, la personne qui doit recevoir la clé.',
      },
    ],
  },
  {
    id: 'g4-20',
    repliques: [
      { qui: 'F', jp: '｛元気|げんき｝がないね。どうしたの？', fr: 'Tu n’as pas l’air en forme. Qu’est-ce qui t’arrive ?' },
      { qui: 'M', jp: '｛昨日|きのう｝、｛駅|えき｝でさいふを｛取|と｝られたんだ。', fr: 'Hier, on m’a volé mon portefeuille à la gare.' },
      { qui: 'F', jp: 'それは｛大変|たいへん｝だったね。よく｛眠|ねむ｝れた？', fr: 'Ça a dû être dur. Tu as bien dormi ?' },
      { qui: 'M', jp: 'ううん。｛疲|つか｝れて、｛電気|でんき｝をつけたまま｛寝|ね｝てしまったんだ。', fr: 'Non. J’étais épuisé et je me suis endormi sans éteindre la lumière.' },
    ],
    questions: [
      {
        demande: 'Qu’est-il arrivé à l’homme à la gare ?',
        choix: ['Il a perdu son billet.', 'On lui a pris son portefeuille.', 'Il a trouvé un portefeuille.'],
        juste: 1,
        preuves: [1],
        explication: '｛取|と｝られた est au passif : quelqu’un lui a pris son portefeuille, et il l’a subi. L’objet en question est さいふ, le portefeuille, pas un billet.',
      },
      {
        demande: 'Dans quelles conditions l’homme s’est-il endormi ?',
        choix: ['Avec la lumière allumée', 'Avec la fenêtre ouverte', 'Tout habillé'],
        juste: 0,
        preuves: [3],
        explication: '｛電気|でんき｝をつけたまま｛寝|ね｝る veut dire « dormir en laissant la lumière allumée ». Il ne parle ni de la fenêtre ni de ses vêtements.',
      },
    ],
  },
  {
    id: 'g4-21',
    repliques: [
      { qui: 'M', jp: '｛子|こ｝どものとき、｛毎朝|まいあさ｝、｛父|ちち｝に｛走|はし｝らされました。', fr: 'Quand j’étais petit, mon père m’obligeait à courir tous les matins.' },
      { qui: 'F', jp: '｛私|わたし｝の｛母|はは｝は、テレビを｛見|み｝させてくれませんでした。', fr: 'Moi, ma mère ne me laissait pas regarder la télévision.' },
      { qui: 'M', jp: 'じゃ、｛家|いえ｝で｛勉強|べんきょう｝していたんですか。', fr: 'Alors, vous étudiiez à la maison ?' },
      { qui: 'F', jp: 'いいえ。「｛外|そと｝で｛遊|あそ｝びなさい」とよく｛言|い｝われました。', fr: 'Non. Elle me disait souvent : « Va jouer dehors. »' },
    ],
    questions: [
      {
        demande: 'Que devait faire l’homme tous les matins ?',
        choix: ['Étudier', 'Aider son père', 'Courir'],
        juste: 2,
        preuves: [0],
        explication: '｛走|はし｝らされました veut dire « on m’a fait courir, on m’y a obligé ». に marque le père, celui qui l’obligeait. L’homme ne l’aidait pas.',
      },
      {
        demande: 'Quelle consigne sa mère lui répétait-elle ?',
        choix: ['Va jouer dehors.', 'Étudie davantage.', 'Regarde un peu moins la télévision.'],
        juste: 0,
        preuves: [1, 3],
        explication: '｛外|そと｝で｛遊|あそ｝びなさい est une consigne : « va jouer dehors ». La femme répond いいえ pour les études. Quant à la télévision, ｛見|み｝させてくれませんでした dit qu’elle ne pouvait pas la regarder du tout.',
      },
    ],
  },
  {
    id: 'g4-22',
    repliques: [
      { qui: 'F', jp: '｛来週|らいしゅう｝、｛三日間|みっかかん｝｛大阪|おおさか｝に｛行|い｝くの。その｛間|あいだ｝、｛犬|いぬ｝の｛世話|せわ｝をしてほしいんだけど。', fr: 'La semaine prochaine, je vais trois jours à Osaka. Je voudrais que tu t’occupes de mon chien pendant ce temps.' },
      { qui: 'M', jp: 'いいよ。｛散歩|さんぽ｝は｛朝|あさ｝も｛夜|よる｝も｛行|い｝く？', fr: 'D’accord. Je le promène matin et soir ?' },
      { qui: 'F', jp: '｛夜|よる｝だけでいいよ。でも、お｛菓子|かし｝はあげないでほしいの。', fr: 'Le soir seulement, ça suffit. Mais je voudrais que tu ne lui donnes pas de friandises.' },
      { qui: 'M', jp: '｛分|わ｝かった。｛食|た｝べたがっても、あげないよ。', fr: 'Compris. Même s’il en réclame, je ne lui en donnerai pas.' },
    ],
    questions: [
      {
        demande: 'Quand l’homme doit-il promener le chien ?',
        choix: ['Le matin et le soir', 'Le soir', 'Le matin'],
        juste: 1,
        preuves: [1, 2],
        explication: '｛夜|よる｝だけでいい veut dire « le soir seulement, ça suffit ». Matin et soir, c’était la question de l’homme, pas la réponse.',
      },
      {
        demande: 'Qu’est-ce que la femme ne veut pas ?',
        choix: ['Qu’il laisse le chien seul', 'Qu’il emmène le chien en voyage', 'Qu’il donne des friandises au chien'],
        juste: 2,
        preuves: [2, 3],
        explication: 'あげないでほしい veut dire « je voudrais que tu n’en donnes pas ». L’homme le confirme avec あげないよ, même si le chien en a envie : ｛食|た｝べたがっても.',
      },
    ],
  },
  {
    id: 'g4-23',
    repliques: [
      { qui: 'M', jp: 'こんにちは。', fr: 'Bonjour.' },
      { qui: 'F', jp: '｛林|はやし｝と｛申|もう｝します。｛山本|やまもと｝｛先生|せんせい｝はいらっしゃいますか。', fr: 'Je m’appelle Hayashi. Est-ce que le professeur Yamamoto est là ?' },
      { qui: 'M', jp: '｛先生|せんせい｝は｛図書館|としょかん｝にいらっしゃいます。｛三時|さんじ｝ごろお｛戻|もど｝りになります。', fr: 'Le professeur est à la bibliothèque. Il reviendra vers trois heures.' },
      { qui: 'F', jp: 'そうですか。じゃ、｛三時|さんじ｝にまたうかがいます。', fr: 'Je vois. Alors, je repasserai à trois heures.' },
    ],
    questions: [
      {
        demande: 'Où est le professeur en ce moment ?',
        choix: ['À la bibliothèque', 'Dans son bureau', 'Chez lui'],
        juste: 0,
        preuves: [2],
        explication: '｛図書館|としょかん｝にいらっしゃいます : いらっしゃる est ici la forme respectueuse de いる, « être là ». お｛戻|もど｝りになります annonce son retour vers trois heures, pas un départ chez lui.',
      },
      {
        demande: 'Que va faire Hayashi ?',
        choix: ['Attendre sur place', 'Revenir plus tard', 'Téléphoner plus tard'],
        juste: 1,
        preuves: [3],
        explication: 'またうかがいます veut dire « je repasserai ». うかがう est ici la forme humble de « rendre visite ». Elle ne propose ni d’attendre ni de téléphoner.',
      },
    ],
  },
] satisfies EvaluationOrale[]
