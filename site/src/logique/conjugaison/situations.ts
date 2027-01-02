import type { Forme, Situation } from './types'

type Ligne = [verbe: string, avant: string, apres: string, fr: string]

/** Le verbe entier va entre `avant` et `apres`. Le potentiel, le passif et le causatif y sont en forme neutre : 読める, 読まれる, 読ませる. */
const phrases: Record<Forme, Ligne[]> = {
  te: [
    // 〜てください
    ['飲む', '｛水|みず｝を', 'ください。', 'Buvez de l’eau, s’il vous plaît.'],
    ['書く', 'ここに｛名前|なまえ｝を', 'ください。', 'Écrivez votre nom ici, s’il vous plaît.'],
    ['待つ', 'ちょっと', 'ください。', 'Attendez un peu, s’il vous plaît.'],
    ['話す', 'もう｛少|すこ｝しゆっくり', 'ください。', 'Parlez un peu plus lentement, s’il vous plaît.'],
    ['洗う', 'ご｛飯|はん｝の｛前|まえ｝に｛手|て｝を', 'ください。', 'Lavez-vous les mains avant le repas, s’il vous plaît.'],
    ['貸す', 'ちょっと｛辞書|じしょ｝を', 'ください。', 'Prêtez-moi un instant votre dictionnaire, s’il vous plaît.'],
    ['取る', 'すみません、｛塩|しお｝を', 'ください。', 'Excusez-moi, passez-moi le sel, s’il vous plaît.'],
    ['急ぐ', '｛時間|じかん｝がありませんから、', 'ください。', 'Nous n’avons pas le temps, alors dépêchez-vous, s’il vous plaît.'],
    ['来る', '｛明日|あした｝、うちに', 'ください。', 'Venez chez moi demain, s’il vous plaît.'],
    // 〜ている
    ['読む', '｛父|ちち｝は｛今|いま｝、｛新聞|しんぶん｝を', 'います。', 'Mon père est en train de lire le journal.'],
    ['遊ぶ', '｛子|こ｝どもたちが｛公園|こうえん｝で', 'います。', 'Les enfants sont en train de jouer au parc.'],
    ['教える', '｛姉|あね｝は｛高校|こうこう｝で｛英語|えいご｝を', 'います。', 'Ma grande sœur enseigne l’anglais dans un lycée.'],
    ['寝る', '｛赤|あか｝ちゃんはまだ', 'います。', 'Le bébé dort encore.'],
    ['する', '｛兄|あに｝は｛今|いま｝、｛宿題|しゅくだい｝を', 'います。', 'Mon grand frère est en train de faire ses devoirs.'],
    // 〜てもいい
    ['開ける', '｛窓|まど｝を', 'もいいですか。', 'Est-ce que je peux ouvrir la fenêtre ?'],
    ['使う', 'このペンを', 'もいいですか。', 'Est-ce que je peux utiliser ce stylo ?'],
    ['行く', 'トイレに', 'もいいですか。', 'Est-ce que je peux aller aux toilettes ?'],
    ['帰る', '｛今日|きょう｝は｛早|はや｝く', 'もいいですよ。', 'Aujourd’hui, vous pouvez rentrer tôt.'],
  ],
  ta: [
    ['買う', '｛昨日|きのう｝、スーパーで｛野菜|やさい｝を', '。', 'Hier, j’ai acheté des légumes au supermarché.'],
    ['行く', '｛妹|いもうと｝は｛日本|にほん｝へ', 'ことがあります。', 'Ma petite sœur est déjà allée au Japon.'],
    ['着る', '｛着物|きもの｝を', 'ことがありません。', 'Je n’ai jamais porté de kimono.'],
    ['泳ぐ', '｛川|かわ｝で', 'ことがあります。', 'J’ai déjà nagé dans une rivière.'],
    ['作る', 'これは｛私|わたし｝が', 'ケーキです。', 'C’est le gâteau que j’ai fait.'],
    ['見る', '｛昨日|きのう｝', '｛映画|えいが｝は｛面白|おもしろ｝かったです。', 'Le film que j’ai vu hier était intéressant.'],
    ['起きる', '｛今朝|けさ｝、｛父|ちち｝は｛六時|ろくじ｝に', '。', 'Ce matin, mon père s’est levé à six heures.'],
    ['死ぬ', '｛犬|いぬ｝が', 'とき、たくさん｛泣|な｝きました。', 'Quand mon chien est mort, j’ai beaucoup pleuré.'],
    ['話す', '｛先生|せんせい｝に', 'ほうがいいですよ。', 'Tu ferais mieux d’en parler au professeur.'],
    ['する', '｛宿題|しゅくだい｝を', 'あとで、テレビを｛見|み｝ました。', 'Après avoir fait mes devoirs, j’ai regardé la télévision.'],
    ['切る', '｛昨日|きのう｝、｛自分|じぶん｝で｛髪|かみ｝を', '。', 'Hier, je me suis coupé les cheveux moi-même.'],
  ],
  nai: [
    ['泳ぐ', '｛危|あぶ｝ないですから、ここで', 'でください。', 'C’est dangereux, alors ne nagez pas ici, s’il vous plaît.'],
    ['飲む', 'この｛水|みず｝は', 'ほうがいいです。', 'Il vaut mieux ne pas boire cette eau.'],
    ['行く', '｛明日|あした｝は｛休|やす｝みだから、｛学校|がっこう｝へ', '。', 'Demain, c’est congé, alors je ne vais pas à l’école.'],
    ['食べる', '｛弟|おとうと｝は｛朝|あさ｝ご｛飯|はん｝を', 'で｛学校|がっこう｝へ｛行|い｝きました。', 'Mon petit frère est allé à l’école sans prendre son petit déjeuner.'],
    ['する', '｛大丈夫|だいじょうぶ｝ですから、｛心配|しんぱい｝', 'でください。', 'Tout va bien, ne vous inquiétez pas.'],
    ['話す', 'このことは｛誰|だれ｝にも', 'でください。', 'Ne parlez de cela à personne, s’il vous plaît.'],
    ['来る', 'バスがなかなか', 'ので、タクシーに｛乗|の｝りました。', 'Comme le bus n’arrivait pas, j’ai pris un taxi.'],
    ['遊ぶ', '｛雨|あめ｝だから、｛今日|きょう｝は｛外|そと｝で', '。', 'Comme il pleut, aujourd’hui on ne joue pas dehors.'],
    ['持つ', '｛父|ちち｝は｛傘|かさ｝を', 'で｛出|で｝かけました。', 'Mon père est sorti sans prendre de parapluie.'],
    ['使う', 'お｛金|かね｝をあまり', 'ほうがいいです。', 'Il vaut mieux ne pas trop dépenser d’argent.'],
  ],
  potentiel: [
    ['書く', '｛妹|いもうと｝はもうひらがなが', '。', 'Ma petite sœur sait déjà écrire les hiragana.'],
    ['読む', '｛日本語|にほんご｝の｛新聞|しんぶん｝が', 'ようになりました。', 'J’arrive maintenant à lire un journal en japonais.'],
    ['話す', '｛兄|あに｝は｛英語|えいご｝と｛中国語|ちゅうごくご｝が', '。', 'Mon grand frère sait parler anglais et chinois.'],
    ['泳ぐ', '｛祖父|そふ｝は｛今|いま｝でも｛一|いち｝キロ', '。', 'Mon grand-père peut encore nager un kilomètre.'],
    ['来る', '｛明日|あした｝のパーティーに', '｛人|ひと｝は｛何人|なんにん｝ですか。', 'Combien de personnes peuvent venir à la fête de demain ?'],
    ['帰る', '｛明日|あした｝は｛早|はや｝く｛家|いえ｝に', 'と｛思|おも｝います。', 'Demain, je pense pouvoir rentrer tôt à la maison.'],
    ['食べる', 'この｛魚|さかな｝は｛生|なま｝で', 'そうです。', 'Il paraît qu’on peut manger ce poisson cru.'],
    ['買う', 'この｛店|みせ｝では｛安|やす｝い｛服|ふく｝が', '。', 'Dans ce magasin, on peut acheter des vêtements pas chers.'],
    ['起きる', '｛早|はや｝く', 'ように、｛十時|じゅうじ｝に｛寝|ね｝ます。', 'Je me couche à dix heures pour pouvoir me lever tôt.'],
    ['する', '｛父|ちち｝は｛料理|りょうり｝が', '。', 'Mon père sait faire la cuisine.'],
  ],
  passif: [
    ['読む', 'これは｛若|わか｝い｛人|ひと｝によく', '｛雑誌|ざっし｝です。', 'C’est un magazine très lu par les jeunes.'],
    ['聞く', '｛外国|がいこく｝の｛人|ひと｝に｛道|みち｝を', 'ことがあります。', 'Je me fais parfois demander le chemin par des étrangers.'],
    ['使う', '｛英語|えいご｝は｛多|おお｝くの｛国|くに｝で', '｛言葉|ことば｝です。', 'L’anglais est une langue utilisée dans beaucoup de pays.'],
    ['作る', '｛日本|にほん｝のお｛酒|さけ｝は｛米|こめ｝から', '。', 'Le saké japonais est fabriqué à partir de riz.'],
    ['呼ぶ', '｛先生|せんせい｝に｛名前|なまえ｝を', 'まで、ここで｛待|ま｝ちます。', 'J’attends ici jusqu’à ce que mon nom soit appelé par le professeur.'],
    ['見る', '｛人|ひと｝に', 'と、｛上手|じょうず｝に｛歌|うた｝えません。', 'Quand je suis sous le regard des autres, je n’arrive pas à bien chanter.'],
    ['取る', '｛誰|だれ｝かに｛財布|さいふ｝を', '｛夢|ゆめ｝を｛見|み｝ました。', 'J’ai rêvé que je me faisais voler mon portefeuille par quelqu’un.'],
    ['する', '｛急|きゅう｝に｛質問|しつもん｝を', 'と、｛困|こま｝ります。', 'Quand une question m’est posée soudainement, ça m’embarrasse.'],
    ['来る', '｛夜|よる｝｛遅|おそ｝く｛友|とも｝だちに', 'と、｛困|こま｝ります。', 'Ça me dérange de voir un ami arriver chez moi tard le soir.'],
  ],
  causatif: [
    ['書く', '｛先生|せんせい｝は｛毎日|まいにち｝、｛学生|がくせい｝に｛漢字|かんじ｝を', '。', 'Tous les jours, le professeur fait écrire des kanji aux étudiants.'],
    ['する', '｛母|はは｝は｛弟|おとうと｝に｛部屋|へや｝の｛掃除|そうじ｝を', '。', 'Ma mère fait faire le ménage de la chambre à mon petit frère.'],
    ['飲む', '｛子|こ｝どもに｛薬|くすり｝を', 'のは｛大変|たいへん｝です。', 'Faire prendre un médicament à un enfant, c’est difficile.'],
    ['待つ', '｛人|ひと｝を｛長|なが｝い｛時間|じかん｝', 'のはよくないです。', 'Ce n’est pas bien de faire attendre les gens longtemps.'],
    ['食べる', '｛子|こ｝どもに｛野菜|やさい｝を', 'ために、カレーを｛作|つく｝りました。', 'J’ai préparé un curry pour faire manger des légumes aux enfants.'],
    ['遊ぶ', '｛子|こ｝どもを｛外|そと｝で', '｛時間|じかん｝が｛必要|ひつよう｝です。', 'Il faut du temps pour faire jouer les enfants dehors.'],
    ['帰る', '｛熱|ねつ｝がある｛学生|がくせい｝を｛早|はや｝く', 'ことにしました。', 'J’ai décidé de laisser rentrer plus tôt un étudiant qui avait de la fièvre.'],
    ['行く', '｛子|こ｝どもを｛一人|ひとり｝で｛買|か｝い｛物|もの｝に', 'のは｛心配|しんぱい｝です。', 'Laisser un enfant aller seul faire les courses, ça m’inquiète.'],
    ['来る', '｛来週|らいしゅう｝、｛弟|おとうと｝をここに', 'つもりです。', 'La semaine prochaine, je compte faire venir mon petit frère ici.'],
  ],
}

export const situations: Situation[] = (Object.keys(phrases) as Forme[]).flatMap((forme) =>
  phrases[forme].map(([verbe, avant, apres, fr]) => ({ verbe, forme, avant, apres, fr })))
