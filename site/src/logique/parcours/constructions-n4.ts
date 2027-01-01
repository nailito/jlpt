import { completerMiniTests, ecrire, exercice, type Pilote, type QuestionJournee } from './format.ts'

/** À la fin du mini-test, l'élève écrit la construction entière, sans la moitié que les pages de la règle lui donnaient. */
const NOM = 'Écrire la forme entière'

interface Production {
  demande: string
  /** La phrase, avec [] à la place de la réponse. */
  phrase: string
  consigne: string
  /** ｛読|よ｝んでおきます : l'écriture et sa lecture. */
  reponse: string
  pourquoi: string
  /** Réponses fausses attendues, dont la réponse partielle. */
  erreurs: Record<string, string>
  autres?: string[]
}
type Lexique = Record<string, [string, string]>
interface Ajout { regle: string; question: Production; reprise: Production }

const kanji = (s: string) => s.replace(/｛(.+?)\|.+?｝/g, '$1')
const kana = (s: string) => s.replace(/｛.+?\|(.+?)｝/g, '$1')
/** Une écriture en kanji et une en kana. Les mélanges des deux sont ajoutés par `ecrire`. */
const deux = (s: string) => [kanji(s), kana(s)]

function poser(p: Production): QuestionJournee {
  const erreurs = Object.fromEntries(Object.entries(p.erreurs).flatMap(([faux, note]) => deux(faux).map(f => [f, note])))
  return ecrire(p.demande, p.phrase.replace('[]', '[' + kanji(p.reponse) + ']'), p.consigne, kana(p.reponse), p.pourquoi, erreurs, (p.autres ?? []).flatMap(deux))
}

/** Les mêmes fins après plusieurs débuts. */
const suite = (debut: string, ...fins: string[]) => fins.map(f => debut + f)
const obligation = (base: string) => ['なければ', 'なくては', 'なきゃ', 'なくちゃ'].flatMap(f => suite(base + f, 'なりません', 'いけません', 'ならないです', 'いけないです')).concat(suite(base + 'ないと', 'いけません', 'いけないです'))
const service = (base: string, poli?: string) => [
  ...suite(base, 'いただけないでしょうか', 'いただけませんでしょうか', 'いただけないですか', 'いただけますか', 'いただけますでしょうか', 'くださいませんか', 'くださいますか', 'もらえませんか', 'もらえないでしょうか', 'もらえないですか', 'もらえますか'),
  ...(poli ? suite(poli, 'いただけませんか', 'いただけないでしょうか', 'いただけませんでしょうか', 'いただけますか', 'くださいませんか') : []),
]

const POLI = ' Termine à la forme polie.'

const chapitres: Record<string, { ajouts: Ajout[]; lexique: Lexique }> = {
  'g4-1': {
    ajouts: [
      {
        regle: 'te-mo-ii',
        question: {
          demande: 'À l’accueil, tu demandes : « Est-ce que je peux utiliser ce téléphone ? »', phrase: 'この電話を[]。',
          consigne: 'Demande la permission à partir de *｛使|つか｝う*. Écris toute la fin de la question, à la forme polie.',
          reponse: '｛使|つか｝ってもいいですか', autres: suite('｛使|つか｝って', 'もよいですか', 'もよろしいですか', 'もかまいませんか', 'も大丈夫ですか', 'もだいじょうぶですか', 'いいですか'),
          pourquoi: 'La forme en て, puis もいいですか : « même si je l’utilise, c’est bien ? »',
          erreurs: {
            '｛使|つか｝って': 'Le verbe est bien formé. Il manque la demande de permission.', '｛使|つか｝ってもいいです': 'Tu donnes la permission. Pour la demander, ajoute か.',
            '｛使|つか｝ってください': 'Tu demandes à l’autre de l’utiliser. Ici, c’est toi qui veux le faire.', '｛使|つか｝うもいいですか': 'Mets d’abord ｛使|つか｝う à la forme en て.',
          },
        },
        reprise: {
          demande: 'Il pleut. Tu demandes : « Est-ce que je peux emprunter ce parapluie ? »', phrase: 'このかさを[]。',
          consigne: 'Demande la permission à partir de *｛借|か｝りる*. Écris toute la fin de la question, à la forme polie.',
          reponse: '｛借|か｝りてもいいですか', autres: suite('｛借|か｝りて', 'もよいですか', 'もよろしいですか', 'もかまいませんか', 'も大丈夫ですか', 'もだいじょうぶですか', 'いいですか'),
          pourquoi: '｛借|か｝りる est du groupe 2 : on enlève る et on ajoute て. もいいですか demande la permission : « est-ce que je peux ? ».',
          erreurs: {
            '｛借|か｝りて': 'Le verbe est bien formé. Il manque la demande de permission.', '｛借|か｝りてもいいです': 'Tu donnes la permission. Pour la demander, ajoute か.',
            '｛借|か｝りてください': 'Tu demandes à l’autre de l’emprunter. Ici, c’est toi qui veux le faire.', '｛借|か｝りるもいいですか': 'Mets d’abord ｛借|か｝りる à la forme en て.',
          },
        },
      },
      {
        regle: 'te-mo-ii',
        question: {
          demande: 'Un panneau devant la rivière : « Il est interdit de nager ici. »', phrase: 'ここで[]。',
          consigne: 'Exprime l’interdiction à partir de *｛泳|およ｝ぐ*.' + POLI,
          reponse: '｛泳|およ｝いではいけません', autres: suite('｛泳|およ｝い', 'ではいけないです', 'ではなりません', 'ではだめです', 'じゃいけません', 'じゃいけないです', 'じゃだめです'),
          pourquoi: '｛泳|およ｝ぐ finit par ぐ, qui devient いで à la forme en て : ｛泳|およ｝いで. はいけません interdit l’action : « il ne faut pas ».',
          erreurs: {
            '｛泳|およ｝いで': 'Le verbe est bien formé. Il manque l’interdiction.', '｛泳|およ｝いでもいいです': 'Cette phrase donne la permission. Ici, c’est interdit.',
            '｛泳|およ｝いてはいけません': 'ぐ garde ses deux petits traits à la forme en て : で.', '｛泳|およ｝がなければなりません': 'Cette phrase oblige à nager. Ici, c’est interdit.',
            '｛泳|およ｝ぎません': 'Cette phrase dit que l’on ne nage pas, sans l’interdire.',
          },
        },
        reprise: {
          demande: 'Le bibliothécaire explique : « Il est interdit de manger dans la bibliothèque. »', phrase: '図書館で[]。',
          consigne: 'Exprime l’interdiction à partir de *｛食|た｝べる*.' + POLI,
          reponse: '｛食|た｝べてはいけません', autres: suite('｛食|た｝べ', 'てはいけないです', 'てはなりません', 'てはだめです', 'ちゃいけません', 'ちゃいけないです', 'ちゃだめです'),
          pourquoi: '食べる est du groupe 2 : on enlève る et on ajoute て. はいけません interdit l’action : « il ne faut pas ».',
          erreurs: {
            '｛食|た｝べて': 'Le verbe est bien formé. Il manque l’interdiction.', '｛食|た｝べてもいいです': 'Cette phrase donne la permission. Ici, c’est interdit.',
            '｛食|た｝べなければなりません': 'Cette phrase oblige à manger. Ici, c’est interdit.', '｛食|た｝べません': 'Cette phrase dit que l’on ne mange pas, sans l’interdire.',
          },
        },
      },
      {
        regle: 'nakereba-naranai',
        question: {
          demande: 'Je dois écrire une lettre ce soir.', phrase: '今夜、手紙を[]。',
          consigne: 'Exprime l’obligation à partir de *｛書|か｝く*.' + POLI,
          reponse: '｛書|か｝かなければなりません', autres: obligation('｛書|か｝か'),
          pourquoi: '｛書|か｝かない perd い et prend ければ, puis なりません : « si je ne l’écris pas, ça ne va pas ».',
          erreurs: {
            '｛書|か｝かなければ': 'Cette moitié dit « si je n’écris pas ». Il manque la fin qui exprime l’obligation.', '｛書|か｝かなくてもいいです': 'Cette phrase dit que tu n’es pas obligé d’écrire.',
            '｛書|か｝いてはいけません': 'Cette phrase interdit d’écrire.', '｛書|か｝きなければなりません': 'Pars de la forme négative : ｛書|か｝く donne ｛書|か｝かない.', '｛書|か｝きます': 'Cette phrase annonce l’action, sans dire qu’elle est obligatoire.',
          },
        },
        reprise: {
          demande: 'Je dois marcher trente minutes jusqu’à la gare.', phrase: '駅まで三十分[]。',
          consigne: 'Exprime l’obligation à partir de *｛歩|ある｝く*.' + POLI,
          reponse: '｛歩|ある｝かなければなりません', autres: obligation('｛歩|ある｝か'),
          pourquoi: '｛歩|ある｝く devient ｛歩|ある｝かない à la négation. On remplace ない par なければ, puis なりません dit que c’est obligatoire : « je dois ».',
          erreurs: {
            '｛歩|ある｝かなければ': 'Cette moitié dit « si je ne marche pas ». Il manque la fin qui exprime l’obligation.', '｛歩|ある｝かなくてもいいです': 'Cette phrase dit que tu n’es pas obligé de marcher.',
            '｛歩|ある｝いてはいけません': 'Cette phrase interdit de marcher.', '｛歩|ある｝きなければなりません': 'Pars de la forme négative : ｛歩|ある｝く donne ｛歩|ある｝かない.', '｛歩|ある｝きます': 'Cette phrase annonce l’action, sans dire qu’elle est obligatoire.',
          },
        },
      },
      {
        regle: 'nakereba-naranai',
        question: {
          demande: 'On mange au restaurant. Tu n’es pas obligé de préparer le repas ce soir.', phrase: '今夜はご飯を[]。',
          consigne: 'Dis que ce n’est pas obligatoire, à partir de *｛作|つく｝る*.' + POLI,
          reponse: '｛作|つく｝らなくてもいいです', autres: suite('｛作|つく｝らなくて', 'いいです', 'もよいです', 'もかまいません', 'も大丈夫です', 'もだいじょうぶです', '大丈夫です', 'だいじょうぶです'),
          pourquoi: '｛作|つく｝らない devient ｛作|つく｝らなくて, puis もいいです : « même sans le faire, c’est bien ».',
          erreurs: {
            '｛作|つく｝らなくて': 'Le verbe est bien formé. Il manque la fin qui laisse le choix.', '｛作|つく｝らなくても': 'Cette moitié dit « même sans préparer ». Il manque la fin de la phrase.',
            '｛作|つく｝ってはいけません': 'Cette phrase interdit de cuisiner. Ici, on laisse le choix.', '｛作|つく｝らなくてはいけません': 'Cette phrase oblige à cuisiner. Ici, on laisse le choix.',
            '｛作|つく｝ってもいいです': 'Cette phrase permet de cuisiner. Ici, on permet de ne pas le faire.',
          },
        },
        reprise: {
          demande: 'L’entrée est gratuite : tu n’es pas obligé d’acheter un billet.', phrase: '切符は[]。',
          consigne: 'Dis que ce n’est pas obligatoire, à partir de *｛買|か｝う*.' + POLI,
          reponse: '｛買|か｝わなくてもいいです', autres: suite('｛買|か｝わなくて', 'いいです', 'もよいです', 'もかまいません', 'も大丈夫です', 'もだいじょうぶです', '大丈夫です', 'だいじょうぶです'),
          pourquoi: '｛買|か｝う donne ｛買|か｝わない, puis ｛買|か｝わなくてもいいです : « même sans acheter, c’est bien ».',
          erreurs: {
            '｛買|か｝わなくて': 'Le verbe est bien formé. Il manque la fin qui laisse le choix.', '｛買|か｝わなくても': 'Cette moitié dit « même sans acheter ». Il manque la fin de la phrase.',
            '｛買|か｝あなくてもいいです': 'À la forme négative, う devient わ.', '｛買|か｝ってはいけません': 'Cette phrase interdit d’acheter. Ici, on laisse le choix.',
            '｛買|か｝わなくてはいけません': 'Cette phrase oblige à acheter. Ici, on laisse le choix.',
          },
        },
      },
    ],
    lexique: {
      電話: ['でんわ', 'téléphone'], かさ: ['かさ', 'parapluie'], 図書館: ['としょかん', 'bibliothèque'], 手紙: ['てがみ', 'lettre'], 駅: ['えき', 'gare'], まで: ['まで', 'jusqu’à'],
      三十分: ['さんじゅっぷん', 'trente minutes'], ご飯: ['ごはん', 'repas'], 切符: ['きっぷ', 'billet'],
      借りても: ['かりても', 'même si on emprunte'], 泳いでは: ['およいでわ', 'si on nage (interdiction)'], 食べては: ['たべてわ', 'si on mange (interdiction)'],
      書かなければ: ['かかなければ', 'si on n’écrit pas'], 歩かなければ: ['あるかなければ', 'si on ne marche pas'], 作らなくても: ['つくらなくても', 'même sans préparer'], 買わなくても: ['かわなくても', 'même sans acheter'],
    },
  },

  'g4-2': {
    ajouts: [
      {
        regle: 'hou-ga-ii',
        question: {
          demande: 'Il fait sombre. Tu ferais mieux d’allumer la lumière.', phrase: '暗いですから、電気を[]。',
          consigne: 'Donne un conseil à partir de *つける*.' + POLI,
          reponse: 'つけたほうがいいです', autres: ['つけた方がいいです', ...suite('つけた', 'ほうがよいです', '方がよいです'), ...suite('つける', 'ほうがいいです', '方がいいです')],
          pourquoi: 'Pour conseiller une action, mets le plus souvent le verbe à la forme en た, puis ほうがいいです.',
          erreurs: {
            つけた: 'Cette forme dit seulement « j’ai allumé ». Il manque le conseil.', つけてほうがいいです: 'Devant ほう, ce n’est pas la forme en て : mets la forme en た.',
            つけてください: 'Cette phrase demande de le faire. Ici, tu donnes un conseil.', つけないほうがいいです: 'Tu conseilles le contraire : de ne pas allumer.',
          },
        },
        reprise: {
          demande: 'Il fait froid. Tu ferais mieux de ne pas ouvrir la fenêtre.', phrase: '寒いですから、窓を[]。',
          consigne: 'Donne un conseil à partir de *｛開|あ｝ける*.' + POLI,
          reponse: '｛開|あ｝けないほうがいいです', autres: ['｛開|あ｝けない方がいいです', ...suite('｛開|あ｝けない', 'ほうがよいです', '方がよいです')],
          pourquoi: 'Pour déconseiller une action, garde la forme en ない, puis ほうがいいです.',
          erreurs: {
            '｛開|あ｝けない': 'Cette forme dit seulement « je n’ouvre pas ». Il manque le conseil.', '｛開|あ｝けたほうがいいです': 'Tu conseilles le contraire : d’ouvrir.',
            '｛開|あ｝けなかったほうがいいです': 'Le passé sert seulement au conseil affirmatif. Pour déconseiller, garde ない.', '｛開|あ｝けないでください': 'Cette phrase demande de ne pas le faire. Ici, tu donnes un conseil.',
          },
        },
      },
      {
        regle: 'sugiru',
        question: {
          demande: 'Hier, j’ai acheté trop de vêtements.', phrase: '昨日、服を[]。',
          consigne: 'Dis que tu as dépassé la mesure, à partir de *｛買|か｝う*. Termine au passé, à la forme polie.',
          reponse: '｛買|か｝いすぎました', autres: ['｛買|か｝い過ぎました', ...suite('｛買|か｝いすぎ', 'てしまいました', 'ちゃいました')],
          pourquoi: 'すぎる dit qu’on a dépassé la limite : « trop ». Il prend la place de ます : 買います donne 買いすぎました.',
          erreurs: {
            '｛買|か｝い': 'Cette base attend une fin : celle qui dit « trop », au passé.', '｛買|か｝いました': 'Cette phrase dit que tu as acheté, sans dire que c’est trop.',
            '｛買|か｝いすぎます': 'Cette fin parle du présent. Ici, c’était hier.', '｛買|か｝うすぎました': 'Devant すぎる, prends la base de ｛買|か｝います, sans ます.', '｛買|か｝ってすぎました': 'Devant すぎる, prends la base de ｛買|か｝います, sans ます.',
          },
        },
        reprise: {
          demande: 'Cette rivière est trop profonde pour les enfants.', phrase: 'この川は子どもには[]。',
          consigne: 'Dis que c’est excessif, à partir de *｛深|ふか｝い*.' + POLI,
          reponse: '｛深|ふか｝すぎます', autres: ['｛深|ふか｝過ぎます', '｛深|ふか｝すぎるんです'],
          pourquoi: 'すぎる dit qu’on dépasse la limite : « trop ». ｛深|ぶか｝い est un adjectif en い : il perd son い devant すぎます.',
          erreurs: {
            '｛深|ふか｝いです': 'Cette phrase dit que la rivière est profonde, sans dire qu’elle l’est trop.', '｛深|ふか｝いすぎます': 'L’adjectif perd son い devant すぎます.',
            '｛深|ふか｝くすぎます': 'L’adjectif perd simplement い : pas de く devant すぎます.', '｛深|ふか｝すぎました': 'Cette fin parle du passé. La rivière est toujours trop profonde.',
          },
        },
      },
    ],
    lexique: {
      暗い: ['くらい', 'sombre'], 電気: ['でんき', 'lumière, électricité'], つけた: ['つけた', 'a allumé (forme en た)'], 寒い: ['さむい', 'froid'], 窓: ['まど', 'fenêtre'],
      開けない: ['あけない', 'ne pas ouvrir'], 服: ['ふく', 'vêtements'], 買い: ['かい', 'acheter (base sans ます)'], 川: ['かわ', 'rivière'], 子ども: ['こども', 'enfant'], には: ['にわ', 'pour, en ce qui concerne'], 深: ['ふか', 'profond (sans い)'],
    },
  },

  'g4-3': {
    ajouts: [
      {
        regle: 'tsumori',
        question: {
          demande: 'C’est décidé : cet été, je compte dormir chez mon grand-père.', phrase: '夏休みは祖父の家に[]。',
          consigne: 'Annonce ton intention avec le nom qui veut dire « intention », à partir de *｛泊|と｝まる*.' + POLI,
          reponse: '｛泊|と｝まるつもりです', autres: ['｛泊|と｝まる積もりです', '｛泊|と｝まるつもりなんです'],
          pourquoi: 'La forme du dictionnaire, puis つもりです : ton projet est arrêté.',
          erreurs: {
            '｛泊|と｝まる': 'Le verbe est à la bonne forme. Il manque l’intention.', '｛泊|と｝まります': 'Cette phrase annonce l’action, sans nommer ton intention.', '｛泊|と｝まりますつもりです': 'Devant つもり, n’emploie pas ます : prends la forme du dictionnaire.',
            '｛泊|と｝まろうと｛思|おも｝います': 'Cette phrase est juste, mais elle n’emploie pas le nom « intention ».', '｛泊|と｝まる｛予定|よてい｝です': '｛予定|よてい｝ est un programme fixé. On te demande le nom « intention ».',
          },
        },
        reprise: {
          demande: 'C’est décidé : je ne compte pas conduire demain.', phrase: '明日は車を[]。',
          consigne: 'Annonce ton intention avec le nom qui veut dire « intention », à partir de *｛運転|うんてん｝する*.' + POLI,
          reponse: '｛運転|うんてん｝しないつもりです', autres: ['｛運転|うんてん｝しない積もりです', '｛運転|うんてん｝しないつもりなんです', '｛運転|うんてん｝するつもりはありません', '｛運転|うんてん｝するつもりはないです'],
          pourquoi: 'La forme en ない, puis つもりです : tu as décidé de ne pas le faire.',
          erreurs: {
            '｛運転|うんてん｝しない': 'Le verbe est à la bonne forme. Il manque l’intention.', '｛運転|うんてん｝しません': 'Cette phrase dit que tu ne conduiras pas, sans nommer ton intention.',
            '｛運転|うんてん｝するつもりです': 'Tu annonces le contraire : que tu vas conduire.', '｛運転|うんてん｝しませんつもりです': 'Devant つもり, n’emploie pas ません : prends la forme en ない.',
          },
        },
      },
      {
        regle: 'you-to-omou',
        question: {
          demande: 'Je pense ranger ma chambre ce week-end.', phrase: '週末、部屋を[]。',
          consigne: 'Dis ce que tu penses faire, à partir de *｛片付|かたづ｝ける* et de *｛思|おも｝う*.' + POLI,
          reponse: '｛片付|かたづ｝けようと｛思|おも｝います', autres: ['｛片付|かたづ｝けようと｛思|おも｝っています', '｛片付|かたづ｝けようと｛思|おも｝ってます', '｛片付|かたづ｝けようかと｛思|おも｝います'],
          pourquoi: '｛片付|かたづ｝ける est du groupe 2 : る devient よう. と introduit ce que tu penses.',
          erreurs: {
            '｛片付|かたづ｝けよう': 'Cette forme dit « rangeons ! ». Il manque « je pense ».', '｛片付|かたづ｝けよう｛思|おも｝います': 'Il manque と entre ton intention et ｛思|おも｝います.',
            '｛片付|かたづ｝けると｛思|おも｝います': 'Cette phrase fait une supposition : « je crois que quelqu’un va ranger ». Pour ton intention, change la fin du verbe.', '｛片付|かたづ｝けろうと｛思|おも｝います': 'Au groupe 2, る devient よう.',
          },
        },
        reprise: {
          demande: 'Je pense écrire une lettre à ma mère.', phrase: '母に手紙を[]。',
          consigne: 'Dis ce que tu penses faire, à partir de *｛書|か｝く* et de *｛思|おも｝う*.' + POLI,
          reponse: '｛書|か｝こうと｛思|おも｝います', autres: ['｛書|か｝こうと｛思|おも｝っています', '｛書|か｝こうと｛思|おも｝ってます', '｛書|か｝こうかと｛思|おも｝います'],
          pourquoi: '｛書|か｝く est du groupe 1 : く devient こう. と introduit ce que tu penses.',
          erreurs: {
            '｛書|か｝こう': 'Cette forme dit « écrivons ! ». Il manque « je pense ».', '｛書|か｝こう｛思|おも｝います': 'Il manque と entre ton intention et ｛思|おも｝います.',
            '｛書|か｝くと｛思|おも｝います': 'Cette phrase fait une supposition : « je crois que quelqu’un écrira ». Pour ton intention, change la fin du verbe.', '｛書|か｝きようと｛思|おも｝います': 'Au groupe 1, le dernier son passe à « o » : く devient こう.',
          },
        },
      },
      {
        regle: 'ta-koto-ga-aru',
        question: {
          demande: 'J’ai déjà vécu à l’étranger, à un moment de ma vie.', phrase: '外国に[]。',
          consigne: 'Parle de ton expérience à partir de *｛住|す｝む*.' + POLI,
          reponse: '｛住|す｝んだことがあります', autres: ['｛住|す｝んだことがあるんです', '｛住|す｝んだことはあります', '｛住|す｝んでいたことがあります', '｛住|す｝んでたことがあります'],
          pourquoi: 'La forme en た, puis ことがあります : cette expérience, tu l’as eue.',
          erreurs: {
            '｛住|す｝んだ': 'Le verbe est à la bonne forme. Il manque « j’ai l’expérience de ».', '｛住|す｝みました': 'Cette phrase raconte le fait. Ici, tu parles d’une expérience de ta vie.',
            '｛住|す｝むことがあります': 'Cette phrase dit « il m’arrive d’habiter ». Pour une expérience passée, mets la forme en た.', '｛住|す｝んだことがありました': 'L’expérience reste vraie aujourd’hui : あります.', '｛住|す｝んだことがありません': 'Tu dis le contraire : que tu n’as jamais vécu à l’étranger.',
          },
        },
        reprise: {
          demande: 'Je n’ai jamais manqué l’école, pas une seule fois.', phrase: '一度も学校を[]。',
          consigne: 'Parle de ton expérience à partir de *｛休|やす｝む*.' + POLI,
          reponse: '｛休|やす｝んだことがありません', autres: ['｛休|やす｝んだことがないです', '｛休|やす｝んだことはありません', '｛休|やす｝んだことはないです', '｛休|やす｝んだことがないんです'],
          pourquoi: 'La forme en た, ici ｛休|やす｝んだ, puis ことがありません : cette expérience, tu ne l’as jamais eue.',
          erreurs: {
            '｛休|やす｝んだ': 'Le verbe est à la bonne forme. Il manque « je n’ai pas l’expérience de ».', '｛休|やす｝んだことがあります': '｛一度|いちど｝も demande une négation : pas une seule fois.',
            '｛休|やす｝みませんでした': 'Cette phrase parle d’un moment passé. Ici, tu parles de toute ton expérience.', '｛休|やす｝まないことがあります': 'C’est ある qui porte la négation, pas ｛休|やす｝む.',
          },
        },
      },
    ],
    lexique: {
      祖父: ['そふ', 'mon grand-père'], 泊まる: ['とまる', 'passer la nuit'], 車: ['くるま', 'voiture'], 運転しない: ['うんてんしない', 'ne pas conduire'], 週末: ['しゅうまつ', 'week-end'], 部屋: ['へや', 'chambre, pièce'],
      片付けよう: ['かたづけよう', 'ranger (intention)'], 母: ['はは', 'ma mère'], 手紙: ['てがみ', 'lettre'], 書こう: ['かこう', 'écrire (intention)'], 外国: ['がいこく', 'pays étranger'], 住んだ: ['すんだ', 'a habité'], 学校: ['がっこう', 'école'], 休んだ: ['やすんだ', 's’est absenté, s’est reposé'],
    },
  },

  'g4-4': {
    ajouts: [{
      regle: 'koto-ni-suru',
      question: {
        demande: 'Après réflexion, j’ai décidé de vendre ma voiture.', phrase: '車を[]。',
        consigne: 'Dis que tu as pris cette décision toi-même, à partir de *｛売|う｝る*. Termine au passé, à la forme polie.',
        reponse: '｛売|う｝ることにしました', autres: ['｛売|う｝る事にしました', '｛売|う｝ることにしたんです', '｛売|う｝ることに｛決|き｝めました'],
        pourquoi: 'La forme du dictionnaire, puis ことにしました : la décision vient de toi.',
        erreurs: {
          '｛売|う｝る': 'Le verbe est à la bonne forme. Il manque la décision.', '｛売|う｝りました': 'Cette phrase dit que la voiture est déjà vendue. Ici, tu as seulement pris la décision.',
          '｛売|う｝ることになりました': 'Cette phrase présente la décision comme venue d’ailleurs. Ici, c’est toi qui décides.', '｛売|う｝ることにします': 'Cette fin sert au moment où tu décides. Ici, la décision est déjà prise.',
          '｛売|う｝ったことにしました': 'Devant ことにする, garde la forme du dictionnaire.',
        },
      },
      reprise: {
        demande: 'Je suis trop fatigué : j’ai décidé de ne pas étudier ce soir.', phrase: '今夜は[]。',
        consigne: 'Dis que tu as pris cette décision toi-même, à partir de *｛勉強|べんきょう｝する*. Termine au passé, à la forme polie.',
        reponse: '｛勉強|べんきょう｝しないことにしました', autres: ['｛勉強|べんきょう｝しない事にしました', '｛勉強|べんきょう｝しないことにしたんです', '｛勉強|べんきょう｝しないことに｛決|き｝めました'],
        pourquoi: 'La forme en ない, puis ことにしました : tu as décidé de ne pas le faire.',
        erreurs: {
          '｛勉強|べんきょう｝しない': 'Le verbe est à la bonne forme. Il manque la décision.', '｛勉強|べんきょう｝しません': 'Cette phrase annonce que tu n’étudieras pas, sans parler de ta décision.',
          '｛勉強|べんきょう｝しないことになりました': 'Cette phrase présente la décision comme venue d’ailleurs. Ici, c’est toi qui décides.', '｛勉強|べんきょう｝することにしました': 'Tu dis le contraire : que tu as décidé d’étudier.',
        },
      },
    }],
    lexique: { 売る: ['うる', 'vendre'], 今夜: ['こんや', 'ce soir'], 勉強しない: ['べんきょうしない', 'ne pas étudier'] },
  },

  'g4-5': {
    ajouts: [{
      regle: 'you-ni-naru',
      question: {
        demande: 'Avant, j’en étais incapable. Maintenant, j’arrive à jouer de la guitare.', phrase: 'ギターが[]。',
        consigne: 'Dis que cette capacité est nouvelle, à partir de *｛弾|ひ｝く* (jouer d’un instrument). Termine au passé, à la forme polie.',
        reponse: '｛弾|ひ｝けるようになりました', autres: ['｛弾|ひ｝ける様になりました', '｛弾|ひ｝けるようになったんです'],
        pourquoi: '｛弾|ひ｝く devient ｛弾|ひ｝ける, « pouvoir jouer ». ようになりました montre le changement.',
        erreurs: {
          '｛弾|ひ｝ける': 'Cette forme dit « pouvoir jouer ». Il manque le changement.', '｛弾|ひ｝けます': 'Cette phrase dit que tu sais jouer, sans montrer que c’est nouveau.',
          '｛弾|ひ｝くようになりました': 'Cette phrase dit que tu t’es mis à jouer. Pour une capacité, mets d’abord le verbe au potentiel.', '｛弾|ひ｝けるようにしました': 'する montre un effort. なる montre le changement obtenu.', '｛弾|ひ｝けるになりました': 'Entre un verbe et になりました, il faut よう.',
        },
      },
      reprise: {
        demande: 'Mon fils ne savait pas écrire son nom. Maintenant, il y arrive.', phrase: '息子は名前が[]。',
        consigne: 'Dis que cette capacité est nouvelle, à partir de *｛書|か｝く*. Termine au passé, à la forme polie.',
        reponse: '｛書|か｝けるようになりました', autres: ['｛書|か｝ける様になりました', '｛書|か｝けるようになったんです'],
        pourquoi: '｛書|か｝く devient ｛書|か｝ける, « pouvoir écrire ». ようになりました montre le changement.',
        erreurs: {
          '｛書|か｝ける': 'Cette forme dit « pouvoir écrire ». Il manque le changement.', '｛書|か｝けます': 'Cette phrase dit qu’il sait écrire, sans montrer que c’est nouveau.',
          '｛書|か｝くようになりました': 'Cette phrase dit qu’il s’est mis à écrire. Pour une capacité, mets d’abord le verbe au potentiel.', '｛書|か｝けるようにしました': 'する montre un effort. なる montre le changement obtenu.', '｛書|か｝けるになりました': 'Entre un verbe et になりました, il faut よう.',
        },
      },
    }],
    lexique: { ギター: ['ぎたー', 'guitare'], 弾ける: ['ひける', 'pouvoir jouer (d’un instrument)'], 息子: ['むすこ', 'mon fils'], 名前: ['なまえ', 'nom'], 書ける: ['かける', 'pouvoir écrire'] },
  },

  'g4-6': {
    ajouts: [{
      regle: 'te-shimau',
      question: {
        demande: 'Zut, je me suis trompé d’heure.', phrase: '時間を[]。',
        consigne: 'Montre ton regret à partir de *｛間違|まちが｝える*. Termine au passé, à la forme polie.',
        reponse: '｛間違|まちが｝えてしまいました', autres: ['｛間違|まちが｝えちゃいました', '｛間違|まちが｝えてしまったんです', '｛間違|まちが｝えちゃったんです'],
        pourquoi: 'La forme en て, puis しまいました : c’est arrivé, et tu le regrettes.',
        erreurs: {
          '｛間違|まちが｝えて': 'Le verbe est bien formé. Il manque la fin qui montre ton regret.', '｛間違|まちが｝えました': 'Cette phrase raconte le fait, sans montrer ton regret.',
          '｛間違|まちが｝えてしまいます': 'Cette fin parle du présent ou du futur. Ici, l’erreur est faite.', '｛間違|まちが｝えしまいました': 'Mets le verbe à la forme en て devant しまいました.',
        },
      },
      reprise: {
        demande: 'Il a plu. Malheureusement, mes vêtements se sont salis.', phrase: '雨で服が[]。',
        consigne: 'Montre ton regret à partir de *｛汚|よご｝れる*. Termine au passé, à la forme polie.',
        reponse: '｛汚|よご｝れてしまいました', autres: ['｛汚|よご｝れちゃいました', '｛汚|よご｝れてしまったんです', '｛汚|よご｝れちゃったんです'],
        pourquoi: 'てしまいました montre ici que tu regrettes ce qui est arrivé. ｛汚|よご｝れる est du groupe 2 : on enlève る et on ajoute て.',
        erreurs: {
          '｛汚|よご｝れて': 'Le verbe est bien formé. Il manque la fin qui montre ton regret.', '｛汚|よご｝れました': 'Cette phrase raconte le fait, sans montrer ton regret.',
          '｛汚|よご｝れてしまいます': 'Cette fin parle du présent ou du futur. Ici, c’est déjà arrivé.', '｛汚|よご｝れしまいました': 'Mets le verbe à la forme en て devant しまいました.',
        },
      },
    }],
    lexique: { 時間: ['じかん', 'heure, temps'], 間違えて: ['まちがえて', 'se tromper (forme en て)'], 服: ['ふく', 'vêtements'], 汚れて: ['よごれて', 'se salir (forme en て)'] },
  },

  'g4-7': {
    ajouts: [
      {
        regle: 'te-oku',
        question: {
          demande: 'Avant l’examen, je vais lire le manuel pour être prêt.', phrase: '試験の前に、教科書を[]。',
          consigne: 'Montre que tu te prépares, à partir de *｛読|よ｝む*.' + POLI,
          reponse: '｛読|よ｝んでおきます', autres: ['｛読|よ｝んで｛置|お｝きます', '｛読|よ｝んどきます', '｛読|よ｝んでおくつもりです'],
          pourquoi: 'La forme en て, puis おきます : tu le fais maintenant, en prévision de l’examen.',
          erreurs: {
            '｛読|よ｝んで': 'Le verbe est bien formé. Il manque la fin qui montre la préparation.', '｛読|よ｝みます': 'Cette phrase annonce la lecture, sans montrer qu’elle sert à te préparer.',
            '｛読|よ｝んであります': 'Cette phrase décrit un résultat déjà obtenu. Ici, tu vas le faire.', '｛読|よ｝みおきます': 'Mets le verbe à la forme en て devant おきます.', '｛読|よ｝んておきます': 'Après ん, て devient で.',
          },
        },
        reprise: {
          demande: 'Avant l’arrivée de mes amis, je vais mettre les boissons au frais.', phrase: '友だちが来る前に、飲み物を[]。',
          consigne: 'Montre que tu te prépares, à partir de *｛冷|ひ｝やす*.' + POLI,
          reponse: '｛冷|ひ｝やしておきます', autres: ['｛冷|ひ｝やして｛置|お｝きます', '｛冷|ひ｝やしときます', '｛冷|ひ｝やしておくつもりです'],
          pourquoi: 'ておきます dit que tu le fais à l’avance, pour être prêt. ｛冷|ひ｝やす finit par す, qui devient して : ｛冷|ひ｝やして.',
          erreurs: {
            '｛冷|ひ｝やして': 'Le verbe est bien formé. Il manque la fin qui montre la préparation.', '｛冷|ひ｝やします': 'Cette phrase annonce l’action, sans montrer que tu prépares la venue de tes amis.',
            '｛冷|ひ｝やしてあります': 'Cette phrase décrit un résultat déjà obtenu. Ici, tu vas le faire.', '｛冷|ひ｝やしおきます': 'Mets le verbe à la forme en て devant おきます.',
          },
        },
      },
      {
        regle: 'te-aru',
        question: {
          demande: 'Quelqu’un a planté des fleurs dans le jardin, et elles y sont.', phrase: '庭に花が[]。',
          consigne: 'Décris le résultat de ce travail, à partir de *｛植|う｝える*.' + POLI,
          reponse: '｛植|う｝えてあります', autres: ['｛植|う｝えてあるんです'],
          pourquoi: 'La forme en て, puis あります : quelqu’un l’a fait exprès, et le résultat est là.',
          erreurs: {
            '｛植|う｝えて': 'Le verbe est bien formé. Il manque la fin qui montre le résultat.', '｛植|う｝えています': 'Avec ｛植|う｝える, います dit que quelqu’un est en train de planter.',
            '｛植|う｝えました': 'Cette phrase raconte l’action. Ici, on décrit ce qu’on voit maintenant.', '｛植|う｝えておきます': 'Cette phrase annonce une préparation à venir. Ici, c’est déjà fait.',
            '｛植|う｝えられています': 'Cette phrase est juste, au passif. Ici, entraîne-toi à garder le verbe ｛植|う｝える à la forme en て.',
          },
        },
        reprise: {
          demande: 'Devant la gare, il y a un vélo que quelqu’un a garé là.', phrase: '駅の前に自転車が[]。',
          consigne: 'Décris le résultat de cette action, à partir de *｛止|と｝める*.' + POLI,
          reponse: '｛止|と｝めてあります', autres: ['｛停|と｝めてあります', '｛駐|と｝めてあります', '｛止|と｝めてあるんです'],
          pourquoi: '｛止|と｝める devient ｛止|と｝めて, puis あります montre que le vélo est resté là où on l’a mis.',
          erreurs: {
            '｛止|と｝めて': 'Le verbe est bien formé. Il manque la fin qui montre le résultat.', '｛止|と｝めています': 'Avec ｛止|と｝める, います parle de la personne qui gare le vélo.',
            '｛止|と｝めました': 'Cette phrase raconte l’action. Ici, on décrit ce qu’on voit maintenant.', '｛止|と｝まっています': 'Cette phrase emploie ｛止|と｝まる et dit que le vélo est arrêté. Pars de ｛止|と｝める pour montrer que quelqu’un l’a garé.',
          },
        },
      },
      {
        regle: 'made-ni',
        question: {
          demande: 'J’achèterai du lait, au plus tard à la fermeture du magasin.', phrase: '店が[]、牛乳を買います。',
          consigne: 'Donne l’échéance à ne pas dépasser, à partir de *｛閉|し｝まる*.',
          reponse: '｛閉|し｝まるまでに', autres: ['｛閉|し｝まるまでには'],
          pourquoi: 'L’achat se fait une fois, avant une limite : までに, après la forme du dictionnaire.',
          erreurs: {
            '｛閉|し｝まるまで': 'まで dirait que l’achat dure jusqu’à la fermeture. Pour une échéance, ajoute に.', '｛閉|し｝まる': 'Le verbe est à la bonne forme. Il manque l’échéance.',
            '｛閉|し｝まる｛前|まえ｝に': 'Cette réponse dit seulement « avant ». Ici, présente la fermeture comme une échéance.', '｛閉|し｝まりますまでに': 'Devant までに, prends la forme du dictionnaire, sans ます.', '｛閉|し｝まったまでに': 'Devant までに, garde la forme du dictionnaire, même pour une action achevée.',
          },
        },
        reprise: {
          demande: 'J’attends ici jusqu’à ce que la pluie s’arrête.', phrase: '雨が[]、ここで待ちます。',
          consigne: 'Dis jusqu’à quand dure l’attente, à partir de *やむ*.',
          reponse: 'やむまで', autres: ['止むまで'],
          pourquoi: 'L’attente dure sans interruption : まで, après la forme du dictionnaire.',
          erreurs: {
            やむまでに: 'までに fixe une échéance pour une action ponctuelle. L’attente, elle, dure : まで.', やむ: 'Le verbe est à la bonne forme. Il manque « jusqu’à ».', やみますまで: 'Devant まで, prends la forme du dictionnaire, sans ます.', やんだまで: 'Devant まで, garde la forme du dictionnaire.',
          },
        },
      },
    ],
    lexique: {
      試験: ['しけん', 'examen'], 教科書: ['きょうかしょ', 'manuel scolaire'], 友だち: ['ともだち', 'ami'], 冷やして: ['ひやして', 'mettre au frais (forme en て)'], 庭: ['にわ', 'jardin'], 花: ['はな', 'fleur'], 植えて: ['うえて', 'planter (forme en て)'],
      駅: ['えき', 'gare'], 自転車: ['じてんしゃ', 'vélo'], 止めて: ['とめて', 'garer, arrêter (forme en て)'], 店: ['みせ', 'magasin'], 閉まる: ['しまる', 'fermer, se fermer'], 牛乳: ['ぎゅうにゅう', 'lait'], 買います: ['かいます', 'acheter'],
      雨: ['あめ', 'pluie'], やむ: ['やむ', 's’arrêter (pluie, neige)'],
    },
  },

  'g4-8': {
    ajouts: [{
      regle: 'to-iu',
      question: {
        demande: 'Je pense que la santé est importante.', phrase: '健康は[]。',
        consigne: 'Donne ton avis à partir de *｛大切|たいせつ｝* et de *｛思|おも｝う*.' + POLI,
        reponse: '｛大切|たいせつ｝だと｛思|おも｝います', autres: ['｛大切|たいせつ｝だと｛思|おも｝っています', '｛大切|たいせつ｝だと｛思|おも｝ってます', '｛大切|たいせつ｝だと｛思|おも｝うんです'],
        pourquoi: 'Devant と｛思|おも｝います, « je pense que », la phrase se met à une forme simple. ｛大切|たいせつ｝ est un adjectif en な : il lui faut だ.',
        erreurs: {
          '｛大切|たいせつ｝だ': 'Cette moitié dit « c’est important ». Il manque « je pense que ».', '｛大切|たいせつ｝と｛思|おも｝います': 'Il manque だ devant と.', '｛大切|たいせつ｝です': 'Cette phrase affirme un fait, sans dire que c’est ton avis.',
          '｛大切|たいせつ｝ですと｛思|おも｝います': 'Devant と｛思|おも｝います, prends la forme neutre だ, pas です.', '｛大切|たいせつ｝なと｛思|おも｝います': 'な relie l’adjectif à un nom. Devant と, mets だ.',
        },
      },
      reprise: {
        demande: 'Je pense que le prochain bus aura du retard.', phrase: '次のバスは[]。',
        consigne: 'Donne ton avis à partir de *｛遅|おく｝れる* et de *｛思|おも｝う*.' + POLI,
        reponse: '｛遅|おく｝れると｛思|おも｝います', autres: ['｛遅|おく｝れると｛思|おも｝っています', '｛遅|おく｝れると｛思|おも｝ってます', '｛遅|おく｝れると｛思|おも｝うんです'],
        pourquoi: 'Devant と｛思|おも｝います, « je pense que », la phrase se met à une forme simple. ｛遅|おく｝れる est un verbe : il n’a pas besoin de だ.',
        erreurs: {
          '｛遅|おく｝れる': 'Cette moitié dit « il aura du retard ». Il manque « je pense que ».', '｛遅|おく｝れます': 'Cette phrase affirme un fait, sans dire que c’est ton avis.', '｛遅|おく｝れるだと｛思|おも｝います': 'だ suit un nom ou un adjectif en な, jamais un verbe.',
          '｛遅|おく｝れますと｛思|おも｝います': 'Devant と｛思|おも｝います, prends la forme neutre, sans ます.', '｛遅|おく｝れる｛思|おも｝います': 'Il manque と entre ton avis et ｛思|おも｝います.',
        },
      },
    }],
    lexique: { 健康: ['けんこう', 'santé'], 大切: ['たいせつ', 'important'], バス: ['ばす', 'bus'], 遅れる: ['おくれる', 'être en retard'] },
  },

  'g4-11': {
    ajouts: [{
      regle: 'tara-ii',
      question: {
        demande: 'Devant la machine, tu demandes : « Sur quel bouton devrais-je appuyer ? »', phrase: 'どのボタンを[]。',
        consigne: 'Demande conseil à partir de *｛押|お｝す*. Écris toute la fin de la question, à la forme polie.',
        reponse: '｛押|お｝したらいいですか', autres: ['｛押|お｝したらよいですか', '｛押|お｝したらいいんですか', '｛押|お｝したらいいでしょうか', '｛押|お｝せばいいですか', '｛押|お｝せばいいんですか', '｛押|お｝せばいいでしょうか', '｛押|お｝すといいですか'],
        pourquoi: 'たらいいですか demande un conseil : « est-ce que je devrais… ? ». ｛押|お｝す devient ｛押|お｝した à la forme en た, puis on ajoute ら.',
        erreurs: {
          '｛押|お｝したら': 'Cette moitié dit « si j’appuie ». Il manque la demande de conseil.', '｛押|お｝したらいいです': 'Tu donnes le conseil. Pour le demander, ajoute か.',
          '｛押|お｝してもいいですか': 'Cette phrase demande la permission. Ici, tu demandes un conseil.', '｛押|お｝しますか': 'Cette phrase demande ce que l’autre va faire, sans demander conseil.',
        },
      },
      reprise: {
        demande: 'Tu prépares un voyage : « À quelle heure devrais-je partir ? »', phrase: '何時に[]。',
        consigne: 'Demande conseil à partir de *｛出発|しゅっぱつ｝する*. Écris toute la fin de la question, à la forme polie.',
        reponse: '｛出発|しゅっぱつ｝したらいいですか', autres: ['｛出発|しゅっぱつ｝したらよいですか', '｛出発|しゅっぱつ｝したらいいんですか', '｛出発|しゅっぱつ｝したらいいでしょうか', '｛出発|しゅっぱつ｝すればいいですか', '｛出発|しゅっぱつ｝すればいいんですか', '｛出発|しゅっぱつ｝すればいいでしょうか', '｛出発|しゅっぱつ｝するといいですか'],
        pourquoi: 'たらいいですか demande un conseil : « est-ce que je devrais… ? ». ｛出発|しゅっぱつ｝する devient ｛出発|しゅっぱつ｝した à la forme en た, puis on ajoute ら.',
        erreurs: {
          '｛出発|しゅっぱつ｝したら': 'Cette moitié dit « si je pars ». Il manque la demande de conseil.', '｛出発|しゅっぱつ｝したらいいです': 'Tu donnes le conseil. Pour le demander, ajoute か.',
          '｛出発|しゅっぱつ｝してもいいですか': 'Cette phrase demande la permission. Ici, tu demandes un conseil.', '｛出発|しゅっぱつ｝しますか': 'Cette phrase demande ce que l’autre va faire, sans demander conseil.',
        },
      },
    }],
    lexique: { どの: ['どの', 'quel (parmi plusieurs)'], ボタン: ['ぼたん', 'bouton'], 押したら: ['おしたら', 'si on appuie'], 何時: ['なんじ', 'quelle heure'], 出発したら: ['しゅっぱつしたら', 'si on part'] },
  },

  'g4-12': {
    ajouts: [{
      regle: 'you-ni-but',
      question: {
        demande: 'Il y a de la neige. Je marche lentement pour ne pas tomber.', phrase: '雪の日は、[]、ゆっくり歩きます。',
        consigne: 'Dis ce que tu cherches à éviter, à partir de *｛転|ころ｝ぶ*.',
        reponse: '｛転|ころ｝ばないように', autres: ['｛転|ころ｝ばない様に', '｛転|ころ｝ばないよう'],
        pourquoi: 'La forme en ない, puis ように : tu fais en sorte que cela n’arrive pas.',
        erreurs: {
          '｛転|ころ｝ばない': 'Le verbe est à la bonne forme. Il manque le but.', '｛転|ころ｝ばないために': 'Tomber ne dépend pas de ta volonté : pour l’éviter, on emploie ように.',
          '｛転|ころ｝ぶように': 'Tu dis le contraire : que tu cherches à tomber.', '｛転|ころ｝びないように': 'À la forme négative, ぶ devient ば : ｛転|ころ｝ばない.',
        },
      },
      reprise: {
        demande: 'Je pars tôt de la maison pour arriver à temps au train.', phrase: '電車に[]、早く家を出ます。',
        consigne: 'Dis le résultat que tu vises, à partir de *｛間|ま｝に｛合|あ｝う*.',
        reponse: '｛間|ま｝に｛合|あ｝うように', autres: ['｛間|ま｝に｛合|あ｝う様に', '｛間|ま｝に｛合|あ｝うよう'],
        pourquoi: 'Être à temps est un résultat que tu vises : la forme du dictionnaire, puis ように.',
        erreurs: {
          '｛間|ま｝に｛合|あ｝う': 'Le verbe est à la bonne forme. Il manque le but.', '｛間|ま｝に｛合|あ｝うために': 'Être à temps ne dépend pas seulement de ta volonté : pour ce résultat, on emploie ように.',
          '｛間|ま｝に｛合|あ｝いますように': 'Cette forme exprime un vœu : « pourvu que ce soit à temps ! ». Ici, prends la forme neutre.', '｛間|ま｝に｛合|あ｝わないように': 'Tu dis le contraire : que tu cherches à manquer le train.',
        },
      },
    }],
    lexique: { 雪の日: ['ゆきのひ', 'jour de neige'], 転ばない: ['ころばない', 'ne pas tomber'], ゆっくり: ['ゆっくり', 'lentement'], 歩きます: ['あるきます', 'marcher'], 電車: ['でんしゃ', 'train'], 間に合う: ['まにあう', 'être à temps'], 出ます: ['でます', 'sortir, quitter'] },
  },

  'g4-13': {
    ajouts: [{
      regle: 'you-ni-iu',
      question: {
        demande: 'J’ai dit à ma petite sœur de manger des légumes.', phrase: '妹に野菜を[]。',
        consigne: 'Rapporte la consigne sans citer les mots exacts, à partir de *｛食|た｝べる* et de *｛言|い｝う*. Termine au passé, à la forme polie.',
        reponse: '｛食|た｝べるように｛言|い｝いました', autres: ['｛食|た｝べる様に｛言|い｝いました', '｛食|た｝べるようにと｛言|い｝いました'],
        pourquoi: 'La forme du dictionnaire, puis ように｛言|い｝いました : tu rapportes ce que l’autre doit faire.',
        erreurs: {
          '｛食|た｝べるように': 'La consigne est bien formée. Il manque « j’ai dit ».', '｛食|た｝べると｛言|い｝いました': 'Cette phrase rapporte une affirmation : « j’ai dit que j’en mangerais ».',
          '｛食|た｝べてように｛言|い｝いました': 'Devant ように, prends la forme du dictionnaire.', '｛食|た｝べないように｛言|い｝いました': 'Tu rapportes le contraire : de ne pas en manger.', '｛食|た｝べなさいと｛言|い｝いました': 'Cette phrase cite l’ordre mot pour mot. Ici, rapporte la consigne sans la citer.',
        },
      },
      reprise: {
        demande: 'Ma mère m’a dit de ne pas toucher à cette photo.', phrase: '母は私に、この写真に[]。',
        consigne: 'Rapporte la consigne sans citer les mots exacts, à partir de *｛触|さわ｝る* et de *｛言|い｝う*. Termine au passé, à la forme polie.',
        reponse: '｛触|さわ｝らないように｛言|い｝いました', autres: ['｛触|さわ｝らない様に｛言|い｝いました', '｛触|さわ｝らないようにと｛言|い｝いました'],
        pourquoi: 'La forme en ない, puis ように｛言|い｝いました : elle rapporte ce qu’il ne faut pas faire.',
        erreurs: {
          '｛触|さわ｝らないように': 'La consigne est bien formée. Il manque « elle a dit ».', '｛触|さわ｝らないと｛言|い｝いました': 'Cette phrase rapporte une affirmation : « elle a dit qu’elle n’y toucherait pas ».',
          '｛触|さわ｝るように｛言|い｝いました': 'Tu rapportes le contraire : d’y toucher.', '｛触|さわ｝るなと｛言|い｝いました': 'Cette phrase cite l’ordre mot pour mot, sur un ton sec. Ici, rapporte la consigne sans la citer.',
        },
      },
    }],
    lexique: { 妹: ['いもうと', 'ma petite sœur'], 野菜: ['やさい', 'légumes'], 食べる: ['たべる', 'manger'], 私: ['わたし', 'moi, je'], この: ['この', 'ce, cette'], 写真: ['しゃしん', 'photo'], 触らない: ['さわらない', 'ne pas toucher'] },
  },

  'g4-15': {
    ajouts: [
      {
        regle: 'hazu',
        question: {
          demande: 'D’après le suivi, le colis devrait arriver aujourd’hui.', phrase: '荷物は今日[]。',
          consigne: 'Exprime une attente fondée sur une information sûre, à partir de *｛届|とど｝く*.' + POLI,
          reponse: '｛届|とど｝くはずです', autres: ['｛届|とど｝く｛筈|はず｝です', '｛届|とど｝くはずなんです'],
          pourquoi: 'La forme neutre du verbe, puis はずです : tu as une bonne raison de t’y attendre.',
          erreurs: {
            '｛届|とど｝く': 'Le verbe est à la bonne forme. Il manque l’attente fondée.', '｛届|とど｝きます': 'Cette phrase annonce le fait, sans montrer que tu le déduis.', '｛届|とど｝くのはずです': 'の suit un nom. Après un verbe, mets directement はずです.',
            '｛届|とど｝くつもりです': 'つもり exprime l’intention de quelqu’un. Un colis n’a pas d’intention.', '｛届|とど｝くかもしれません': 'Cette phrase exprime une simple possibilité. Ici, tu as une information sûre.',
          },
        },
        reprise: {
          demande: 'D’après le plan, le nouvel hôtel devrait être pratique.', phrase: '新しいホテルは[]。',
          consigne: 'Exprime une attente fondée sur une information sûre, à partir de *｛便利|べんり｝*.' + POLI,
          reponse: '｛便利|べんり｝なはずです', autres: ['｛便利|べんり｝な｛筈|はず｝です', '｛便利|べんり｝なはずなんです'],
          pourquoi: 'はずです dit que tu as une bonne raison de le croire : ici, le plan. ｛便利|べんり｝ est un adjectif en な : il garde な devant はず.',
          erreurs: {
            '｛便利|べんり｝な': 'L’adjectif est à la bonne forme. Il manque l’attente fondée.', '｛便利|べんり｝です': 'Cette phrase affirme un fait, sans montrer que tu le déduis.', '｛便利|べんり｝はずです': 'Il manque な entre l’adjectif et はず.',
            '｛便利|べんり｝のはずです': 'の suit un nom. Après ｛便利|べんり｝, mets な.', '｛便利|べんり｝かもしれません': 'Cette phrase exprime une simple possibilité. Ici, tu as une information sûre.',
          },
        },
      },
      {
        regle: 'kamoshirenai',
        question: {
          demande: 'Je ne trouve plus mon portefeuille. Il est peut-être dans la voiture.', phrase: '財布は車の中に[]。',
          consigne: 'Exprime une simple possibilité à partir de *ある*.' + POLI,
          reponse: 'あるかもしれません', autres: ['あるかもしれないです', 'あるかも知れないです'],
          pourquoi: 'La forme neutre du verbe, puis かもしれません : c’est possible, sans plus.',
          erreurs: {
            ある: 'Le verbe est à la bonne forme. Il manque « peut-être ».', あるかも: 'Entre amis, cela suffit. À la forme polie, termine par しれません.', あります: 'Cette phrase affirme que le portefeuille y est.',
            あるはずです: 'Cette phrase dit que tu as une bonne raison d’y croire. Ici, tu n’es pas sûr.', ありますかもしれません: 'Devant かもしれません, prends la forme neutre ある.', あるでしょう: 'Cette phrase dit « probablement ». Ici, c’est seulement possible.',
          },
        },
        reprise: {
          demande: 'On perdra peut-être le match de demain.', phrase: '明日の試合に[]。',
          consigne: 'Exprime une simple possibilité à partir de *｛負|ま｝ける*.' + POLI,
          reponse: '｛負|ま｝けるかもしれません', autres: ['｛負|ま｝けるかもしれないです', '｛負|ま｝けるかも知れないです'],
          pourquoi: 'かもしれません veut dire « peut-être ». Le verbe reste à une forme simple devant lui : ｛負|ま｝ける, sans ます.',
          erreurs: {
            '｛負|ま｝ける': 'Le verbe est à la bonne forme. Il manque « peut-être ».', '｛負|ま｝けるかも': 'Entre amis, cela suffit. À la forme polie, termine par しれません.', '｛負|ま｝けます': 'Cette phrase affirme que vous perdrez.',
            '｛負|ま｝けるはずです': 'Cette phrase dit que tu as une bonne raison d’y croire. Ici, c’est seulement possible.', '｛負|ま｝けますかもしれません': 'Devant かもしれません, prends la forme neutre, sans ます.', '｛負|ま｝けるでしょう': 'Cette phrase dit « probablement ». Ici, c’est seulement possible.',
          },
        },
      },
      {
        regle: 'you-da',
        question: {
          demande: 'L’appartement d’à côté est vide. Le voisin semble avoir déménagé.', phrase: '隣の人は[]。',
          consigne: 'Tire une conclusion de ce que tu vois, à partir de *｛引|ひ｝っ｛越|こ｝す*. L’action est passée.' + POLI,
          reponse: '｛引|ひ｝っ｛越|こ｝したようです', autres: ['｛引|ひ｝っ｛越|こ｝した様です', '｛引|ひ｝っ｛越|こ｝したみたいです', '｛引|ひ｝っ｛越|こ｝したようなんです', '｛引|ひ｝っ｛越|こ｝したらしいです'],
          pourquoi: 'La forme neutre du passé, puis ようです : les indices te mènent à cette conclusion.',
          erreurs: {
            '｛引|ひ｝っ｛越|こ｝した': 'Le verbe est à la bonne forme. Il manque « il semble que ».', '｛引|ひ｝っ｛越|こ｝しました': 'Cette phrase affirme le fait, sans montrer que tu le déduis.', '｛引|ひ｝っ｛越|こ｝すようです': 'Cette phrase dit qu’il semble sur le point de déménager. Ici, c’est déjà fait.',
            '｛引|ひ｝っ｛越|こ｝したそうです': 'Cette phrase rapporte ce qu’on t’a dit. Ici, tu conclus à partir de ce que tu vois.', '｛引|ひ｝っ｛越|こ｝したのようです': 'の suit un nom. Après un verbe, mets directement ようです.',
          },
        },
        reprise: {
          demande: 'Yamada n’est toujours pas là. Cette personne semble s’être trompée de route.', phrase: '山田さんは道を[]。',
          consigne: 'Tire une conclusion de la situation, à partir de *｛間違|まちが｝える*. L’action est passée.' + POLI,
          reponse: '｛間違|まちが｝えたようです', autres: ['｛間違|まちが｝えた様です', '｛間違|まちが｝えたみたいです', '｛間違|まちが｝えたようなんです', '｛間違|まちが｝えたらしいです'],
          pourquoi: '｛間違|まちが｝えた est la forme neutre du passé, puis ようです montre que tu le déduis.',
          erreurs: {
            '｛間違|まちが｝えた': 'Le verbe est à la bonne forme. Il manque « il semble que ».', '｛間違|まちが｝えました': 'Cette phrase affirme le fait, sans montrer que tu le déduis.', '｛間違|まちが｝えるようです': 'Cette phrase ne situe pas l’erreur dans le passé. Mets la forme en た.',
            '｛間違|まちが｝えたそうです': 'Cette phrase rapporte ce qu’on t’a dit. Ici, tu conclus toi-même.', '｛間違|まちが｝えたのようです': 'の suit un nom. Après un verbe, mets directement ようです.',
          },
        },
      },
    ],
    lexique: {
      荷物: ['にもつ', 'colis, bagage'], 届く: ['とどく', 'arriver (colis, lettre)'], 新しい: ['あたらしい', 'nouveau'], ホテル: ['ほてる', 'hôtel'], 便利: ['べんり', 'pratique'], 財布: ['さいふ', 'portefeuille'], 試合: ['しあい', 'match'], 負ける: ['まける', 'perdre (un match)'],
      隣: ['となり', 'à côté, voisin'], 引っ越した: ['ひっこした', 'a déménagé'], 間違えた: ['まちがえた', 's’est trompé de'],
    },
  },

  'g4-16': {
    ajouts: [
      {
        regle: 'tokoro',
        question: {
          demande: 'On t’appelle. Tu réponds que tu es en plein rangement de ta chambre.', phrase: '今、部屋を[]。',
          consigne: 'Insiste sur le moment précis où en est l’action, à partir de *｛片付|かたづ｝ける*.' + POLI,
          reponse: '｛片付|かたづ｝けているところです', autres: ['｛片付|かたづ｝けてるところです', '｛片付|かたづ｝けている所です', '｛片付|かたづ｝けてる所です', '｛片付|かたづ｝けているところなんです', '｛片付|かたづ｝けてるところなんです'],
          pourquoi: 'ている montre l’action en cours, et ところです dit que tu es à ce moment précis.',
          erreurs: {
            '｛片付|かたづ｝けている': 'L’action est bien en cours. Il manque la fin qui insiste sur le moment.', '｛片付|かたづ｝けています': 'Cette phrase est juste, mais elle n’insiste pas sur le moment précis.',
            '｛片付|かたづ｝けるところです': 'Cette phrase dit que tu es sur le point de ranger. Ici, tu as commencé.', '｛片付|かたづ｝けたところです': 'Cette phrase dit que tu viens de finir. Ici, tu n’as pas fini.', '｛片付|かたづ｝けてところです': 'Il manque いる entre la forme en て et ところ.',
          },
        },
        reprise: {
          demande: 'On t’appelle. Tu réponds que tu es sur le point d’entrer dans ton bain.', phrase: '今からお風呂に[]。',
          consigne: 'Insiste sur le moment précis où en est l’action, à partir de *｛入|はい｝る*.' + POLI,
          reponse: '｛入|はい｝るところです', autres: ['｛入|はい｝る所です', '｛入|はい｝るところなんです'],
          pourquoi: 'La forme du dictionnaire, puis ところです : l’action va commencer tout de suite.',
          erreurs: {
            '｛入|はい｝る': 'Le verbe est à la bonne forme. Il manque la fin qui insiste sur le moment.', '｛入|はい｝ります': 'Cette phrase est juste, mais elle n’insiste pas sur le moment précis.',
            '｛入|はい｝っているところです': 'Cette phrase dit que tu es déjà dans le bain.', '｛入|はい｝ったところです': 'Cette phrase dit que tu viens d’y entrer.',
          },
        },
      },
      {
        regle: 'ta-bakari',
        question: {
          demande: 'Je ne connais pas encore le quartier : j’ai déménagé la semaine dernière seulement.', phrase: '先週[]。',
          consigne: 'Montre que c’est encore récent pour toi, à partir de *｛引|ひ｝っ｛越|こ｝す*.' + POLI,
          reponse: '｛引|ひ｝っ｛越|こ｝したばかりです', autres: ['｛引|ひ｝っ｛越|こ｝したばかりなんです', '｛引|ひ｝っ｛越|こ｝したばっかりです', '｛引|ひ｝っ｛越|こ｝したばっかりなんです'],
          pourquoi: 'La forme en た, puis ばかりです : pour toi, c’est encore tout récent.',
          erreurs: {
            '｛引|ひ｝っ｛越|こ｝した': 'Le verbe est à la bonne forme. Il manque la fin qui montre que c’est récent.', '｛引|ひ｝っ｛越|こ｝しました': 'Cette phrase raconte le fait, sans montrer que c’est encore récent pour toi.',
            '｛引|ひ｝っ｛越|こ｝すばかりです': 'Pour « venir de », mets la forme en た devant ばかり.', '｛引|ひ｝っ｛越|こ｝してばかりです': 'Après la forme en て, ばかり dit qu’on ne fait que cela. Ici, mets la forme en た.', '｛引|ひ｝っ｛越|こ｝したところです': 'ところ vise l’instant qui suit l’action. Une semaine après, on emploie ばかり.',
          },
        },
        reprise: {
          demande: 'Ma grande sœur est jeune mariée : elle s’est mariée le mois dernier seulement.', phrase: '姉は先月[]。',
          consigne: 'Montre que c’est encore récent, à partir de *｛結婚|けっこん｝する*.' + POLI,
          reponse: '｛結婚|けっこん｝したばかりです', autres: ['｛結婚|けっこん｝したばかりなんです', '｛結婚|けっこん｝したばっかりです', '｛結婚|けっこん｝したばっかりなんです'],
          pourquoi: 'たばかりです dit que c’est tout récent : « elle vient de se marier ». する devient した à la forme en た.',
          erreurs: {
            '｛結婚|けっこん｝した': 'Le verbe est à la bonne forme. Il manque la fin qui montre que c’est récent.', '｛結婚|けっこん｝しました': 'Cette phrase raconte le fait, sans montrer que c’est encore récent.',
            '｛結婚|けっこん｝するばかりです': 'Pour « venir de », mets la forme en た devant ばかり.', '｛結婚|けっこん｝してばかりです': 'Après la forme en て, ばかり dit qu’on ne fait que cela. Ici, mets la forme en た.', '｛結婚|けっこん｝したところです': 'ところ vise l’instant qui suit l’action. Un mois après, on emploie ばかり.',
          },
        },
      },
    ],
    lexique: {
      部屋: ['へや', 'chambre, pièce'], 片付けて: ['かたづけて', 'ranger (forme en て)'], お風呂: ['おふろ', 'bain'], 入る: ['はいる', 'entrer'], 引っ越した: ['ひっこした', 'a déménagé'], 姉: ['あね', 'ma grande sœur'], 先月: ['せんげつ', 'le mois dernier'], 結婚した: ['けっこんした', 's’est marié'],
    },
  },

  'g4-17': {
    ajouts: [{
      regle: 'te-miru',
      question: {
        demande: 'Un restaurant vient d’ouvrir. Je vais y aller, pour voir ce qu’il vaut.', phrase: '新しいレストランに[]。',
        consigne: 'Montre que tu essaies pour voir, à partir de *｛行|い｝く*.' + POLI,
        reponse: '｛行|い｝ってみます', autres: ['｛行|い｝って｛見|み｝ます', '｛行|い｝ってみるつもりです', '｛行|い｝ってみようと｛思|おも｝います'],
        pourquoi: '｛行|い｝く devient ｛行|い｝って, puis みます : tu le fais pour découvrir ce que cela donne.',
        erreurs: {
          '｛行|い｝って': 'Le verbe est bien formé. Il manque la fin qui montre l’essai.', '｛行|い｝きます': 'Cette phrase annonce que tu y vas, sans dire que c’est pour voir.', '｛行|い｝いてみます': '｛行|い｝く est une exception : sa forme en て est ｛行|い｝って.',
          '｛行|い｝こうとします': 'Cette phrase parle d’une tentative qui peut échouer. Ici, tu y vas pour découvrir.', '｛行|い｝ってみました': 'Cette fin parle du passé. Ici, tu n’y es pas encore allé.',
        },
      },
      reprise: {
        demande: 'À la bibliothèque, je vais essayer ce dictionnaire, pour voir s’il me convient.', phrase: 'この辞書を[]。',
        consigne: 'Montre que tu essaies pour voir, à partir de *｛使|つか｝う*.' + POLI,
        reponse: '｛使|つか｝ってみます', autres: ['｛使|つか｝って｛見|み｝ます', '｛使|つか｝ってみるつもりです', '｛使|つか｝ってみようと｛思|おも｝います'],
        pourquoi: 'てみます veut dire « essayer pour voir » : tu veux savoir si ce dictionnaire te convient. ｛使|つか｝う finit par う, qui devient って.',
        erreurs: {
          '｛使|つか｝って': 'Le verbe est bien formé. Il manque la fin qui montre l’essai.', '｛使|つか｝います': 'Cette phrase annonce que tu l’utilises, sans dire que c’est pour voir.', '｛使|つか｝いてみます': 'う devient って à la forme en て.',
          '｛使|つか｝おうとします': 'Cette phrase parle d’une tentative qui peut échouer. Ici, tu l’utilises pour te faire une idée.', '｛使|つか｝ってみました': 'Cette fin parle du passé. Ici, tu ne l’as pas encore essayé.',
        },
      },
    }],
    lexique: { レストラン: ['れすとらん', 'restaurant'], 行って: ['いって', 'aller (forme en て)'], 辞書: ['じしょ', 'dictionnaire'], 使って: ['つかって', 'utiliser (forme en て)'] },
  },

  'g4-18': {
    ajouts: [
      {
        regle: 'hodo-nai',
        question: {
          demande: 'Cet été est moins chaud que l’année dernière.', phrase: '今年の夏は[]。',
          consigne: 'Compare à partir de *｛去年|きょねん｝* et de *｛暑|あつ｝い*, avec une négation.' + POLI,
          reponse: '｛去年|きょねん｝ほど｛暑|あつ｝くないです', autres: ['｛去年|きょねん｝ほど｛暑|あつ｝くありません', '｛去年|きょねん｝ほどは｛暑|あつ｝くないです', '｛去年|きょねん｝ほどは｛暑|あつ｝くありません', '｛去年|きょねん｝｛程|ほど｝｛暑|あつ｝くないです', '｛去年|きょねん｝｛程|ほど｝｛暑|あつ｝くありません', '｛去年|きょねん｝の｛夏|なつ｝ほど｛暑|あつ｝くないです', '｛去年|きょねん｝の｛夏|なつ｝ほど｛暑|あつ｝くありません'],
          pourquoi: 'ほど suit le point de comparaison, puis la négation dit « pas à ce point ».',
          erreurs: {
            '｛暑|あつ｝くないです': 'L’adjectif est bien formé. Il manque la comparaison avec l’année dernière.', '｛去年|きょねん｝ほど': 'Il manque l’adjectif à la forme négative.', '｛去年|きょねん｝ほど｛暑|あつ｝いです': 'Dans cette comparaison, ほど demande une négation.',
            '｛去年|きょねん｝より｛暑|あつ｝いです': 'Cette phrase dit le contraire : plus chaud que l’année dernière.', '｛去年|きょねん｝より｛暑|あつ｝くないです': 'Pour dire « pas aussi chaud que », remplace より par ほど.', '｛去年|きょねん｝ほど｛暑|あつ｝いじゃないです': 'Un adjectif en い change sa fin : ｛暑|あつ｝くない.',
          },
        },
        reprise: {
          demande: 'Cette rivière n’est pas aussi profonde que la mer.', phrase: 'この川は[]。',
          consigne: 'Compare à partir de *｛海|うみ｝* et de *｛深|ふか｝い*.' + POLI,
          reponse: '｛海|うみ｝ほど｛深|ふか｝くないです', autres: ['｛海|うみ｝ほど｛深|ふか｝くありません', '｛海|うみ｝ほどは｛深|ふか｝くないです', '｛海|うみ｝ほどは｛深|ふか｝くありません', '｛海|うみ｝｛程|ほど｝｛深|ふか｝くないです', '｛海|うみ｝｛程|ほど｝｛深|ふか｝くありません'],
          pourquoi: 'ほど suit ｛海|うみ｝, le point de comparaison, puis ｛深|ふか｝い passe à la négation.',
          erreurs: {
            '｛深|ふか｝くないです': 'L’adjectif est bien formé. Il manque la comparaison avec la mer.', '｛海|うみ｝ほど': 'Il manque l’adjectif à la forme négative.', '｛海|うみ｝ほど｛深|ふか｝いです': 'Dans cette comparaison, ほど demande une négation.',
            '｛海|うみ｝より｛深|ふか｝いです': 'Cette phrase dit le contraire : plus profonde que la mer.', '｛海|うみ｝より｛深|ふか｝くないです': 'Pour dire « pas aussi profonde que », remplace より par ほど.', '｛海|うみ｝ほど｛深|ふか｝いじゃないです': 'Un adjectif en い change sa fin : ｛深|ふか｝くない.',
          },
        },
      },
      {
        regle: 'shika-nai',
        question: {
          demande: 'Dans le réfrigérateur, il n’y a que des œufs. C’est peu.', phrase: '冷蔵庫に[]。',
          consigne: 'Montre que c’est trop peu, à partir de *｛卵|たまご｝* et de *ある*.' + POLI,
          reponse: '｛卵|たまご｝しかありません', autres: ['｛卵|たまご｝しかないです', '｛玉子|たまご｝しかありません', '｛玉子|たまご｝しかないです', '｛卵|たまご｝しかないんです'],
          pourquoi: 'しか suit le nom et demande une négation : « rien, à part des œufs ».',
          erreurs: {
            '｛卵|たまご｝しか': 'しか demande une suite négative : il manque le verbe.', '｛卵|たまご｝しかあります': 'しか veut toujours une négation : ありません.', '｛卵|たまご｝だけあります': 'だけ compte sans montrer que c’est trop peu. Ici, emploie le mot qui demande une négation.',
            '｛卵|たまご｝がありません': 'Cette phrase dit qu’il n’y a pas d’œufs.', '｛卵|たまご｝がしかありません': 'しか remplace が : ne garde pas les deux.',
          },
        },
        reprise: {
          demande: 'Mon petit frère ne lit que des mangas, rien d’autre.', phrase: '弟は[]。',
          consigne: 'Montre que c’est trop limité, à partir de *｛漫画|まんが｝* et de *｛読|よ｝む*.' + POLI,
          reponse: '｛漫画|まんが｝しか｛読|よ｝みません', autres: ['｛漫画|まんが｝しか｛読|よ｝まないです', '｛漫画|まんが｝しか｛読|よ｝まないんです'],
          pourquoi: 'しか remplace を après le nom, et le verbe passe à la négation.',
          erreurs: {
            '｛漫画|まんが｝しか': 'しか demande une suite négative : il manque le verbe.', '｛漫画|まんが｝しか｛読|よ｝みます': 'しか veut toujours une négation : ｛読|よ｝みません.', '｛漫画|まんが｝だけ｛読|よ｝みます': 'だけ dit « seulement », sans le regret. Ici, emploie le mot qui demande une négation.',
            '｛漫画|まんが｝を｛読|よ｝みません': 'Cette phrase dit qu’il ne lit pas de mangas.', '｛漫画|まんが｝をしか｛読|よ｝みません': 'しか remplace を : ne garde pas les deux.',
          },
        },
      },
    ],
    lexique: { 今年: ['ことし', 'cette année'], 去年: ['きょねん', 'l’année dernière'], 暑くない: ['あつくない', 'pas chaud'], 川: ['かわ', 'rivière'], 海: ['うみ', 'mer'], 深くない: ['ふかくない', 'pas profond'], 冷蔵庫: ['れいぞうこ', 'réfrigérateur'], 卵: ['たまご', 'œuf'], 漫画: ['まんが', 'manga'], 読みません: ['よみません', 'ne pas lire'] },
  },

  'g4-19': {
    ajouts: [{
      regle: 'te-itadakemasen-ka',
      question: {
        demande: 'Il est tard. Demande à un collègue s’il pourrait te raccompagner jusqu’à la gare.', phrase: 'すみません、駅まで[]。',
        consigne: 'Demande ce service avec beaucoup de tact, à partir de *｛送|おく｝る* (raccompagner). Écris toute la fin de la question.',
        reponse: '｛送|おく｝っていただけませんか', autres: service('｛送|おく｝って', 'お｛送|おく｝り'),
        pourquoi: 'La forme en て, puis いただけませんか : « ne pourrais-je pas recevoir ce service de vous ? »',
        erreurs: {
          '｛送|おく｝って': 'Le verbe est bien formé. Il manque la demande polie.', '｛送|おく｝ってください': 'Cette demande est polie, mais directe. Ici, pose une question pleine de tact.', '｛送|おく｝っていただけません': 'Il manque か : sans lui, ce n’est plus une question.',
          '｛送|おく｝っていただきませんか': 'Ici, « pouvoir recevoir » se dit いただけ, avec け.', '｛送|おく｝ってくれませんか': 'Cette question convient avec un proche. Avec un collègue, montre plus de tact.', '｛送|おく｝ってもいいですか': 'Cette phrase demande si, toi, tu peux raccompagner l’autre.',
        },
      },
      reprise: {
        demande: 'À l’hôtel, demande à l’employé s’il pourrait appeler un taxi.', phrase: 'すみません、タクシーを[]。',
        consigne: 'Demande ce service avec beaucoup de tact, à partir de *｛呼|よ｝ぶ*. Écris toute la fin de la question.',
        reponse: '｛呼|よ｝んでいただけませんか', autres: service('｛呼|よ｝んで', 'お｛呼|よ｝び'),
        pourquoi: 'ていただけませんか est une demande très polie : « pourriez-vous… ? ». ｛呼|よ｝ぶ finit par ぶ, qui devient んで : ｛呼|よ｝んで.',
        erreurs: {
          '｛呼|よ｝んで': 'Le verbe est bien formé. Il manque la demande polie.', '｛呼|よ｝んでください': 'Cette demande est polie, mais directe. Ici, pose une question pleine de tact.', '｛呼|よ｝んでいただけません': 'Il manque か : sans lui, ce n’est plus une question.',
          '｛呼|よ｝んでいただきませんか': 'Ici, « pouvoir recevoir » se dit いただけ, avec け.', '｛呼|よ｝んでくれませんか': 'Cette question convient avec un proche. Ici, montre plus de tact.', '｛呼|よ｝んでもいいですか': 'Cette phrase demande si, toi, tu peux l’appeler.',
        },
      },
    }],
    lexique: { 駅: ['えき', 'gare'], まで: ['まで', 'jusqu’à'], 送って: ['おくって', 'raccompagner, envoyer (forme en て)'], タクシー: ['たくしー', 'taxi'], 呼んで: ['よんで', 'appeler (forme en て)'] },
  },

  'g4-20': {
    ajouts: [{
      regle: 'mama',
      question: {
        demande: 'J’ai couru en gardant mon sac à la main.', phrase: 'かばんを[]、走りました。',
        consigne: 'Dis que cet état n’a pas changé, à partir de *｛持|も｝つ*.',
        reponse: '｛持|も｝ったまま', autres: ['｛持|も｝ったままで'],
        pourquoi: 'La forme en た, puis まま : tu as pris le sac, et il est resté dans ta main.',
        erreurs: {
          '｛持|も｝った': 'Le verbe est à la bonne forme. Il manque la fin qui dit que rien ne change.', '｛持|も｝って': 'Cette forme relie les deux actions, sans insister sur l’état qui reste le même.', '｛持|も｝つまま': 'Devant まま, mets ｛持|も｝つ à la forme en た.',
          '｛持|も｝ってまま': 'Devant まま, mets la forme en た, pas la forme en て.', '｛持|も｝ちながら': 'ながら relie deux actions en cours. Ici, le sac est déjà dans ta main et y reste.',
        },
      },
      reprise: {
        demande: 'Je suis sorti en laissant mon téléphone sur la table.', phrase: '電話をテーブルに[]、出かけました。',
        consigne: 'Dis que cet état n’a pas changé, à partir de *｛置|お｝く*.',
        reponse: '｛置|お｝いたまま', autres: ['｛置|お｝いたままで'],
        pourquoi: '｛置|お｝く devient ｛置|お｝いた, puis まま : le téléphone est resté là où tu l’avais posé.',
        erreurs: {
          '｛置|お｝いた': 'Le verbe est à la bonne forme. Il manque la fin qui dit que rien ne change.', '｛置|お｝いて': 'Cette forme relie les deux actions, sans insister sur l’état qui reste le même.', '｛置|お｝くまま': 'Devant まま, mets ｛置|お｝く à la forme en た.',
          '｛置|お｝いてまま': 'Devant まま, mets la forme en た, pas la forme en て.', '｛置|お｝きながら': 'ながら relie deux actions en cours. Ici, le téléphone est déjà posé et y reste.',
        },
      },
    }],
    lexique: { かばん: ['かばん', 'sac'], 持った: ['もった', 'a pris, a tenu'], 走りました: ['はしりました', 'a couru'], 電話: ['でんわ', 'téléphone'], テーブル: ['てーぶる', 'table'], 置いた: ['おいた', 'a posé'] },
  },

  'g4-21': {
    ajouts: [{
      regle: 'causatif',
      question: {
        demande: 'J’adore les chiens. Ma mère m’a gentiment laissé en avoir un.', phrase: '母は私に犬を[]。',
        consigne: 'Dis qu’elle t’a fait la faveur de te laisser faire, à partir de *｛飼|か｝う* (avoir un animal). Termine au passé, à la forme polie.',
        reponse: '｛飼|か｝わせてくれました', autres: ['｛飼|か｝わせてくれたんです', '｛飼|か｝わしてくれました'],
        pourquoi: '｛飼|か｝う devient ｛飼|か｝わせる, « laisser avoir ». てくれました montre que c’est une faveur pour toi.',
        erreurs: {
          '｛飼|か｝わせて': 'Le verbe est bien formé. Il manque la faveur, au passé.', '｛飼|か｝わせました': 'Sans la faveur, on comprend plutôt qu’elle t’a obligé.', '｛飼|か｝ってくれました': 'Cette phrase dit que ta mère a elle-même pris un chien pour toi. Ici, elle t’a laissé faire.',
          '｛飼|か｝わせてもらいました': 'Avec もらう, c’est toi qui reçois : la phrase commencerait par ｛私|わたし｝は. Ici, ta mère est le sujet.', '｛飼|か｝わせられました': 'Cette phrase dit que l’on a été forcé.', '｛飼|か｝あせてくれました': 'Au causatif, う devient わ : ｛飼|か｝わせる.',
        },
      },
      reprise: {
        demande: 'J’étais épuisé. Le chef m’a gentiment laissé prendre une semaine de congé.', phrase: '部長は私を一週間[]。',
        consigne: 'Dis qu’il t’a fait la faveur de te laisser faire, à partir de *｛休|やす｝む*. Termine au passé, à la forme polie.',
        reponse: '｛休|やす｝ませてくれました', autres: ['｛休|やす｝ませてくれたんです', '｛休|やす｝ませてくださいました', '｛休|やす｝ましてくれました'],
        pourquoi: '｛休|やす｝む devient ｛休|やす｝ませる, « laisser se reposer ». てくれました montre que c’est une faveur pour toi.',
        erreurs: {
          '｛休|やす｝ませて': 'Le verbe est bien formé. Il manque la faveur, au passé.', '｛休|やす｝ませました': 'Sans la faveur, on comprend plutôt qu’il t’a obligé.', '｛休|やす｝んでくれました': 'Cette phrase dit que le chef s’est lui-même absenté pour toi. Ici, il t’a laissé faire.',
          '｛休|やす｝ませてもらいました': 'Avec もらう, c’est toi qui reçois : la phrase commencerait par ｛私|わたし｝は. Ici, le chef est le sujet.', '｛休|やす｝ませられました': 'Cette phrase dit que l’on a été forcé.', '｛休|やす｝みせてくれました': 'Au causatif, む devient ま : ｛休|やす｝ませる.',
        },
      },
    }],
    lexique: { 犬: ['いぬ', 'chien'], 飼わせて: ['かわせて', 'laisser avoir (un animal)'], 一週間: ['いっしゅうかん', 'une semaine'], 休ませて: ['やすませて', 'laisser se reposer, donner congé'] },
  },

  'g4-22': {
    ajouts: [
      {
        regle: 'aida-ni',
        question: {
          demande: 'La pluie s’est arrêtée à un moment où je travaillais.', phrase: '私が[]、雨がやみました。',
          consigne: 'Situe cet instant dans une durée, à partir de *｛働|はたら｝く*. L’activité est en cours.',
          reponse: '｛働|はたら｝いている｛間|あいだ｝に', autres: ['｛働|はたら｝いてる｛間|あいだ｝に', '｛働|はたら｝いていた｛間|あいだ｝に', '｛働|はたら｝いてた｛間|あいだ｝に'],
          pourquoi: 'ている montre une action qui dure : ｛働|はたら｝いている. 間に, « pendant que », y place un fait qui arrive à un moment : la pluie s’arrête.',
          erreurs: {
            '｛働|はたら｝いている｛間|あいだ｝': 'Sans に, le second fait durerait tout le long. La pluie s’arrête une seule fois : ajoute に.', '｛働|はたら｝いている': 'L’activité est bien en cours. Il manque « pendant que ».',
            '｛働|はたら｝く｛間|あいだ｝に': 'Pour montrer l’activité en cours, mets le verbe à la forme en ている.', '｛働|はたら｝いているの｛間|あいだ｝に': 'の suit un nom. Après un verbe, mets directement ｛間|あいだ｝.', '｛働|はたら｝きながら': 'ながら demande une seule et même personne. Ici, c’est la pluie qui s’arrête.',
          },
        },
        reprise: {
          demande: 'Je suis resté debout tout le temps que le professeur parlait.', phrase: '先生が[]、ずっと立っていました。',
          consigne: 'Montre que les deux durent aussi longtemps, à partir de *｛話|はな｝す*. L’activité est en cours.',
          reponse: '｛話|はな｝している｛間|あいだ｝', autres: ['｛話|はな｝してる｛間|あいだ｝', '｛話|はな｝していた｛間|あいだ｝', '｛話|はな｝してた｛間|あいだ｝', '｛話|はな｝している｛間|あいだ｝は'],
          pourquoi: 'ずっと, « tout le temps », montre que tu es resté debout du début à la fin. On dit donc 間 seul, sans に.',
          erreurs: {
            '｛話|はな｝している｛間|あいだ｝に': 'Avec に, on attend un fait ponctuel. ずっと montre que tu es resté debout tout le long.', '｛話|はな｝している': 'L’activité est bien en cours. Il manque « pendant que ».',
            '｛話|はな｝す｛間|あいだ｝': 'Pour montrer l’activité en cours, mets le verbe à la forme en ている.', '｛話|はな｝しながら': 'ながら demande une seule et même personne. Ici, le professeur parle, et toi, tu restes debout.',
          },
        },
      },
      {
        regle: 'te-hoshii',
        question: {
          demande: 'Je voudrais que mon petit frère range cette chambre.', phrase: '弟にこの部屋を[]。',
          consigne: 'Exprime ce que tu attends de lui, à partir de *｛片付|かたづ｝ける*.' + POLI,
          reponse: '｛片付|かたづ｝けてほしいです', autres: ['｛片付|かたづ｝けてほしいんです', '｛片付|かたづ｝けてほしいと｛思|おも｝います', '｛片付|かたづ｝けてほしいと｛思|おも｝っています', '｛片付|かたづ｝けてもらいたいです', '｛片付|かたづ｝けてもらいたいんです'],
          pourquoi: 'La forme en て, puis ほしいです : tu souhaites que quelqu’un d’autre le fasse.',
          erreurs: {
            '｛片付|かたづ｝けて': 'Le verbe est bien formé. Il manque ton souhait.', '｛片付|かたづ｝けたいです': 'Cette phrase dit que toi, tu veux ranger. Ici, c’est à ton frère de le faire.', '｛片付|かたづ｝けるほしいです': 'Mets le verbe à la forme en て devant ほしい.',
            '｛片付|かたづ｝けてください': 'Cette phrase s’adresse directement à la personne. Ici, tu parles de ton souhait.', '｛片付|かたづ｝けてほしがっています': 'Cette fin décrit le souhait d’une autre personne. Ici, c’est le tien.',
          },
        },
        reprise: {
          demande: 'Mon père fume. Je voudrais qu’il arrête la cigarette.', phrase: '父にたばこを[]。',
          consigne: 'Exprime ce que tu attends de lui, à partir de *やめる*.' + POLI,
          reponse: 'やめてほしいです', autres: ['やめてほしいんです', 'やめてほしいと｛思|おも｝います', 'やめてほしいと｛思|おも｝っています', 'やめてもらいたいです', 'やめてもらいたいんです', '止めてほしいです'],
          pourquoi: 'やめる devient やめて, puis ほしいです exprime ton souhait pour quelqu’un d’autre.',
          erreurs: {
            やめて: 'Le verbe est bien formé. Il manque ton souhait.', やめたいです: 'Cette phrase dit que toi, tu veux arrêter. Ici, c’est à ton père de le faire.', やめるほしいです: 'Mets le verbe à la forme en て devant ほしい.',
            やめてください: 'Cette phrase s’adresse directement à la personne. Ici, tu parles de ton souhait.', やめてほしがっています: 'Cette fin décrit le souhait d’une autre personne. Ici, c’est le tien.',
          },
        },
      },
    ],
    lexique: {
      働いて: ['はたらいて', 'travailler (forme en て)'], やみました: ['やみました', 's’est arrêté (pluie)'], 先生: ['せんせい', 'professeur'], 話して: ['はなして', 'parler (forme en て)'], 立って: ['たって', 'être debout (forme en て)'],
      この: ['この', 'ce, cette'], 片付けて: ['かたづけて', 'ranger (forme en て)'], 父: ['ちち', 'mon père'], やめて: ['やめて', 'arrêter (forme en て)'],
    },
  },
}

/** Ajoute à la fin du mini-test de chaque règle une question où la construction s'écrit en entier. */
export default function completer(p: Pilote): Pilote {
  const chapitre = Object.hasOwn(chapitres, p.id) ? chapitres[p.id] : undefined
  if (!chapitre) return p
  const exercices = chapitre.ajouts.map(a => exercice(NOM, a.regle, poser(a.question), poser(a.reprise)))
  return completerMiniTests(p, exercices, chapitre.lexique)
}
