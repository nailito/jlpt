import { choix, ecrire, exercice, selon, type Pilote, type QuestionJournee } from './format.ts'

/** Le week-end : les quatre fins polies, le présent d'abord, le passé ensuite. La séance « と et へ » reste celle du chapitre. */
const MASU = 'masu'

const nouveaux: Record<string, [string, string]> = {
  今日: ['きょう', 'aujourd’hui'],
  話しませんでした: ['はなしませんでした', 'n’a pas parlé'],
  勉強しませんでした: ['べんきょうしませんでした', 'n’a pas étudié'],
  買いません: ['かいません', 'n’achète pas'],
  買いました: ['かいました', 'a acheté'],
  働きません: ['はたらきません', 'ne travaille pas'],
}

const present = 'Cette fin parle du présent ou du futur. Ici, l’action est passée.'
const affirme = 'Cette fin affirme. Ici, la phrase est négative.'
const nie = 'Cette fin est négative. Ici, l’action a bien lieu.'
const passe = 'Cette fin parle du passé. Ici, on parle d’aujourd’hui ou d’une habitude.'

/** Les trois autres fins du même verbe, en kanji et en kana, chacune avec son explication. */
function autresFins(bases: [string, string], notes: Record<string, string>) {
  return Object.fromEntries(bases.flatMap(b => Object.entries(notes).map(([fin, note]) => [b + fin, note])))
}
const finsNegatives = { ます: affirme, ました: passe, ませんでした: passe }
const finsPasseNegatif = { ます: present, ました: affirme, ません: present }
const finsPasse = { ます: present, ません: present, ませんでした: nie }

const expliquer = (q: QuestionJournee, bases: [string, string], notes: Record<string, string>): QuestionJournee => ({ ...q, ...selon(q.pourquoi, autresFins(bases, notes)) })

export default function enrichir(p: Pilote): Pilote {
  const [premiere, deuxieme, test, ...suite] = p.pages
  if (!('texte' in premiere) || !('texte' in deuxieme)) throw Error('g5-17 : pages inattendues')
  const [etude, lecture, journal] = premiere.exemples, [cafe, viande, film, travail] = deuxieme.exemples
  const [boire] = premiere.exercices
  const sens = '« ｛来週|らいしゅう｝ » (la semaine prochaine) place l’action dans le futur. ます sert au présent et au futur.'

  const pages: Pilote['pages'] = [
    {
      titre: premiere.titre,
      texte: 'Un verbe poli a quatre fins à connaître. Voici les deux premières. *ます* dit ce que l’on fait, par habitude ou plus tard. ~ません~ dit ce que l’on ne fait pas. Seule la fin change, et elle reste la même pour « je », « tu » ou « nous ».',
      schema: ['｛飲|の｝み*ます* : je bois', '｛飲|の｝み~ません~ : je ne bois pas'],
      exemples: [
        { ...cafe, onglet: 'Habitude', explication: '*ます* : tu le fais, ici tous les jours.' },
        { ...etude, onglet: 'Une autre', explication: '*ます* encore : ｛勉強|べんきょう｝します veut dire « étudier ».' },
        { onglet: 'Futur', jp: '来週、映画を見ます。', fr: 'La semaine prochaine, je vais voir un film.', explication: 'Le japonais n’a pas de fin spéciale pour le futur : *ます* suffit, et ｛来週|らいしゅう｝ dit quand.' },
        { ...viande, onglet: 'Négation', explication: 'ます devient ~ません~ : tu ne le fais pas.' },
      ],
      exercices: [
        exercice('Dire non', MASU,
          ecrire('Aujourd’hui, je ne vais pas à l’école.', '今日は学校へ[行きません]。', 'Complète à partir de *｛行|い｝きます*. Termine à la forme polie.', 'いきません',
            'La phrase est négative, et parle d’aujourd’hui : ます devient ません.', autresFins(['行き', 'いき'], finsNegatives), ['行かないです', 'いかないです']),
          ecrire('Je n’achète pas le journal.', '新聞は[買いません]。', 'Complète à partir de *｛買|か｝います*. Termine à la forme polie.', 'かいません',
            'La phrase est négative, et parle d’une habitude : ます devient ません.', autresFins(['買い', 'かい'], finsNegatives), ['買わないです', 'かわないです'])),
        exercice('Comprendre ます', MASU,
          choix('Un ami te dit : « ｛来週|らいしゅう｝、｛山|やま｝へ｛行|い｝きます。 » Que comprends-tu ?',
            ['Il est allé à la montagne.', 'Il n’ira pas à la montagne.', 'Il va aller à la montagne.'], 2, sens, '', undefined,
            selon(sens, { 0: 'Le voyage n’a pas encore eu lieu : ｛来週|らいしゅう｝ veut dire « la semaine prochaine ».', 1: 'Pour dire qu’il n’ira pas, il emploierait ません.' }))),
      ],
    },
    {
      titre: 'Raconter le passé',
      texte: 'Voici les deux autres fins. Pour une action passée, ます devient *ました*. Pour dire qu’elle n’a pas eu lieu, garde ません et ajoute でした : ~ませんでした~. Un mot comme ｛昨日|きのう｝ (hier) te signale souvent le passé.',
      schema: ['｛読|よ｝みます : je lis', '｛読|よ｝み*ました* : j’ai lu', '｛読|よ｝み~ませんでした~ : je n’ai pas lu'],
      exemples: [
        { ...lecture, onglet: 'C’est fait', explication: 'ます devient *ました* : l’action est passée.' },
        { ...film, onglet: 'Le film', explication: '｛見|み｝ます devient ｛見|み｝*ました*.' },
        { ...journal, onglet: 'Pas fait', explication: 'ません, puis でした : ~ませんでした~ réunit la négation et le passé.' },
        { ...travail, onglet: 'Le travail', explication: '｛働|はたら｝きます veut dire « travailler ». Sa fin devient ~ませんでした~.' },
      ],
      exercices: [
        { ...boire, question: expliquer(boire.question, ['飲み', 'のみ'], finsPasse), reprise: expliquer(boire.reprise!, ['食べ', 'たべ'], finsPasseNegatif) },
        exercice('Nier au passé', MASU,
          ecrire('Hier, je n’ai pas parlé japonais.', '昨日は日本語を[話しませんでした]。', 'Complète à partir de *｛話|はな｝します* au passé. Termine à la forme polie.', 'はなしませんでした',
            'Hier est passé, et la phrase est négative : ます devient ませんでした.', autresFins(['話し', 'はなし'], finsPasseNegatif), ['話さなかったです', 'はなさなかったです']),
          ecrire('Ce matin, je n’ai pas étudié.', '今朝は[勉強しませんでした]。', 'Complète à partir de *｛勉強|べんきょう｝します* au passé. Termine à la forme polie.', 'べんきょうしませんでした',
            'La matinée est passée, et la phrase est négative : ます devient ませんでした.', autresFins(['勉強し', 'べんきょうし'], finsPasseNegatif), ['勉強しなかったです', 'べんきょうしなかったです', '勉強をしませんでした', 'べんきょうをしませんでした', '勉強をしなかったです', 'べんきょうをしなかったです'])),
        ...deuxieme.exercices,
      ],
    },
    {
      ...test,
      exercices: [
        ...test.exercices,
        exercice('Choisir la fin', MASU,
          ecrire('Hier, mon petit frère a acheté un livre.', '昨日、弟は本を[買いました]。', 'Complète à partir de *｛買|か｝います*. Termine à la forme polie.', 'かいました',
            'L’achat est passé : ます devient ました. Le verbe ne change pas avec la personne.', autresFins(['買い', 'かい'], finsPasse)),
          ecrire('Aujourd’hui, je ne travaille pas.', '今日は[働きません]。', 'Complète à partir de *｛働|はたら｝きます*. Termine à la forme polie.', 'はたらきません',
            'La phrase est négative, et parle d’aujourd’hui : ます devient ません.', autresFins(['働き', 'はたらき'], finsNegatives), ['働かないです', 'はたらかないです'])),
      ],
    },
    ...suite,
  ]
  return { ...p, pages, lexique: { ...p.lexique, ...nouveaux } }
}
