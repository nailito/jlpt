import { completerMiniTests, ecrire, exercice, type ExerciceJournee, type Pilote, type QuestionJournee } from './format.ts'

/** Une erreur prévue, avec ses écritures séparées par une espace, puis son explication. */
type Erreur = [formes: string, explication: string]
const NOM = 'Écrire la forme entière'

function phrase(demande: string, jp: string, consigne: string, kana: string, pourquoi: string, erreurs: Erreur[], variantes: string[] = []) {
  return ecrire(demande, jp, consigne, kana, pourquoi, Object.fromEntries(erreurs.flatMap(([formes, note]) => formes.split(' ').map(f => [f, note]))), variantes)
}
const ajout = (regle: string, question: QuestionJournee, reprise: QuestionJournee) => exercice(NOM, regle, question, reprise)

/** は est facultatif après le groupe, et deux mots disent « parmi ». */
const parmi = (groupe: string, suite: string, dans: string) =>
  [dans, 'のうち'].flatMap(m => ['で', 'では'].map(f => groupe + m + f + suite))

interface Complement { exercices: ExerciceJournee[]; lexique?: Pilote['lexique'] }

/** Chaque production arrive à la fin du mini-test de sa règle. Les règles déjà écrites en entier dans leur leçon n’y sont pas. */
const complements: Partial<Record<string, Complement>> = {
  'g5-15': {
    exercices: [ajout('no',
      phrase('Tu montres un bâtiment au loin : « C’est l’école de ma grande sœur. »', 'あれは[姉の学校]です。', 'Relie *｛学校|がっこう｝* et *｛姉|あね｝* dans le bon ordre.', 'あねのがっこう',
        '｛姉|あね｝, « ma grande sœur », vient d’abord, puis の, puis la chose : ｛学校|がっこう｝. Mot à mot : « l’école de ma grande sœur », mais dans l’ordre inverse.', [
          ['学校の姉 がっこうのあね', 'L’ordre est inversé : tu parles de la sœur de l’école. Ce que tu montres vient en dernier.'],
          ['姉学校 あねがっこう', 'Il manque の entre les deux noms.'], ['姉の あねの', 'Il manque ce que tu montres, à la fin du groupe.'],
        ]),
      phrase('Tu fais écouter un morceau à un ami : « C’est une chanson française. »', 'これは[フランスの歌]です。', 'Relie *｛歌|うた｝* et *フランス* dans le bon ordre.', 'ふらんすのうた',
        'フランス vient d’abord, puis の, puis la chose : ｛歌|うた｝. Le dernier mot dit de quoi on parle : ici, d’une chanson.', [
          ['歌のフランス うたのふらんす 歌のふらんす', 'L’ordre est inversé : tu parles de la France. Ce que tu présentes vient en dernier.'],
          ['フランス歌 ふらんすうた ふらんす歌', 'Il manque の entre les deux noms.'], ['フランスの ふらんすの', 'Il manque ce que tu présentes, à la fin du groupe.'],
        ]))],
    lexique: { あれ: ['あれ', 'cela, là-bas'], これ: ['これ', 'ceci, près de moi'], 学校: ['がっこう', 'école'], 歌: ['うた', 'chanson'] },
  },
  'g5-2': {
    exercices: [ajout('ga-suki',
      phrase('Tu parles de tes goûts à une collègue : « J’aime les chats. »', '私は[猫が好きです]。', 'Utilise *｛猫|ねこ｝* et *｛好|す｝き*, à la forme polie. N’emploie pas は une seconde fois.', 'ねこがすきです',
        'En japonais, ce que tu aimes prend が : ｛猫|ねこ｝が. Vient ensuite ｛好|す｝き, « aimé », puis です pour finir poliment.', [
          ['猫を好きです ねこをすきです', '｛好|す｝き n’est pas un verbe. Ce qu’on aime prend が, pas を.'],
          ['猫は好きです ねこはすきです', 'Cette phrase oppose les chats à d’autres animaux. Ici, は marque déjà « moi ».'],
          ['猫好きです ねこすきです', 'Il manque la particule après ｛猫|ねこ｝.'], ['猫が好き ねこがすき', 'Entre amis, cela suffit. À une collègue, termine à la forme polie.'], ['猫が ねこが', 'Il manque ce que tu en penses : continue la phrase.'],
        ]),
      phrase('On te demande une idée de cadeau : « Je voudrais un appareil photo. »', '私は[カメラがほしいです]。', 'Utilise *カメラ* et *ほしい*, à la forme polie. N’emploie pas は une seconde fois.', 'かめらがほしいです',
        'En japonais, ce que tu veux prend が : カメラが. Vient ensuite ほしい, « voulu », puis です pour finir poliment.', [
          ['カメラをほしいです かめらをほしいです カメラを欲しいです かめらを欲しいです', 'ほしい n’est pas un verbe. Ce qu’on veut prend が, pas を.'],
          ['カメラはほしいです かめらはほしいです', 'Cette phrase oppose l’appareil photo à autre chose. Ici, は marque déjà « moi ».'],
          ['カメラほしいです かめらほしいです', 'Il manque la particule après カメラ.'], ['カメラがほしい かめらがほしい', 'Entre amis, cela suffit. Ici, termine à la forme polie.'], ['カメラが かめらが', 'Il manque ton envie : continue la phrase.'],
        ]))],
    lexique: { 猫: ['ねこ', 'chat'], カメラ: ['かめら', 'appareil photo'] },
  },
  'g5-3': {
    exercices: [
      ajout('ya-nado',
        phrase('Tu décris ton bureau : « Dessus, il y a un stylo, une montre, etc. »', '机の上に[ペンや時計など]があります。', 'Cite *ペン*, puis *｛時計|とけい｝*. Termine par l’équivalent de « etc. ».', 'ぺんやとけいなど',
          'や relie des exemples : « un stylo, une montre ». など, « etc. », ferme la liste. と dirait qu’il n’y a rien d’autre.', [
            ['ペンと時計 ぺんととけい', 'と donne une liste complète. Ici, il y a encore autre chose.'],
            ['ペンや時計 ぺんやとけい', 'や est juste. Il manque le mot qui ferme la liste, pour « etc. ».'],
            ['ペンと時計など ぺんととけいなど', 'と annonce une liste complète. Pour de simples exemples, emploie や.'],
            ['ペンや時計や ぺんやとけいや', 'や relie deux exemples. Après le dernier, il faut le mot pour « etc. ».'],
          ], ['ペンや時計とか', 'ぺんやとけいとか', 'ペンとか時計とか', 'ぺんとかとけいとか', 'ペンとか時計など', 'ぺんとかとけいなど']),
        phrase('Tu racontes tes courses : « J’ai acheté du thé, des gâteaux, etc. »', 'スーパーで[お茶やお菓子など]を買いました。', 'Cite *お｛茶|ちゃ｝*, puis *お｛菓子|かし｝*. Termine par l’équivalent de « etc. ».', 'おちゃやおかしなど',
          'や relie des exemples : « du thé, des gâteaux ». など, « etc. », ferme la liste. と dirait que tu n’as rien acheté d’autre.', [
            ['お茶とお菓子 おちゃとおかし', 'と donne une liste complète. Ici, tu as acheté encore autre chose.'],
            ['お茶やお菓子 おちゃやおかし', 'や est juste. Il manque le mot qui ferme la liste, pour « etc. ».'],
            ['お茶とお菓子など おちゃとおかしなど', 'と annonce une liste complète. Pour de simples exemples, emploie や.'],
          ], ['お茶やお菓子とか', 'おちゃやおかしとか', 'お茶とかお菓子とか', 'おちゃとかおかしとか', 'お茶とかお菓子など', 'おちゃとかおかしなど'])),
      ajout('kara-made',
        phrase('Un camarade demande l’horaire du cours : « Il a lieu de deux heures à quatre heures. »', '授業は[二時から四時まで]です。', 'Utilise *｛二時|にじ｝* et *｛四時|よじ｝* pour donner le début et la fin.', 'にじからよじまで',
          'から, « à partir de », suit l’heure du début : ｛二時|にじ｝から. まで, « jusqu’à », suit l’heure de la fin : ｛四時|よじ｝まで.', [
            ['二時まで四時から にじまでよじから 2時まで4時から', 'Les deux particules sont inversées. から suit le début, まで suit la fin.'],
            ['二時から四時 にじからよじ 2時から4時', 'Le début est juste. Il manque la particule de la fin.'], ['二時から にじから 2時から', 'Le début est juste. Ajoute maintenant la fin.'],
            ['二時と四時まで にじとよじまで', 'と veut dire « et ». Le début a sa propre particule.'], ['にじからしじまで', 'Quatre heures se dit ｛四時|よじ｝.'],
          ]),
        phrase('Tu expliques ton trajet : « Je marche de l’école jusqu’à la bibliothèque. »', '[学校から図書館まで]歩きます。', 'Utilise *｛学校|がっこう｝* et *｛図書館|としょかん｝* pour donner le départ et l’arrivée.', 'がっこうからとしょかんまで',
          'から, « à partir de », suit le lieu du départ : ｛学校|がっこう｝から. まで, « jusqu’à », suit le lieu de l’arrivée : ｛図書館|としょかん｝まで.', [
            ['学校まで図書館から がっこうまでとしょかんから 図書館から学校まで としょかんからがっこうまで', 'Le trajet est inversé. Tu pars de l’école.'],
            ['学校から図書館 がっこうからとしょかん', 'Le départ est juste. Il manque la particule de l’arrivée.'], ['学校から がっこうから', 'Le départ est juste. Ajoute maintenant l’arrivée.'],
            ['学校から図書館に がっこうからとしょかんに 学校から図書館へ がっこうからとしょかんへ', 'Avec ｛歩|ある｝く, montre toute la distance parcourue : « jusqu’à ».'],
          ])),
    ],
    lexique: { ペン: ['ぺん', 'stylo'], 時計: ['とけい', 'montre, horloge'], お茶: ['おちゃ', 'thé'], お菓子: ['おかし', 'gâteaux, friandises'], 授業: ['じゅぎょう', 'cours'],
      二時: ['にじ', 'deux heures'], 四時: ['よじ', 'quatre heures'], 図書館: ['としょかん', 'bibliothèque'], 歩きます: ['あるきます', 'marcher'] },
  },
  'g5-5': {
    exercices: [
      ajout('yori-hou',
        phrase('Vous choisissez vos vacances : « J’aime mieux la montagne que la mer. »', '[海より山のほうが]好きです。', 'Compare *｛海|うみ｝* et *｛山|やま｝* avec les mots qui veulent dire « plus que » et « du côté de ».', 'うみよりやまのほうが',
          'より suit ce qui perd la comparaison. のほうが suit ce qu’on préfère.', [
            ['山より海のほうが やまよりうみのほうが', 'Tu dis l’inverse : la mer gagne. のほうが suit ce que tu préfères.'],
            ['海より山が うみよりやまが', 'On le dit aussi. Ici, ajoute les mots pour « du côté de » après ｛山|やま｝.'],
            ['海より うみより', 'Il manque ce que tu préfères.'], ['山のほうが やまのほうが 山の方が', 'Il manque ce à quoi tu compares la montagne.'],
            ['海より山ほうが うみよりやまほうが', 'Il manque の entre ｛山|やま｝ et ほう.'],
          ], ['海よりも山のほうが', 'うみよりもやまのほうが', '山のほうが海より', 'やまのほうがうみより', '山のほうが海よりも', 'やまのほうがうみよりも']),
        phrase('Tu conseilles un ami qui visite la ville : « Le vélo est plus pratique que le train. »', '[電車より自転車のほうが]便利です。', 'Compare *｛電車|でんしゃ｝* et *｛自転車|じてんしゃ｝* avec les mots qui veulent dire « plus que » et « du côté de ».', 'でんしゃよりじてんしゃのほうが',
          'より veut dire « plus que » et suit ce qui perd : ｛電車|でんしゃ｝. のほうが suit ce qui gagne : ｛自転車|じてんしゃ｝. Le vélo est donc le plus pratique.', [
            ['自転車より電車のほうが じてんしゃよりでんしゃのほうが', 'Tu dis l’inverse : le train gagne. のほうが suit ce qui est le plus pratique.'],
            ['電車より自転車が でんしゃよりじてんしゃが', 'On le dit aussi. Ici, ajoute les mots pour « du côté de » après ｛自転車|じてんしゃ｝.'],
            ['電車より でんしゃより', 'Il manque ce qui gagne.'], ['自転車のほうが じてんしゃのほうが 自転車の方が', 'Il manque ce à quoi tu compares le vélo.'],
            ['電車より自転車ほうが でんしゃよりじてんしゃほうが', 'Il manque の entre ｛自転車|じてんしゃ｝ et ほう.'],
          ], ['電車よりも自転車のほうが', 'でんしゃよりもじてんしゃのほうが', '自転車のほうが電車より', 'じてんしゃのほうがでんしゃより', '自転車のほうが電車よりも', 'じてんしゃのほうがでんしゃよりも'])),
      ajout('ichiban',
        phrase('On te demande ta boisson préférée : « De toutes les boissons, c’est le thé que j’aime le plus. »', '[飲み物の中でお茶がいちばん]好きです。', 'Utilise *｛飲|の｝み｛物|もの｝* et *お｛茶|ちゃ｝*, avec les mots pour « parmi » et « le plus ».', 'のみもののなかでおちゃがいちばん',
          'Le groupe vient d’abord : ｛飲|の｝み｛物|もの｝の｛中|なか｝で, « parmi les boissons ». Ce qui gagne prend が : お｛茶|ちゃ｝が. Puis いちばん, « le plus ».', [
            ['飲み物の中でお茶が のみもののなかでおちゃが', 'Il manque le mot pour « le plus ».'], ['お茶がいちばん おちゃがいちばん お茶が一番', 'Il manque le groupe : « parmi les boissons ».'],
            ['飲み物の中でお茶はいちばん のみもののなかでおちゃはいちばん', 'Le gagnant est l’information nouvelle : il prend が.'],
            ['飲み物よりお茶がいちばん のみものよりおちゃがいちばん', 'より compare deux choses. Ici, tu choisis dans un groupe.'],
            ['飲み物でお茶がいちばん のみものでおちゃがいちばん 飲み物ではお茶がいちばん のみものではおちゃがいちばん', 'On le dit aussi. Ici, emploie l’expression complète pour « parmi ».'],
          ], [...parmi('飲み物', 'お茶がいちばん', 'の中'), ...parmi('のみもの', 'おちゃがいちばん', 'のなか')]),
        phrase('Une amie veut éviter la chaleur : « Août est le mois le plus chaud de l’année. »', '[一年の中で八月がいちばん]暑いです。', 'Utilise *｛一年|いちねん｝* et *｛八月|はちがつ｝*, avec les mots pour « parmi » et « le plus ».', 'いちねんのなかではちがつがいちばん',
          'Le groupe vient d’abord : ｛一年|いちねん｝の｛中|なか｝で, « dans l’année ». Ce qui gagne prend が : ｛八月|はちがつ｝が. Puis いちばん, « le plus ».', [
            ['一年の中で八月が いちねんのなかではちがつが', 'Il manque le mot pour « le plus ».'], ['八月がいちばん はちがつがいちばん 八月が一番', 'Il manque le groupe : « dans l’année ».'],
            ['一年の中で八月はいちばん いちねんのなかではちがつはいちばん', 'Le gagnant est l’information nouvelle : il prend が.'],
            ['一年で八月がいちばん いちねんではちがつがいちばん', 'On le dit aussi. Ici, emploie l’expression complète pour « parmi ».'],
          ], [...parmi('一年', '八月がいちばん', 'の中'), ...parmi('いちねん', 'はちがつがいちばん', 'のなか'), ...parmi('一年', '8月がいちばん', 'の中'), ...parmi('1年', '八月がいちばん', 'の中'), ...parmi('1年', '8月がいちばん', 'の中')])),
      ajout('interrogatifs',
        phrase('Tu découvres une machine au bureau : « Comment est-ce qu’on l’utilise ? »', 'この機械は[どうやって使いますか]。', 'Demande la manière, puis utilise *｛使|つか｝う* à la forme polie.', 'どうやってつかいますか',
          'どうやって veut dire « de quelle manière ». Il se place devant le verbe ｛使|つか｝います, et か termine la question.', [
            ['使いますか つかいますか', 'Tu demandes si on l’utilise. Il manque le mot pour « comment ».'], ['どうやって', 'Il manque le verbe et la question polie.'],
            ['どんな使いますか どんなつかいますか', 'どんな précède un nom. Devant un verbe, demande la manière autrement.'],
            ['どうやって使います どうやってつかいます', 'À la forme polie, ajoute か pour poser la question.'], ['どうですか', 'Tu demandes ce que l’autre en pense, pas comment faire.'],
          ], ['どう使いますか', 'どうつかいますか', 'どのように使いますか', 'どのようにつかいますか', 'どうやって使うんですか', 'どうやってつかうんですか', 'どうやって使うのですか', 'どうやってつかうのですか']),
        phrase('Tu es à la poste avec ta valise : « Comment est-ce qu’on envoie les bagages ? »', '荷物は[どうやって送りますか]。', 'Demande la manière, puis utilise *｛送|おく｝る* à la forme polie.', 'どうやっておくりますか',
          'どうやって veut dire « de quelle manière ». Il se place devant le verbe ｛送|おく｝ります, et か termine la question.', [
            ['送りますか おくりますか', 'Tu demandes si on les envoie. Il manque le mot pour « comment ».'], ['どうやって', 'Il manque le verbe et la question polie.'],
            ['どんな送りますか どんなおくりますか', 'どんな précède un nom. Devant un verbe, demande la manière autrement.'],
            ['どうやって送ります どうやっておくります', 'À la forme polie, ajoute か pour poser la question.'],
          ], ['どう送りますか', 'どうおくりますか', 'どのように送りますか', 'どのようにおくりますか', 'どうやって送るんですか', 'どうやっておくるんですか', 'どうやって送るのですか', 'どうやっておくるのですか'])),
    ],
    lexique: { 海: ['うみ', 'mer'], 山: ['やま', 'montagne'], 電車: ['でんしゃ', 'train'], 自転車: ['じてんしゃ', 'vélo'], 便利: ['べんり', 'pratique'], 飲み物: ['のみもの', 'boisson'], お茶: ['おちゃ', 'thé'],
      一年: ['いちねん', 'une année'], 八月: ['はちがつ', 'août'], 暑い: ['あつい', 'chaud (temps)'], 機械: ['きかい', 'machine'], 使います: ['つかいます', 'utiliser'],
      荷物: ['にもつ', 'bagages, affaires'], 送ります: ['おくります', 'envoyer'] },
  },
  'g5-6': {
    exercices: [
      ajout('te-lien',
        phrase('Tu fais visiter un appartement : « Cette pièce est claire et calme. »', 'この部屋は[明るくて静かです]。', 'Relie *｛明|あか｝るい*, puis *｛静|しず｝か*. Termine à la forme polie.', 'あかるくてしずかです',
          'Un adjectif en い se relie avec くて : ｛明|あか｝るくて. Le dernier adjectif porte です.', [
            ['明るいと静かです あかるいとしずかです', 'と relie deux noms. Un adjectif en い change de fin pour se relier.'],
            ['明るいで静かです あかるいでしずかです 明るで静かです あかるでしずかです', 'で convient aux adjectifs en な. Ici, pars d’un adjectif en い.'],
            ['明るいて静かです あかるいてしずかです', 'Le い final devient く devant て.'], ['明るくて あかるくて', 'Le début est juste. Ajoute la seconde qualité et la fin polie.'],
            ['明るくて静か あかるくてしずか', 'Termine à la forme polie.'], ['明るくて静かいです あかるくてしずかいです', '｛静|しず｝か est un adjectif en な. Il ne prend pas い.'],
          ]),
        phrase('La visite continue : « Cette cuisine est pratique et claire. »', 'この台所は[便利で明るいです]。', 'Relie *｛便利|べんり｝* (adjectif en な), puis *｛明|あか｝るい*. Termine à la forme polie.', 'べんりであかるいです',
          'Un adjectif en な se relie avec で : ｛便利|べんり｝で. Le dernier adjectif porte です.', [
            ['便利と明るいです べんりとあかるいです', 'と relie deux noms. Un adjectif en な se relie autrement.'],
            ['便利くて明るいです べんりくてあかるいです', 'くて convient aux adjectifs en い. ｛便利|べんり｝ est un adjectif en な.'],
            ['便利な明るいです べんりなあかるいです', 'な se place devant un nom. Ici, tu relies deux qualités.'], ['便利で べんりで', 'Le début est juste. Ajoute la seconde qualité et la fin polie.'],
            ['便利で明るい べんりであかるい', 'Termine à la forme polie.'],
          ])),
      ajout('ku-ni-verbe',
        phrase('On te trouve en forme ce matin : « Hier, je me suis couché tôt. »', '昨日は[早く寝ました]。', 'Utilise *｛早|はや｝い* et *｛寝|ね｝る*, au passé poli.', 'はやくねました',
          '｛早|はや｝い dit ici quand tu t’es couché : il accompagne un verbe. Le い final devient alors く : ｛早|はや｝く｛寝|ね｝ました.', [
            ['早い寝ました はやいねました', 'Devant un verbe, l’adjectif en い change de fin.'], ['早いに寝ました はやいにねました 早に寝ました はやにねました', 'に convient aux adjectifs en な. Ici, l’adjectif finit en い.'],
            ['早く はやく', 'Le début est juste. Ajoute le verbe au passé poli.'], ['早く寝ます はやくねます', 'Hier, c’est le passé.'], ['早く寝た はやくねた', 'Le passé est juste. Termine à la forme polie.'],
            ['速く寝ました', '｛速|はや｝い parle de vitesse. « Tôt » s’écrit ｛早|はや｝い.'],
          ]),
        phrase('Le professeur regarde ta feuille : « J’ai écrit mon nom proprement. »', '名前を[きれいに書きました]。', 'Utilise *きれい* (adjectif en な) et *｛書|か｝く*, au passé poli.', 'きれいにかきました',
          'Devant un verbe, un adjectif en な prend に. きれい finit par い, mais c’est un adjectif en な.', [
            ['きれく書きました きれくかきました きれいく書きました きれいくかきました', 'きれい finit par い, mais c’est un adjectif en な. Il ne prend pas く.'],
            ['きれいな書きました きれいなかきました', 'な se place devant un nom. Devant un verbe, il faut une autre particule.'], ['きれい書きました きれいかきました', 'Il manque la particule entre l’adjectif et le verbe.'],
            ['きれいに', 'Le début est juste. Ajoute le verbe au passé poli.'], ['きれいに書きます きれいにかきます', 'C’est déjà fait : mets le verbe au passé.'], ['きれいに書いた きれいにかいた', 'Le passé est juste. Termine à la forme polie.'],
          ])),
      ajout('naru',
        phrase('Tu regardes ton arbre avec plaisir : « Les pommes sont devenues rouges. »', 'りんごが[赤くなりました]。', 'Raconte le changement à partir de *｛赤|あか｝い*, au passé poli.', 'あかくなりました',
          'なりました veut dire « sont devenues » : avant, elles n’étaient pas rouges. Devant lui, ｛赤|あか｝い change son い en く.', [
            ['赤いなりました あかいなりました', 'Devant « devenir », le い final change.'], ['赤いになりました あかいになりました 赤になりました あかになりました', 'に convient aux noms et aux adjectifs en な. Pars ici de ｛赤|あか｝い.'],
            ['赤く あかく', 'Le début est juste. Ajoute le verbe « devenir » au passé poli.'], ['赤かったです あかかったです', 'Tu dis qu’elles étaient rouges. Il faut montrer le changement.'],
            ['赤くしました あかくしました', 'Ici, quelqu’un les a rendues rouges. Elles ont changé toutes seules.'], ['赤くなります あかくなります', 'Le changement est déjà fait : mets-le au passé.'], ['赤くなった あかくなった', 'Le passé est juste. Termine à la forme polie.'],
          ]),
        phrase('Un nouveau train dessert ton quartier : « Cette ville est devenue pratique. »', 'この町は[便利になりました]。', 'Raconte le changement à partir de *｛便利|べんり｝* (adjectif en な), au passé poli.', 'べんりになりました',
          'なりました veut dire « est devenue » : avant, elle n’était pas pratique. ｛便利|べんり｝ est un adjectif en な : il prend に.', [
            ['便利くなりました べんりくなりました', 'く convient aux adjectifs en い. ｛便利|べんり｝ est un adjectif en な.'], ['便利なりました べんりなりました', 'Il manque la particule entre l’adjectif et « devenir ».'],
            ['便利ななりました べんりななりました', 'な se place devant un nom. Devant « devenir », il faut une autre particule.'], ['便利に べんりに', 'Le début est juste. Ajoute le verbe « devenir » au passé poli.'],
            ['便利でした べんりでした', 'Tu dis qu’elle était pratique. Il faut montrer le changement.'], ['便利にしました べんりにしました', 'Ici, quelqu’un l’a rendue pratique. Dis ce que la ville est devenue.'],
            ['便利になります べんりになります', 'Le changement est déjà fait : mets-le au passé.'], ['便利になった べんりになった', 'Le passé est juste. Termine à la forme polie.'],
          ])),
    ],
    lexique: { りんご: ['りんご', 'pomme'], 赤く: ['あかく', 'rouge, devant « devenir »'], なりました: ['なりました', 'est devenu'], 便利で: ['べんりで', 'pratique et…'], 明るい: ['あかるい', 'clair, joyeux'],
      明るくて: ['あかるくて', 'clair et…'], 静か: ['しずか', 'calme'], 便利: ['べんり', 'pratique'], 早く: ['はやく', 'tôt'], 寝ました: ['ねました', 'me suis couché, ai dormi'],
      名前: ['なまえ', 'nom'], きれいに: ['きれいに', 'proprement, joliment'], 書きました: ['かきました', 'ai écrit'], 町: ['まち', 'ville, quartier'], 台所: ['だいどころ', 'cuisine (pièce)'] },
  },
  'g5-7': {
    exercices: [ajout('ni-iku',
      phrase('On te demande pourquoi tu sors : « Je vais à la bibliothèque lire le journal. »', '図書館へ新聞を[読みに行きます]。', 'Dis le but avec *｛読|よ｝む*, puis le déplacement avec *｛行|い｝く*. Forme polie, sans ため.', 'よみにいきます',
        'Le verbe du but perd ます et prend に : ｛読|よ｝みに. Le déplacement vient ensuite.', [
          ['読むに行きます よむにいきます', 'Devant に, pars de ｛読|よ｝みます et enlève ます.'], ['読んで行きます よんでいきます 読んでいきます', 'La forme en て raconte deux actions à la suite. Ici, lire est le but du trajet.'],
          ['読みへ行きます よみへいきます', 'へ marque une direction. Le but prend une autre particule.'], ['読み行きます よみいきます', 'Il manque la particule du but.'],
          ['読みに よみに', 'Le but est juste. Ajoute le déplacement, à la forme polie.'], ['行きます いきます', 'Il manque le but : lire.'], ['読みに行く よみにいく', 'Entre amis, cela suffit. Ici, termine à la forme polie.'], ['読みに来ます よみにきます', 'Tu parles d’un trajet vers ailleurs : emploie ｛行|い｝く.'],
        ]),
      phrase('Tu annonces une visite : « Demain, un ami vient chez moi pour s’amuser. »', '明日、友だちが家へ[遊びに来ます]。', 'Dis le but avec *｛遊|あそ｝ぶ*, puis le déplacement avec *｛来|く｝る*. Forme polie, sans ため.', 'あそびにきます',
        'Le verbe du but perd ます et prend に : ｛遊|あそ｝びに. Le déplacement vient ensuite.', [
          ['遊ぶに来ます あそぶにきます', 'Devant に, pars de ｛遊|あそ｝びます et enlève ます.'], ['遊んで来ます あそんできます 遊んできます', 'La forme en て raconte deux actions à la suite. Ici, s’amuser est le but de la visite.'],
          ['遊びへ来ます あそびへきます', 'へ marque une direction. Le but prend une autre particule.'], ['遊び来ます あそびきます', 'Il manque la particule du but.'],
          ['遊びに あそびに', 'Le but est juste. Ajoute le déplacement, à la forme polie.'], ['来ます きます', 'Il manque le but : s’amuser.'], ['遊びに来る あそびにくる', 'Entre amis, cela suffit. Ici, termine à la forme polie.'], ['遊びに行きます あそびにいきます', 'L’ami se déplace vers chez toi : emploie ｛来|く｝る.'],
        ]))],
    lexique: { 図書館: ['としょかん', 'bibliothèque'], 新聞: ['しんぶん', 'journal'], 読みに: ['よみに', 'pour lire'], 遊びに: ['あそびに', 'pour s’amuser, jouer'], 家: ['いえ', 'maison'], 明日: ['あした', 'demain'],
      来ます: ['きます', 'venir'] },
  },
  'g5-8': {
    exercices: [
      ajout('te-kudasai',
        phrase('Le patient reste debout : « Asseyez-vous sur la chaise, s’il vous plaît. »', 'いすに[座ってください]。', 'Fais une demande polie avec *｛座|すわ｝る*.', 'すわってください',
          '｛座|すわ｝る est du groupe 1 : son る devient って à la forme en て. ください en fait une demande polie.', [
            ['座てください すわてください', '｛座|すわ｝ります montre le groupe 1 : る devient って.'], ['座るください すわるください 座りください すわりください', 'ください suit la forme en て.'],
            ['座って すわって', 'À un ami, cela suffit. À un patient, ajoute la fin polie.'], ['座ります すわります', 'Cette phrase dit que toi, tu t’assieds. Il faut demander à l’autre de le faire.'], ['座らないでください すわらないでください', 'Tu demandes le contraire : de ne pas s’asseoir.'],
          ], ['座って下さい', 'お座りください', 'おすわりください', 'お座り下さい']),
        phrase('Tu remplis la fiche d’un patient : « Donnez-moi votre numéro de téléphone, s’il vous plaît. »', '電話番号を[教えてください]。', 'Fais une demande polie avec *｛教|おし｝える*.', 'おしえてください',
          '｛教|おし｝える est du groupe 2 : on enlève る et on ajoute て. ください en fait une demande polie.', [
            ['教えるください おしえるください 教えください おしえください', 'ください suit la forme en て.'], ['教えってください おしえってください', 'Au groupe 2, il n’y a pas de petit っ.'],
            ['教えて おしえて', 'À un ami, cela suffit. À un patient, ajoute la fin polie.'], ['教えます おしえます', 'Cette phrase dit que toi, tu vas le donner. Il faut le demander à l’autre.'],
          ], ['教えて下さい', 'お教えください', 'おおしえください', 'お教え下さい'])),
      ajout('te-kudasai',
        phrase('Tu donnes un médicament qui endort : « Ne conduisez pas aujourd’hui, s’il vous plaît. »', '今日は車を[運転しないでください]。', 'Demande poliment de ne pas le faire, avec *｛運転|うんてん｝する*.', 'うんてんしないでください',
          'Tu demandes de ne pas faire : する se met d’abord à la forme en ない, しない. On ajoute ensuite で, puis ください.', [
            ['運転しなくてください うんてんしなくてください', 'なくて relie deux idées. Pour demander de ne pas faire, garde ない et ajoute で.'], ['運転しないください うんてんしないください', 'Il manque で entre ない et ください.'],
            ['運転しないで うんてんしないで', 'À un ami, cela suffit. À un patient, ajoute la fin polie.'], ['運転しません うんてんしません', 'Cette phrase dit que toi, tu ne conduis pas.'], ['運転してください うんてんしてください', 'Tu demandes le contraire : de conduire.'],
          ], ['運転しないで下さい']),
        phrase('Le malade a besoin d’air : « Ne fermez pas la fenêtre de la chambre, s’il vous plaît. »', '部屋の窓を[閉めないでください]。', 'Demande poliment de ne pas le faire, avec *｛閉|し｝める*.', 'しめないでください',
          'Tu demandes de ne pas faire : ｛閉|し｝める se met d’abord à la forme en ない, ｛閉|し｝めない. On ajoute ensuite で, puis ください.', [
            ['閉めなくてください しめなくてください', 'なくて relie deux idées. Pour demander de ne pas faire, garde ない et ajoute で.'], ['閉めないください しめないください', 'Il manque で entre ない et ください.'],
            ['閉めないで しめないで', 'À un ami, cela suffit. Ici, ajoute la fin polie.'], ['閉めません しめません', 'Cette phrase dit que toi, tu ne la fermes pas.'], ['閉めてください しめてください', 'Tu demandes le contraire : de la fermer.'], ['閉まらないでください しまらないでください', '｛閉|し｝まる veut dire « se fermer ». Pars de ｛閉|し｝める.'],
          ], ['閉めないで下さい'])),
    ],
    lexique: { いす: ['いす', 'chaise'], 座って: ['すわって', 's’asseoir (forme en て)'], 電話番号: ['でんわばんごう', 'numéro de téléphone'], 教えて: ['おしえて', 'dire, enseigner (forme en て)'], 車: ['くるま', 'voiture'],
      運転しないで: ['うんてんしないで', 'ne pas conduire, dans une demande'], 部屋: ['へや', 'pièce, chambre'], 窓: ['まど', 'fenêtre'], 閉めないで: ['しめないで', 'ne pas fermer, dans une demande'], の: ['の', 'de, relie deux noms'] },
  },
  'g5-9': {
    exercices: [ajout('mou-mada',
      phrase('Un camarade t’appelle au sujet des devoirs : « Je ne les ai pas encore rendus. »', '宿題は[まだ出していません]。', 'Dis « pas encore », puis utilise *｛出|だ｝す* (« rendre ») à la forme polie.', 'まだだしていません',
        'まだ veut dire « pas encore » avec ていません. ｛出|だ｝す, « rendre », devient ｛出|だ｝して : la chose reste à faire.', [
          ['出していません だしていません', 'Il manque le mot pour « pas encore ».'], ['まだ出しません まだだしません', 'Tu dis que tu ne vas pas les rendre tout de suite. Pour ce qui n’est pas fait, emploie la forme en て.'],
          ['まだ出しませんでした まだだしませんでした', 'Le passé négatif ferme l’histoire. Ici, tu peux encore les rendre.'], ['もう出していません もうだしていません', 'もう avec une négation veut dire « ne… plus ».'],
          ['まだ出しています まだだしています', 'Sans négation, tu dis que l’action continue.'], ['まだ', 'Il manque le verbe.'], ['まだ出していない まだだしていない まだ出してない まだだしてない', 'La forme est juste. Termine à la forme polie.'],
        ], ['まだ出してません', 'まだだしてません', 'まだ出していないです', 'まだだしていないです', 'まだ出してないです', 'まだだしてないです']),
      phrase('Ta mère t’appelle avant sa visite : « Je n’ai pas encore nettoyé la chambre. »', '部屋は[まだ掃除していません]。', 'Dis « pas encore », puis utilise *｛掃除|そうじ｝する* à la forme polie.', 'まだそうじしていません',
        'まだ veut dire « pas encore » avec ていません. ｛掃除|そうじ｝する devient ｛掃除|そうじ｝して : la chose reste à faire.', [
          ['掃除していません そうじしていません', 'Il manque le mot pour « pas encore ».'], ['まだ掃除しません まだそうじしません', 'Tu dis que tu ne vas pas nettoyer tout de suite. Pour ce qui n’est pas fait, emploie la forme en て.'],
          ['まだ掃除しませんでした まだそうじしませんでした', 'Le passé négatif ferme l’histoire. Ici, tu peux encore nettoyer.'], ['もう掃除していません もうそうじしていません', 'もう avec une négation veut dire « ne… plus ».'],
          ['まだ掃除しています まだそうじしています', 'Sans négation, tu dis que tu es encore en train de nettoyer.'], ['まだ掃除していない まだそうじしていない まだ掃除してない まだそうじしてない', 'La forme est juste. Termine à la forme polie.'],
        ], ['まだ掃除してません', 'まだそうじしてません', 'まだ掃除していないです', 'まだそうじしていないです', 'まだ掃除してないです', 'まだそうじしてないです', 'まだ掃除をしていません', 'まだそうじをしていません', 'まだ掃除をしてません', 'まだそうじをしてません']))],
    lexique: { 宿題: ['しゅくだい', 'devoirs'], 出して: ['だして', 'rendre, sortir (forme en て)'], 掃除して: ['そうじして', 'nettoyer (forme en て)'], いません: ['いません', 'négation polie de います'] },
  },
  'g5-11': {
    exercices: [ajout('tari',
      phrase('Tu racontes ta journée à la mer : « On a nagé, on s’est amusés, entre autres. »', '海で[泳いだり遊んだりしました]。', 'Cite deux activités parmi d’autres, avec *｛泳|およ｝ぐ* et *｛遊|あそ｝ぶ*, au passé poli.', 'およいだりあそんだりしました',
        'Chaque activité prend la forme en た et り. する ferme la liste et porte le passé.', [
          ['泳いで遊びました およいであそびました', 'La forme en て raconte deux actions à la suite. Ici, tu donnes des exemples.'], ['泳いだり遊んだり およいだりあそんだり', 'Il manque する au passé poli, pour fermer la liste.'],
          ['泳いだり遊びました およいだりあそびました', 'La seconde activité prend aussi り, puis する ferme la liste.'], ['泳いたり遊んたりしました およいたりあそんたりしました', 'ぐ donne いだ et ぶ donne んだ, donc だり.'],
          ['泳ぐり遊ぶりしました およぐりあそぶりしました', 'り suit la forme en た, pas celle du dictionnaire.'], ['泳いだり遊んだりします およいだりあそんだりします', 'La journée est passée : mets する au passé.'], ['泳いだり遊んだりした およいだりあそんだりした', 'Le passé est juste. Termine à la forme polie.'],
        ], ['遊んだり泳いだりしました', 'あそんだりおよいだりしました']),
      phrase('On te demande ce que tu fais à la bibliothèque : « Je lis, j’écris, ce genre de choses. »', '図書館で[読んだり書いたりします]。', 'Cite deux activités parmi d’autres, avec *｛読|よ｝む* et *｛書|か｝く*, au présent poli.', 'よんだりかいたりします',
        'Chaque activité prend la forme en た et り. する ferme la liste et porte le temps.', [
          ['読んで書きます よんでかきます', 'La forme en て raconte deux actions à la suite. Ici, tu donnes des exemples.'], ['読んだり書いたり よんだりかいたり', 'Il manque する à la forme polie, pour fermer la liste.'],
          ['読んだり書きます よんだりかきます', 'La seconde activité prend aussi り, puis する ferme la liste.'], ['読んたり書いたりします よんたりかいたりします', 'む donne んだ, donc んだり.'],
          ['読むり書くりします よむりかくりします', 'り suit la forme en た, pas celle du dictionnaire.'], ['読んだり書いたりしました よんだりかいたりしました', 'Tu parles d’une habitude : mets する au présent.'], ['読んだり書いたりする よんだりかいたりする', 'La liste est juste. Termine à la forme polie.'],
        ], ['書いたり読んだりします', 'かいたりよんだりします', '読んだり書いたりしています', 'よんだりかいたりしています', '書いたり読んだりしています', 'かいたりよんだりしています']))],
    lexique: { 図書館: ['としょかん', 'bibliothèque'], 海: ['うみ', 'mer'], 泳いだり: ['およいだり', 'nager, entre autres'], 遊んだり: ['あそんだり', 'jouer, entre autres'], 読んだり: ['よんだり', 'lire, entre autres'], 書いたり: ['かいたり', 'écrire, entre autres'] },
  },
  'g5-12': {
    exercices: [
      ajout('ageru-morau',
        phrase('On remarque ton chapeau neuf : « Je l’ai reçu de ma grand-mère. »', '私は[祖母に帽子をもらいました]。', 'Utilise *｛祖母|そぼ｝* et *｛帽子|ぼうし｝*. Conjugue le verbe au passé poli.', 'そぼにぼうしをもらいました',
          'Tu es le sujet et tu reçois : la personne qui donne prend に, l’objet prend を, puis vient もらいました.', [
            ['祖母に帽子をくれました そぼにぼうしをくれました', 'くれる a pour sujet la personne qui donne. Ici, le sujet est ｛私|わたし｝.'], ['祖母に帽子をあげました そぼにぼうしをあげました', 'Tu dis l’inverse : tu as offert le chapeau.'],
            ['祖母が帽子をくれました そぼがぼうしをくれました', 'Cette tournure change de sujet. La phrase commence déjà par ｛私|わたし｝は.'], ['祖母が帽子をもらいました そぼがぼうしをもらいました', 'Ici, ta grand-mère reçoit le chapeau. La personne qui donne prend に.'],
            ['祖母を帽子にもらいました そぼをぼうしにもらいました', 'Les deux particules sont inversées.'], ['帽子をもらいました ぼうしをもらいました', 'Il manque la personne qui te l’a donné.'], ['もらいました', 'Il manque la personne et l’objet.'], ['祖母に帽子をもらった そぼにぼうしをもらった', 'Le passé est juste. Termine à la forme polie.'],
          ], ['祖母から帽子をもらいました', 'そぼからぼうしをもらいました', '帽子を祖母にもらいました', 'ぼうしをそぼにもらいました', '帽子を祖母からもらいました', 'ぼうしをそぼからもらいました']),
        phrase('Ton frère entre à l’école : « J’ai offert un stylo à mon petit frère. »', '私は[弟にペンをあげました]。', 'Utilise *｛弟|おとうと｝* et *ペン*. Conjugue le verbe au passé poli.', 'おとうとにぺんをあげました',
          'Le cadeau part de toi : la personne qui reçoit prend に, l’objet prend を, puis vient あげました.', [
            ['弟にペンをもらいました おとうとにぺんをもらいました', 'Tu dis l’inverse : ton frère t’a donné le stylo.'], ['弟にペンをくれました おとうとにぺんをくれました', 'くれる décrit un cadeau qui vient vers toi. Ici, il part de toi.'],
            ['弟がペンをあげました おとうとがぺんをあげました', 'Le sujet est déjà ｛私|わたし｝. La personne qui reçoit prend に.'], ['弟をペンにあげました おとうとをぺんにあげました', 'Les deux particules sont inversées.'],
            ['ペンをあげました ぺんをあげました', 'Il manque la personne qui reçoit le stylo.'], ['あげました', 'Il manque la personne et l’objet.'], ['弟にペンをあげた おとうとにぺんをあげた', 'Le passé est juste. Termine à la forme polie.'],
          ], ['ペンを弟にあげました', 'ぺんをおとうとにあげました'])),
      ajout('nanika-nanimo',
        phrase('Tu expliques pourquoi tu as si faim : « Hier, je n’ai rien mangé. »', '昨日は[何も食べませんでした]。', 'Exprime « rien » à partir de *｛何|なに｝*, puis utilise *｛食|た｝べる* au temps demandé. Forme polie.', 'なにもたべませんでした',
          '｛何|なに｝も veut dire « rien » et demande un verbe négatif. C’était hier : ｛食|た｝べます devient ｛食|た｝べませんでした.', [
            ['何も食べました なにもたべました', '｛何|なに｝も demande un verbe à la négation.'], ['何か食べませんでした なにかたべませんでした', '｛何|なに｝か veut dire « quelque chose ». Pour « rien », change le petit mot.'],
            ['何を食べませんでした なにをたべませんでした', 'Pour « rien », も remplace を.'], ['何もを食べませんでした なにもをたべませんでした', 'も remplace を : on ne garde pas les deux.'],
            ['食べませんでした たべませんでした', 'Il manque le mot pour « rien ».'], ['何も なにも', 'Il manque le verbe à la négation.'], ['何も食べません なにもたべません', 'Hier, c’est le passé.'], ['何も食べなかった なにもたべなかった', 'Le passé est juste. Termine à la forme polie.'],
          ], ['何も食べなかったです', 'なにもたべなかったです']),
        phrase('Tu racontes un cours très silencieux : « Dans la salle de classe, personne n’a parlé. »', '教室では[だれも話しませんでした]。', 'Exprime « personne » à partir de *だれ*, puis utilise *｛話|はな｝す* au temps demandé. Forme polie.', 'だれもはなしませんでした',
          'だれも veut dire « personne » et demande un verbe négatif. Tu parles du passé : ｛話|はな｝します devient ｛話|はな｝しませんでした.', [
            ['だれも話しました だれもはなしました', 'だれも demande un verbe à la négation.'], ['だれか話しませんでした だれかはなしませんでした', 'だれか veut dire « quelqu’un ». Pour « personne », change le petit mot.'],
            ['だれが話しませんでした だれがはなしませんでした', 'Pour « personne », も remplace が.'], ['だれもが話しませんでした だれもがはなしませんでした', 'も remplace が : on ne garde pas les deux.'],
            ['話しませんでした はなしませんでした', 'Il manque le mot pour « personne ».'], ['だれも 誰も', 'Il manque le verbe à la négation.'], ['だれも話しません だれもはなしません', 'Le cours est passé : mets le verbe au passé.'], ['だれも話さなかった だれもはなさなかった', 'Le passé est juste. Termine à la forme polie.'],
          ], ['だれも話さなかったです', 'だれもはなさなかったです'])),
    ],
    lexique: { 祖母: ['そぼ', 'ma grand-mère'], 帽子: ['ぼうし', 'chapeau'], 弟: ['おとうと', 'mon petit frère'], ペン: ['ぺん', 'stylo'], 食べませんでした: ['たべませんでした', 'n’ai pas mangé'], 話しませんでした: ['はなしませんでした', 'n’a pas parlé'],
      教室: ['きょうしつ', 'salle de classe'], 昨日: ['きのう', 'hier'] },
  },
  'g5-13': {
    exercices: [ajout('no-ga',
      phrase('On t’interroge sur tes soirées : « J’aime écouter de la musique. »', '私は音楽を[聞くのが好きです]。', 'Utilise *｛聞|き｝く* et *｛好|す｝き*, à la forme polie. Transforme l’action en nom avec un seul kana.', 'きくのがすきです',
        '｛聞|き｝く est un verbe. の après lui en fait un nom : « le fait d’écouter ». Ce qu’on aime prend ensuite が, puis ｛好|す｝きです.', [
          ['聞くが好きです きくがすきです', 'Un verbe ne reçoit pas directement が. Fais-en d’abord un nom.'], ['聞くの好きです きくのすきです', 'の est juste. Il manque la particule de ce qu’on aime.'],
          ['聞くのを好きです きくのをすきです', '｛好|す｝き n’est pas un verbe. Ce qu’on aime prend が.'], ['聞きのが好きです ききのがすきです 聞いてのが好きです きいてのがすきです 聞きますのが好きです ききますのがすきです', 'Devant の, emploie la forme du dictionnaire.'],
          ['聞くことが好きです きくことがすきです', 'On le dit aussi. Ici, transforme l’action avec un seul kana.'], ['聞くのが きくのが', 'Il manque ce que tu en penses.'], ['聞くのが好き きくのがすき', 'Entre amis, cela suffit. Ici, termine à la forme polie.'], ['聞きたいです ききたいです', 'Tu dis que tu en as envie maintenant, pas que tu aimes cela.'],
        ], ['聴くのが好きです', '聞くのは好きです', 'きくのはすきです', '聴くのは好きです']),
      phrase('Tu présentes ta grande sœur : « Elle parle bien japonais. »', '姉は日本語を[話すのが上手です]。', 'Utilise *｛話|はな｝す* et *｛上手|じょうず｝*, à la forme polie. Transforme l’action en nom avec un seul kana.', 'はなすのがじょうずです',
        'の fait de l’action un nom. Ce qu’on fait bien prend ensuite が.', [
          ['話すが上手です はなすがじょうずです', 'Un verbe ne reçoit pas directement が. Fais-en d’abord un nom.'], ['話すの上手です はなすのじょうずです', 'の est juste. Il manque la particule de ce qu’on fait bien.'],
          ['話すのを上手です はなすのをじょうずです', '｛上手|じょうず｝ n’est pas un verbe. Ce qu’on fait bien prend が.'], ['話しのが上手です はなしのがじょうずです 話してのが上手です はなしてのがじょうずです 話しますのが上手です はなしますのがじょうずです', 'Devant の, emploie la forme du dictionnaire.'],
          ['話すことが上手です はなすことがじょうずです', 'Ici, transforme l’action avec un seul kana. C’est aussi le plus naturel devant ｛上手|じょうず｝.'], ['上手に話します じょうずにはなします', 'Cette phrase décrit aussi sa façon de parler. Ici, fais de l’action un nom.'], ['話すのが はなすのが', 'Il manque ton avis sur son niveau.'], ['話すのが上手 はなすのがじょうず', 'Termine à la forme polie.'],
        ], ['話すのは上手です', 'はなすのはじょうずです']))],
    lexique: { 音楽: ['おんがく', 'musique'], 聞く: ['きく', 'écouter, demander (forme du dictionnaire)'], 話す: ['はなす', 'parler (forme du dictionnaire)'], 日本語: ['にほんご', 'japonais (langue)'], 上手です: ['じょうずです', 'être doué'], 姉: ['あね', 'ma grande sœur'] },
  },
  'g5-14': {
    exercices: [ajout('amari-zenzen',
      phrase('Un voisin te demande si tu te sers de ta voiture : « Je ne l’utilise pas beaucoup. »', '私は車を[あまり使いません]。', 'Exprime « pas beaucoup » avec le mot de la leçon, puis utilise *｛使|つか｝う* à la forme polie.', 'あまりつかいません',
        'あまり veut dire « pas beaucoup » et demande une négation après lui. ｛使|つか｝います devient donc ｛使|つか｝いません.', [
          ['あまり使います あまりつかいます', 'あまり demande ici un verbe à la négation.'], ['使いません つかいません', 'Tu dis que tu ne l’utilises pas. Il manque « beaucoup ».'],
          ['ぜんぜん使いません ぜんぜんつかいません 全然使いません', 'Tu dis « pas du tout ». Ici, tu l’utilises un peu.'], ['少し使います すこしつかいます', 'Tu affirmes : « je l’utilise un peu ». Emploie le mot qui va avec une négation.'],
          ['あまり', 'Il manque le verbe à la négation.'], ['あまり使わない あまりつかわない', 'Entre amis, cela suffit. Ici, termine à la forme polie.'], ['とても使いません とてもつかいません', 'とても renforce une qualité. Pour « pas beaucoup », emploie un autre mot.'],
        ], ['あまり使わないです', 'あまりつかわないです', 'あんまり使いません', 'あんまりつかいません', 'あんまり使わないです', 'あんまりつかわないです']),
      phrase('Tu rassures un camarade avant l’examen : « Cette question n’est pas du tout difficile. »', 'この問題は[ぜんぜん難しくないです]。', 'Exprime « pas du tout » avec le mot de la leçon, puis utilise *｛難|むずか｝しい* à la forme polie.', 'ぜんぜんむずかしくないです',
        'ぜんぜん, avec une négation, veut dire « pas du tout ». ｛難|むずか｝しい est un adjectif en い : い devient くない.', [
          ['ぜんぜん難しいです ぜんぜんむずかしいです 全然難しいです', 'Pour « pas du tout », il manque la négation de l’adjectif.'], ['難しくないです むずかしくないです', 'La négation est juste. Il manque « du tout ».'],
          ['あまり難しくないです あまりむずかしくないです', 'Tu dis « pas très difficile ». Ici, c’est « pas du tout ».'], ['ぜんぜん難しいじゃないです ぜんぜんむずかしいじゃないです ぜんぜん難しくじゃないです ぜんぜんむずかしくじゃないです', 'Un adjectif en い se nie avec くない.'],
          ['ぜんぜん 全然', 'Il manque l’adjectif à la négation.'], ['ぜんぜん難しくない ぜんぜんむずかしくない 全然難しくない', 'Entre amis, cela suffit. Ici, termine à la forme polie.'],
        ], ['ぜんぜん難しくありません', 'ぜんぜんむずかしくありません']))],
    lexique: { 車: ['くるま', 'voiture'], 使いません: ['つかいません', 'ne pas utiliser'], 問題: ['もんだい', 'question, problème'], 難しくないです: ['むずかしくないです', 'ne pas être difficile'] },
  },
}

/** Ajoute les productions de N5 à la fin des mini-tests. Un chapitre sans ajout ressort tel quel. */
export default function completer(p: Pilote): Pilote {
  const complement = complements[p.id]
  if (!complement) return p
  return completerMiniTests(p, complement.exercices, complement.lexique)
}
