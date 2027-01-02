import type { EvaluationOrale } from './types.ts'

export default [
  {
    id: 'g5-15',
    repliques: [
      { qui: 'M', jp: 'はじめまして。｛森|もり｝です。｛高校|こうこう｝の｛先生|せんせい｝です。', fr: 'Enchanté, je m’appelle Mori. Je suis professeur de lycée.' },
      { qui: 'F', jp: 'はじめまして。リサです。｛私|わたし｝は｛先生|せんせい｝じゃありません。｛医者|いしゃ｝です。', fr: 'Enchantée, Lisa. Moi, je ne suis pas professeur. Je suis médecin.' },
      { qui: 'M', jp: 'そうですか。それはフランス｛語|ご｝の｛本|ほん｝ですね。', fr: 'Ah bon. C’est un livre en français, n’est-ce pas ?' },
      { qui: 'F', jp: 'ええ。でも、｛私|わたし｝のじゃありません。｛友|とも｝だちの｛本|ほん｝ですよ。', fr: 'Oui. Mais ce n’est pas le mien. C’est le livre d’un ami.' },
    ],
    questions: [
      {
        demande: 'Quel est le métier de Lisa ?',
        choix: ['Elle enseigne au lycée.', 'Elle vend des livres.', 'Elle est médecin.'],
        juste: 2,
        preuves: [1],
        explication: 'Lisa dit ｛医者|いしゃ｝です. Juste avant, ｛先生|せんせい｝じゃありません écarte le métier de professeur, qui est celui de Mori.',
      },
      {
        demande: 'À qui est le livre dont ils parlent ?',
        choix: ['À un ami de Lisa.', 'À Lisa.', 'À une élève de Mori.'],
        juste: 0,
        preuves: [3],
        explication: '｛友|とも｝だちの｛本|ほん｝ veut dire « le livre d’un ami ». Lisa précise que ce n’est pas le sien : ｛私|わたし｝のじゃありません.',
      },
    ],
  },
  {
    id: 'g5-16',
    repliques: [
      { qui: 'F', jp: 'すみません。このかぎは｛森|もり｝さんのですか。', fr: 'Excusez-moi. Cette clé est à vous, Mori ?' },
      { qui: 'M', jp: 'いいえ、｛私|わたし｝のはこれです。それは｛山田|やまだ｝さんのです。', fr: 'Non, la mienne, c’est celle-ci. Celle que vous avez est à Yamada.' },
      { qui: 'F', jp: '｛山田|やまだ｝さんはどの｛人|ひと｝ですか。', fr: 'Yamada, c’est quelle personne ?' },
      { qui: 'M', jp: 'あの｛白|しろ｝いぼうしの｛人|ひと｝が｛山田|やまだ｝さんです。', fr: 'C’est la personne au chapeau blanc, là-bas.' },
    ],
    questions: [
      {
        demande: 'À qui est la clé que tient la femme ?',
        choix: ['À Mori.', 'À Yamada.', 'À elle.'],
        juste: 1,
        preuves: [0, 1],
        explication: 'それ désigne la clé qui est près de la femme, et ｛山田|やまだ｝さんの donne son propriétaire. Mori a déjà la sienne : ｛私|わたし｝のはこれです.',
      },
      {
        demande: 'Comment reconnaître la personne que montre l’homme ?',
        choix: ['Elle a un sac blanc.', 'Elle a un chapeau noir.', 'Elle a un chapeau blanc.'],
        juste: 2,
        preuves: [3],
        explication: 'あの montre quelqu’un au loin, et ｛白|しろ｝いぼうし veut dire « chapeau blanc ». Ni un sac ni la couleur noire ne sont cités.',
      },
    ],
  },
  {
    id: 'g5-17',
    repliques: [
      { qui: 'F', jp: '｛昨日|きのう｝はどこへ｛行|い｝きましたか。', fr: 'Où êtes-vous allé hier ?' },
      { qui: 'M', jp: '｛兄|あに｝と｛図書館|としょかん｝へ｛行|い｝きました。でも、｛本|ほん｝は｛借|か｝りませんでした。', fr: 'Je suis allé à la bibliothèque avec mon grand frère. Mais je n’ai pas emprunté de livre.' },
      { qui: 'F', jp: '｛私|わたし｝は｛家|いえ｝で｛料理|りょうり｝をしました。｛今日|きょう｝は｛母|はは｝と｛町|まち｝へ｛行|い｝きます。', fr: 'Moi, j’ai cuisiné à la maison. Aujourd’hui, je vais en ville avec ma mère.' },
      { qui: 'M', jp: 'いいですね。｛私|わたし｝は｛今日|きょう｝、｛家|いえ｝で｛勉強|べんきょう｝します。', fr: 'C’est bien. Moi, aujourd’hui, j’étudie à la maison.' },
    ],
    questions: [
      {
        demande: 'Qu’a fait l’homme à la bibliothèque hier ?',
        choix: ['Il y est allé seul pour étudier.', 'Il est reparti sans emprunter de livre.', 'Il a emprunté un livre avec son frère.'],
        juste: 1,
        preuves: [1],
        explication: '｛借|か｝りませんでした est une négation au passé : il n’a rien emprunté. Il n’était pas seul, car ｛兄|あに｝と veut dire « avec mon grand frère ».',
      },
      {
        demande: 'Qu’est-ce que la femme a prévu aujourd’hui ?',
        choix: ['Sortir en ville avec sa mère.', 'Cuisiner à la maison avec sa mère.', 'Étudier à la maison.'],
        juste: 0,
        preuves: [2],
        explication: '｛今日|きょう｝は｛母|はは｝と｛町|まち｝へ｛行|い｝きます donne son programme du jour. La cuisine, c’était hier : しました est au passé. C’est l’homme qui étudie aujourd’hui.',
      },
    ],
  },
  {
    id: 'g5-1',
    repliques: [
      { qui: 'M', jp: '｛学校|がっこう｝へは｛自転車|じてんしゃ｝で｛行|い｝きますか。', fr: 'Vous allez à l’école à vélo ?' },
      { qui: 'F', jp: 'はい。でも、｛雨|あめ｝の｛日|ひ｝はバスで｛行|い｝きます。', fr: 'Oui. Mais les jours de pluie, j’y vais en bus.' },
      { qui: 'M', jp: '｛夜|よる｝はどこで｛勉強|べんきょう｝しますか。', fr: 'Le soir, où étudiez-vous ?' },
      { qui: 'F', jp: '｛図書館|としょかん｝で｛勉強|べんきょう｝します。｛八時|はちじ｝に｛家|いえ｝へ｛帰|かえ｝ります。', fr: 'À la bibliothèque. Je rentre à la maison à huit heures.' },
    ],
    questions: [
      {
        demande: 'Comment la femme va-t-elle à l’école quand il pleut ?',
        choix: ['En bus.', 'À vélo.', 'À pied.'],
        juste: 0,
        preuves: [1],
        explication: '｛雨|あめ｝の｛日|ひ｝ veut dire « les jours de pluie », et で suit le moyen de transport : バスで. Le vélo, c’est pour les autres jours.',
      },
      {
        demande: 'Que fait-elle à huit heures du soir ?',
        choix: ['Elle part à la bibliothèque.', 'Elle commence à étudier.', 'Elle rentre chez elle.'],
        juste: 2,
        preuves: [2, 3],
        explication: 'に suit l’heure précise : ｛八時|はちじ｝に｛家|いえ｝へ｛帰|かえ｝ります. Elle étudie à la bibliothèque avant de rentrer.',
      },
    ],
  },
  {
    id: 'g5-2',
    repliques: [
      { qui: 'F', jp: 'はじめまして。アナです。スペインから｛来|き｝ました。', fr: 'Enchantée, je m’appelle Ana. Je viens d’Espagne.' },
      { qui: 'M', jp: '｛林|はやし｝です。アナさんは｛料理|りょうり｝が｛好|す｝きですか。', fr: 'Je m’appelle Hayashi. Vous aimez cuisiner, Ana ?' },
      { qui: 'F', jp: 'はい。でも、｛下手|へた｝です。｛弟|おとうと｝は｛料理|りょうり｝が｛上手|じょうず｝です。', fr: 'Oui, mais je cuisine mal. Mon petit frère, lui, cuisine bien.' },
      { qui: 'M', jp: '｛私|わたし｝も｛下手|へた｝です。でも、スペインの｛映画|えいが｝が｛好|す｝きです。', fr: 'Moi aussi, je cuisine mal. Mais j’aime les films espagnols.' },
    ],
    questions: [
      {
        demande: 'Qui cuisine bien ?',
        choix: ['Ana.', 'Hayashi.', 'Le petit frère d’Ana.'],
        juste: 2,
        preuves: [2, 3],
        explication: '｛弟|おとうと｝は｛料理|りょうり｝が｛上手|じょうず｝です désigne le petit frère. Ana se dit ｛下手|へた｝, et Hayashi ajoute ｛私|わたし｝も, « moi aussi ».',
      },
      {
        demande: 'Qu’est-ce que Hayashi dit aimer ?',
        choix: ['La musique espagnole.', 'Les films espagnols.', 'Les plats espagnols.'],
        juste: 1,
        preuves: [3],
        explication: 'Ce qui lui plaît se trouve juste avant が｛好|す｝きです : スペインの｛映画|えいが｝, les films espagnols. Il parle de cuisine seulement pour dire qu’il la fait mal.',
      },
    ],
  },
  {
    id: 'g5-3',
    repliques: [
      { qui: 'F', jp: 'すみません。この｛近|ちか｝くに｛銀行|ぎんこう｝がありますか。', fr: 'Excusez-moi, il y a une banque près d’ici ?' },
      { qui: 'M', jp: 'はい、｛公園|こうえん｝の｛隣|となり｝にあります。でも、｛今日|きょう｝は｛休|やす｝みです。', fr: 'Oui, à côté du parc. Mais elle est fermée aujourd’hui.' },
      { qui: 'F', jp: 'そうですか。｛図書館|としょかん｝は｛何時|なんじ｝からですか。', fr: 'Ah bon. Et la bibliothèque ouvre à quelle heure ?' },
      { qui: 'M', jp: '｛十時|じゅうじ｝から｛七時|しちじ｝までです。｛英語|えいご｝の｛本|ほん｝や｛雑誌|ざっし｝などがありますよ。', fr: 'Elle est ouverte de dix heures à sept heures. Il y a des livres en anglais, des magazines, etc.' },
    ],
    questions: [
      {
        demande: 'Où se trouve la banque ?',
        choix: ['Dans le parc.', 'À côté du parc.', 'À côté de la gare.'],
        juste: 1,
        preuves: [1],
        explication: '｛公園|こうえん｝の｛隣|となり｝にあります veut dire « elle se trouve à côté du parc ». « Dans le parc » se dirait ｛公園|こうえん｝の｛中|なか｝に.',
      },
      {
        demande: 'À quelle heure ferme la bibliothèque ?',
        choix: ['À sept heures.', 'À dix heures.', 'À huit heures.'],
        juste: 0,
        preuves: [3],
        explication: 'まで suit l’heure de fin : ｛七時|しちじ｝まで. から suit l’heure d’ouverture, ｛十時|じゅうじ｝, donc dix heures est le début.',
      },
    ],
  },
  {
    id: 'g5-4',
    repliques: [
      { qui: 'M', jp: '｛昨日|きのう｝のレストランはどうでしたか。', fr: 'C’était comment, le restaurant d’hier ?' },
      { qui: 'F', jp: '｛料理|りょうり｝はおいしかったです。でも、｛安|やす｝くなかったです。', fr: 'C’était bon. Mais ce n’était pas bon marché.' },
      { qui: 'M', jp: '｛店|みせ｝は｛静|しず｝かでしたか。', fr: 'L’endroit était calme ?' },
      { qui: 'F', jp: 'いいえ、｛静|しず｝かじゃなかったです。でも、｛店|みせ｝の｛人|ひと｝はとても｛親切|しんせつ｝でした。', fr: 'Non, il n’était pas calme. Mais le personnel était très gentil.' },
    ],
    questions: [
      {
        demande: 'Que pense la femme du repas ?',
        choix: ['Il était bon et pas cher.', 'Il était mauvais et cher.', 'Il était bon, mais assez cher.'],
        juste: 2,
        preuves: [1],
        explication: 'おいしかった est un passé positif : c’était bon. ｛安|やす｝くなかった est un passé négatif : ce n’était pas bon marché.',
      },
      {
        demande: 'Que dit-elle de positif sur le restaurant ?',
        choix: ['Le calme de la salle.', 'La gentillesse du personnel.', 'La décoration de la salle.'],
        juste: 1,
        preuves: [3],
        explication: '｛店|みせ｝の｛人|ひと｝はとても｛親切|しんせつ｝でした signifie « le personnel était très aimable ». ｛静|しず｝かじゃなかった écarte le calme, et elle ne dit rien de la décoration.',
      },
    ],
  },
  {
    id: 'g5-5',
    repliques: [
      { qui: 'F', jp: '｛父|ちち｝にプレゼントを｛買|か｝います。｛時計|とけい｝とかばんと、どちらがいいですか。', fr: 'J’achète un cadeau pour mon père. Une montre ou un sac, qu’est-ce qui est le mieux ?' },
      { qui: 'M', jp: 'お｛父|とう｝さんはどちらが｛好|す｝きですか。', fr: 'Votre père, il préfère lequel des deux ?' },
      { qui: 'F', jp: '｛時計|とけい｝より、かばんのほうが｛好|す｝きです。', fr: 'Il préfère les sacs aux montres.' },
      { qui: 'M', jp: 'じゃ、この｛黒|くろ｝いのはどうですか。｛赤|あか｝いのより｛高|たか｝いですが、いちばん｛軽|かる｝いです。', fr: 'Alors, que dites-vous de ce noir ? Il est plus cher que le rouge, mais c’est le plus léger.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce que le père préfère ?',
        choix: ['Les sacs.', 'Les montres.', 'Les deux autant.'],
        juste: 0,
        preuves: [2],
        explication: 'のほうが suit ce que l’on préfère : かばんのほうが｛好|す｝きです. より suit ce qui plaît moins, ici ｛時計|とけい｝.',
      },
      {
        demande: 'Quel avantage présente l’article noir ?',
        choix: ['C’est le moins cher.', 'C’est le plus grand.', 'C’est le plus léger.'],
        juste: 2,
        preuves: [3],
        explication: 'いちばん｛軽|かる｝い veut dire « le plus léger ». Il n’est pas le moins cher, car ｛赤|あか｝いのより｛高|たか｝い dit qu’il coûte plus que le rouge.',
      },
    ],
  },
  {
    id: 'g5-18',
    repliques: [
      { qui: 'F', jp: '｛先生|せんせい｝、「｛休|やす｝みます」が｛分|わ｝かりません。', fr: 'Monsieur, je ne comprends pas « yasumimasu ».' },
      { qui: 'M', jp: 'じゃ、｛辞書|じしょ｝で「｛休|やす｝む」を｛見|み｝てください。', fr: 'Alors, regardez « yasumu » dans le dictionnaire.' },
      { qui: 'F', jp: 'あ、ありました。ノートに｛書|か｝きますか。', fr: 'Ah, je l’ai trouvé. Je l’écris dans mon cahier ?' },
      { qui: 'M', jp: 'いいえ、｛今|いま｝は｛三回|さんかい｝｛読|よ｝んでください。あとでノートに｛書|か｝いてください。', fr: 'Non, pour l’instant, lisez-le trois fois. Vous l’écrirez ensuite dans votre cahier.' },
    ],
    questions: [
      {
        demande: 'Comment le professeur aide-t-il d’abord son élève ?',
        choix: ['Il lui traduit le mot.', 'Il lui fait ouvrir le dictionnaire.', 'Il écrit la réponse au tableau pour elle.'],
        juste: 1,
        preuves: [1],
        explication: 'Avec ｛辞書|じしょ｝で「｛休|やす｝む」を｛見|み｝てください, le professeur lui indique la forme à chercher dans le dictionnaire. Il la laisse trouver la traduction.',
      },
      {
        demande: 'À la fin, que doit-elle faire tout de suite ?',
        choix: ['Lire le mot trois fois.', 'Écrire le mot trois fois.', 'Se reposer un moment.'],
        juste: 0,
        preuves: [3],
        explication: '｛三回|さんかい｝｛読|よ｝んでください demande de lire trois fois. あとで indique que l’élève écrira le mot plus tard. ｛休|やす｝む, « se reposer », est seulement le mot étudié.',
      },
    ],
  },
  {
    id: 'g5-6',
    repliques: [
      { qui: 'F', jp: 'この｛台所|だいどころ｝は｛古|ふる｝くて、｛暗|くら｝いですね。', fr: 'Cette cuisine est vieille et sombre.' },
      { qui: 'M', jp: 'ええ。でも、｛来週|らいしゅう｝、｛新|あたら｝しくなります。', fr: 'Oui. Mais la semaine prochaine, elle sera refaite à neuf.' },
      { qui: 'F', jp: 'いいですね。｛外|そと｝は｛静|しず｝かですか。', fr: 'C’est bien. Et dehors, c’est calme ?' },
      { qui: 'M', jp: '｛前|まえ｝は｛静|しず｝かでしたが、｛店|みせ｝が｛多|おお｝くなって、にぎやかになりました。', fr: 'Avant, c’était calme, mais il y a maintenant plus de magasins et c’est devenu animé.' },
    ],
    questions: [
      {
        demande: 'Que va-t-il se passer la semaine prochaine ?',
        choix: ['Le loyer va baisser.', 'Un nouveau magasin va ouvrir.', 'La cuisine va être refaite.'],
        juste: 2,
        preuves: [0, 1, 3],
        explication: '｛新|あたら｝しくなります annonce un changement à venir, et la conversation porte sur ｛台所|だいどころ｝, la cuisine. Les magasins, eux, sont déjà là : なりました est au passé.',
      },
      {
        demande: 'Comment le quartier a-t-il changé ?',
        choix: ['Il est devenu plus animé.', 'Il est devenu plus calme.', 'Il est devenu plus sombre.'],
        juste: 0,
        preuves: [3],
        explication: 'にぎやかになりました veut dire « c’est devenu animé ». Le calme, c’était avant : ｛前|まえ｝は｛静|しず｝かでした.',
      },
    ],
  },
  {
    id: 'g5-7',
    repliques: [
      { qui: 'M', jp: '｛日曜日|にちようび｝、｛海|うみ｝へ｛泳|およ｝ぎに｛行|い｝きませんか。', fr: 'Dimanche, ça te dit d’aller nager à la mer ?' },
      { qui: 'F', jp: '｛泳|およ｝ぎたくないです。でも、｛海|うみ｝の｛写真|しゃしん｝を｛撮|と｝りたいです。', fr: 'Je n’ai pas envie de nager. Mais j’aimerais prendre des photos de la mer.' },
      { qui: 'M', jp: 'じゃ、｛写真|しゃしん｝を｛撮|と｝りに｛行|い｝きましょう。｛十時|じゅうじ｝に｛会|あ｝いましょうか。', fr: 'Alors, allons prendre des photos. On se retrouve à dix heures ?' },
      { qui: 'F', jp: 'すみません、｛十時|じゅうじ｝は｛早|はや｝いです。｛十一時|じゅういちじ｝に｛会|あ｝いませんか。', fr: 'Désolée, dix heures, c’est tôt. Et si on se retrouvait à onze heures ?' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce que la femme a envie de faire dimanche ?',
        choix: ['Nager dans la mer.', 'Photographier la mer.', 'Se reposer à la maison.'],
        juste: 1,
        preuves: [1],
        explication: '｛撮|と｝りたい exprime l’envie de prendre des photos. ｛泳|およ｝ぎたくない dit au contraire qu’elle n’a pas envie de nager, comme l’homme le proposait.',
      },
      {
        demande: 'Quelle heure de rendez-vous propose-t-elle ?',
        choix: ['Dix heures.', 'Douze heures.', 'Onze heures.'],
        juste: 2,
        preuves: [3],
        explication: '｛十一時|じゅういちじ｝に｛会|あ｝いませんか est sa proposition. Dix heures est celle de l’homme, et elle la trouve trop matinale : ｛早|はや｝いです.',
      },
    ],
  },
  {
    id: 'g5-19',
    repliques: [
      { qui: 'F', jp: '｛昨日|きのう｝、テレビで｛映画|えいが｝を｛見|み｝た？', fr: 'T’as regardé le film à la télé, hier ?' },
      { qui: 'M', jp: 'ううん、｛見|み｝なかった。｛早|はや｝く｛寝|ね｝た。', fr: 'Non, je l’ai pas regardé. Je me suis couché tôt.' },
      { qui: 'F', jp: 'そう。｛今晩|こんばん｝、いっしょにご｛飯|はん｝を｛食|た｝べる？', fr: 'Ah. On mange ensemble, ce soir ?' },
      { qui: 'M', jp: 'ごめん、｛今晩|こんばん｝は｛友|とも｝だちに｛会|あ｝う。でも、｛明日|あした｝は｛仕事|しごと｝がない。', fr: 'Désolé, ce soir, je vois un ami. Mais demain, je travaille pas.' },
    ],
    questions: [
      {
        demande: 'Qu’a fait l’homme hier soir ?',
        choix: ['Il s’est couché tôt.', 'Il a regardé un film.', 'Il a dîné avec un ami.'],
        juste: 0,
        preuves: [1],
        explication: '｛寝|ね｝た est au passé : il s’est couché. ｛見|み｝なかった dit qu’il n’a pas regardé le film. Son ami, il le voit ce soir.',
      },
      {
        demande: 'Que dit-il à propos de demain ?',
        choix: ['Il voit un ami.', 'Il ne travaille pas.', 'Il finit le travail tard.'],
        juste: 1,
        preuves: [3],
        explication: '｛仕事|しごと｝がない veut dire qu’il n’a pas de travail ce jour-là. L’ami, c’est pour ce soir : ｛今晩|こんばん｝.',
      },
    ],
  },
  {
    id: 'g5-8',
    repliques: [
      { qui: 'M', jp: '｛先生|せんせい｝、｛昨日|きのう｝から｛頭|あたま｝が｛痛|いた｝いです。', fr: 'Docteur, j’ai mal à la tête depuis hier.' },
      { qui: 'F', jp: 'じゃ、この｛薬|くすり｝を｛寝|ね｝る｛前|まえ｝に｛飲|の｝んでください。', fr: 'Alors, prenez ce médicament avant de dormir.' },
      { qui: 'M', jp: 'はい。お｛風呂|ふろ｝は｛大丈夫|だいじょうぶ｝ですか。', fr: 'D’accord. Et pour le bain, ça va ?' },
      { qui: 'F', jp: '｛今日|きょう｝は｛入|はい｝らないでください。それから、｛水|みず｝をたくさん｛飲|の｝んでください。', fr: 'N’en prenez pas aujourd’hui. Et buvez beaucoup d’eau.' },
    ],
    questions: [
      {
        demande: 'Quand l’homme doit-il prendre le médicament ?',
        choix: ['Après le dîner.', 'Le matin, au réveil.', 'Avant de dormir.'],
        juste: 2,
        preuves: [1],
        explication: '｛寝|ね｝る｛前|まえ｝に veut dire « avant de dormir ». La médecin ne parle ni du dîner ni du matin.',
      },
      {
        demande: 'Que doit-il éviter aujourd’hui ?',
        choix: ['De boire trop d’eau.', 'De prendre un bain.', 'De sortir de chez lui.'],
        juste: 1,
        preuves: [2, 3],
        explication: '｛入|はい｝らないでください interdit le bain dont il vient de parler. Pour l’eau, c’est l’inverse : たくさん｛飲|の｝んでください demande d’en boire beaucoup.',
      },
    ],
  },
  {
    id: 'g5-9',
    repliques: [
      { qui: 'F', jp: 'もしもし、｛今|いま｝、どこですか。', fr: 'Allô, tu es où, là ?' },
      { qui: 'M', jp: 'まだ｛家|いえ｝です。｛朝|あさ｝ご｛飯|はん｝を｛食|た｝べています。', fr: 'Encore à la maison. Je suis en train de prendre mon petit déjeuner.' },
      { qui: 'F', jp: 'えっ、｛私|わたし｝はもう｛駅|えき｝に｛着|つ｝きましたよ。｛切符|きっぷ｝は｛買|か｝いましたか。', fr: 'Quoi ? Moi, je suis déjà arrivée à la gare. Tu as acheté les billets ?' },
      { qui: 'M', jp: 'すみません、まだ｛買|か｝っていません。すぐ｛行|い｝きます。', fr: 'Désolé, je ne les ai pas encore achetés. J’arrive tout de suite.' },
    ],
    questions: [
      {
        demande: 'Que fait l’homme au moment de l’appel ?',
        choix: ['Il attend à la gare.', 'Il mange chez lui.', 'Il marche vers la gare.'],
        juste: 1,
        preuves: [1],
        explication: '｛食|た｝べています montre une action en cours, et まだ｛家|いえ｝です dit qu’il est encore chez lui. C’est la femme qui est à la gare.',
      },
      {
        demande: 'Que sait-on des billets ?',
        choix: ['L’homme doit encore les acheter.', 'La femme vient de les acheter.', 'L’homme les a oubliés chez lui.'],
        juste: 0,
        preuves: [2, 3],
        explication: 'まだ｛買|か｝っていません veut dire « je ne les ai pas encore achetés ». Il ne peut donc pas les avoir oubliés, et la femme lui pose justement la question.',
      },
    ],
  },
  {
    id: 'g5-10',
    repliques: [
      { qui: 'M', jp: '｛授業|じゅぎょう｝は｛九時|くじ｝からですよ。もう｛九時|くじ｝｛二十分|にじゅっぷん｝です。', fr: 'Le cours commence à neuf heures. Il est déjà neuf heures vingt.' },
      { qui: 'F', jp: 'すみません。｛雪|ゆき｝が｛降|ふ｝りましたから、バスが｛遅|おく｝れました。', fr: 'Excusez-moi. Il a neigé, alors le bus a eu du retard.' },
      { qui: 'M', jp: 'そうですか。｛朝|あさ｝ご｛飯|はん｝は｛食|た｝べましたか。', fr: 'Je vois. Vous avez pris votre petit déjeuner ?' },
      { qui: 'F', jp: 'パンを｛買|か｝いましたけど、まだ｛食|た｝べていません。', fr: 'J’ai acheté du pain, mais je ne l’ai pas encore mangé.' },
    ],
    questions: [
      {
        demande: 'Pourquoi la femme est-elle arrivée en retard ?',
        choix: ['Elle s’est levée trop tard.', 'Elle s’est trompée de bus.', 'La neige a retardé son bus.'],
        juste: 2,
        preuves: [1],
        explication: 'から suit la raison : ｛雪|ゆき｝が｛降|ふ｝りましたから, « parce qu’il a neigé ». Elle a pris le bon bus, mais il a eu du retard.',
      },
      {
        demande: 'Que sait-on de son petit déjeuner ?',
        choix: ['Elle l’a acheté, mais pas encore mangé.', 'Elle l’a mangé avant de partir de chez elle.', 'Elle n’a pas eu le temps de l’acheter.'],
        juste: 0,
        preuves: [2, 3],
        explication: 'けど veut dire « mais ». Elle a acheté du pain, ｛買|か｝いました, et まだ｛食|た｝べていません précise qu’elle ne l’a pas encore mangé.',
      },
    ],
  },
  {
    id: 'g5-11',
    repliques: [
      { qui: 'F', jp: '｛子|こ｝どものとき、｛冬休|ふゆやす｝みに｛何|なに｝をしましたか。', fr: 'Enfant, tu faisais quoi pendant les vacances d’hiver ?' },
      { qui: 'M', jp: '｛祖父|そふ｝の｛家|いえ｝で、｛雪|ゆき｝で｛遊|あそ｝んだり、｛犬|いぬ｝と｛走|はし｝ったりしました。', fr: 'Chez mon grand-père, je jouais dans la neige, je courais avec le chien…' },
      { qui: 'F', jp: '｛寒|さむ｝いときは、｛何|なに｝をしましたか。', fr: 'Et quand il faisait froid, tu faisais quoi ?' },
      { qui: 'M', jp: 'お｛茶|ちゃ｝を｛飲|の｝んだり、｛古|ふる｝い｛写真|しゃしん｝を｛見|み｝たりしました。', fr: 'Je buvais du thé, je regardais de vieilles photos…' },
    ],
    questions: [
      {
        demande: 'Où l’homme passait-il ses vacances d’hiver ?',
        choix: ['Chez son grand-père.', 'Chez un ami.', 'Dans un hôtel.'],
        juste: 0,
        preuves: [0, 1],
        explication: '｛祖父|そふ｝の｛家|いえ｝ veut dire « la maison de mon grand-père ». Il ne parle ni d’un ami ni d’un hôtel.',
      },
      {
        demande: 'Que faisait-il quand il avait froid ?',
        choix: ['Il courait avec le chien.', 'Il regardait des photos.', 'Il lisait de vieux livres.'],
        juste: 1,
        preuves: [2, 3],
        explication: '｛寒|さむ｝いとき pose la question des moments de froid. La réponse cite deux exemples avec たり : boire du thé et regarder de vieilles photos. Le chien fait partie de la réponse précédente.',
      },
    ],
  },
  {
    id: 'g5-12',
    repliques: [
      { qui: 'M', jp: 'そのかばん、いいですね。｛買|か｝いましたか。', fr: 'Il est bien, ce sac. Tu l’as acheté ?' },
      { qui: 'F', jp: 'いいえ、｛誕生日|たんじょうび｝に｛姉|あね｝がくれました。｛私|わたし｝は｛姉|あね｝に｛帽子|ぼうし｝をあげました。', fr: 'Non, ma grande sœur me l’a offert pour mon anniversaire. Moi, je lui ai offert un chapeau.' },
      { qui: 'M', jp: '｛来週|らいしゅう｝は｛母|はは｝の｛誕生日|たんじょうび｝です。でも、まだ｛何|なに｝も｛買|か｝っていません。', fr: 'La semaine prochaine, c’est l’anniversaire de ma mère. Mais je n’ai encore rien acheté.' },
      { qui: 'F', jp: 'じゃ、いっしょに｛花|はな｝を｛買|か｝いに｛行|い｝きましょう。', fr: 'Alors, allons acheter des fleurs ensemble.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce que la femme a reçu de sa sœur ?',
        choix: ['Un chapeau.', 'Des fleurs.', 'Un sac.'],
        juste: 2,
        preuves: [0, 1],
        explication: '｛姉|あね｝がくれました : le sac dont parle l’homme vient de sa sœur. Le chapeau fait le trajet inverse, avec ｛姉|あね｝に et あげました.',
      },
      {
        demande: 'Où en est l’homme pour le cadeau de sa mère ?',
        choix: ['Il l’a commandé sur Internet.', 'Il n’a encore rien acheté.', 'Il le lui a déjà donné.'],
        juste: 1,
        preuves: [2],
        explication: '｛何|なに｝も avec une négation veut dire « rien », et まだ ajoute « pas encore ». L’anniversaire est la semaine prochaine, donc rien n’a été donné.',
      },
    ],
  },
  {
    id: 'g5-13',
    repliques: [
      { qui: 'F', jp: '｛森|もり｝さんは｛歌|うた｝を｛歌|うた｝うのが｛好|す｝きですか。', fr: 'Vous aimez chanter, Mori ?' },
      { qui: 'M', jp: 'いいえ、｛歌|うた｝うのは｛下手|へた｝です。でも、ギターを｛弾|ひ｝くことができます。', fr: 'Non, je chante mal. Mais je sais jouer de la guitare.' },
      { qui: 'F', jp: 'いいですね。｛私|わたし｝はギターはできませんが、｛踊|おど｝るのが｛好|す｝きです。', fr: 'C’est bien. Moi, je ne sais pas jouer de la guitare, mais j’aime danser.' },
      { qui: 'M', jp: 'じゃ、｛土曜日|どようび｝、いっしょに｛音楽|おんがく｝のパーティーに｛行|い｝きましょう。', fr: 'Alors, samedi, allons ensemble à une fête musicale.' },
    ],
    questions: [
      {
        demande: 'Qu’est-ce que Mori sait faire ?',
        choix: ['Jouer de la guitare.', 'Bien chanter.', 'Jouer du piano.'],
        juste: 0,
        preuves: [1],
        explication: 'ことができます suit ce que l’on sait faire : ギターを｛弾|ひ｝く. Pour le chant, il dit ｛下手|へた｝です, « je le fais mal ».',
      },
      {
        demande: 'Quel est le loisir de la femme ?',
        choix: ['Le chant.', 'La musique classique.', 'La danse.'],
        juste: 2,
        preuves: [2],
        explication: '｛踊|おど｝るのが｛好|す｝きです veut dire « j’aime danser ». Elle demande à Mori s’il aime chanter, mais elle ne dit pas que c’est son loisir à elle.',
      },
    ],
  },
  {
    id: 'g5-14',
    repliques: [
      { qui: 'M', jp: 'この｛店|みせ｝のカレーは｛辛|から｝いですか。', fr: 'Il est épicé, le curry de ce restaurant ?' },
      { qui: 'F', jp: 'いいえ、ぜんぜん｛辛|から｝くないです。でも、｛量|りょう｝はあまり｛多|おお｝くないですよ。', fr: 'Non, pas du tout. Mais il n’est pas très copieux.' },
      { qui: 'M', jp: 'じゃ、カレーとサラダにします。マリアさんは？', fr: 'Alors, je prends un curry et une salade. Et toi, Maria ?' },
      { qui: 'F', jp: '｛朝|あさ｝ご｛飯|はん｝をたくさん｛食|た｝べましたから、スープだけでいいです。', fr: 'J’ai beaucoup mangé au petit déjeuner, alors juste une soupe, ça ira.' },
    ],
    questions: [
      {
        demande: 'Comment est le curry de ce restaurant ?',
        choix: ['Un peu épicé.', 'Pas du tout épicé.', 'Très épicé.'],
        juste: 1,
        preuves: [0, 1],
        explication: 'ぜんぜん avec une négation veut dire « pas du tout » : ぜんぜん｛辛|から｝くない. あまり｛多|おお｝くない indique ensuite que la portion est petite.',
      },
      {
        demande: 'Que va manger Maria ?',
        choix: ['Seulement une soupe.', 'Une soupe et une salade.', 'Une salade sans soupe.'],
        juste: 0,
        preuves: [2, 3],
        explication: 'だけ veut dire « seulement » : スープだけでいいです. La salade fait partie de la commande de l’homme.',
      },
    ],
  },
] satisfies EvaluationOrale[]
