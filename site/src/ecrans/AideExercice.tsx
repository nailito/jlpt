import { useId, useState, type ReactNode } from 'react'
import type { Element } from '../logique/blocs'
import { estEcoute, estGrammaire } from '../logique/cartes'
import type { Question, TypeQuestion } from '../logique/types'
import { BoutonInfo } from './Info'

const CONSEILS: Record<TypeQuestion, string> = {
  lecture_kanji: 'Attention aux voyelles longues et aux consonnes doubles.',
  orthographe: 'Vérifie le sens de chaque caractère, pas seulement le son.',
  contexte: 'Lis toute la phrase avant de choisir.',
  paraphrase: 'Les mots peuvent changer, le sens doit rester.',
  usage: 'Regarde avec quels mots il s’associe dans chaque exemple.',
  forme: 'Regarde ce qui précède et ce qui suit le trou.',
  ordre: 'Repère d’abord les morceaux qui vont ensemble.',
  texte_trous: 'Les autres numéros correspondent à d’autres questions.',
  lecture: 'Repère le passage qui justifie ta réponse.',
  lecture_courte: 'Repère qui écrit, à qui et dans quel but.',
  lecture_moyenne: 'Lis la question avant le texte pour savoir quoi chercher.',
  lecture_longue: 'Repère l’idée de chaque paragraphe. Les questions suivent souvent l’ordre du texte.',
  lecture_info: 'Vérifie que ton choix respecte toutes les conditions.',
  ecoute: 'Lis les choix avant de lancer le dialogue.',
  ecoute_tache: 'Le programme peut changer pendant la discussion.',
  ecoute_points: 'Garde la question en tête pour repérer le détail demandé.',
  ecoute_generale: 'Repère le sujet et l’intention de la personne.',
  ecoute_expression: 'Imagine d’abord ce que tu dirais.',
  ecoute_reponse: 'Cherche la réplique la plus naturelle.',
  ecoute_dictee: 'Tu peux réécouter. Certains morceaux se ressemblent : écoute bien les fins de mots.',
}

interface Proprietes { element: Element; question?: Question }

export function AideExercice({ element, question }: Proprietes) {
  const matiere = estGrammaire(element.cle) ? 'grammaire' : 'vocabulaire'
  const grammaire = matiere === 'grammaire'
  if (question) {
    return (
      <Guide titre="Comment répondre ?">
        <p>{CONSEILS[question.type]}</p>
      </Guide>
    )
  }
  if (element.genre === 'tri') {
    return (
      <Guide titre="Ce que tu sais déjà">
        <p>{grammaire ? 'Les règles' : 'Les mots'} que tu rates reviennent en leçon.</p>
      </Guide>
    )
  }
  if (element.genre === 'voir') {
    return (
      <Guide titre={grammaire ? 'Comprendre la règle' : 'Retenir le mot'}>
        <p>{grammaire ? 'Observe comment la règle s’applique dans l’exemple.' : 'Lis le mot à voix haute et retiens son sens.'}</p>
      </Guide>
    )
  }
  const ecoute = estEcoute(element.cle)
  return (
    <Guide titre="Comment répondre ?">
      <p>{ecoute ? 'Écoute le mot et choisis son sens.' : grammaire ? 'Regarde ce qui précède et ce qui suit le trou.' : 'D’abord la lecture, puis le sens. Il faut les deux.'}</p>
    </Guide>
  )
}

/** Une icône dans l'en-tête de la carte. L'aide ne s'ouvre que si on la demande. */
function Guide({ titre, children }: { titre: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false)
  const id = useId()
  return (
    <>
      <BoutonInfo libelle={`Aide : ${titre}`} ouvert={ouvert} id={id} basculer={() => setOuvert(!ouvert)} />
      <div id={id} className="aide-exercice" hidden={!ouvert}>{children}</div>
    </>
  )
}
