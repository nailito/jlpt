import { useEffect, useId, useState, type ReactNode } from 'react'
import type { Element } from '../logique/blocs'
import { estEcoute, estGrammaire } from '../logique/cartes'
import type { Question, TypeBloc, TypeQuestion } from '../logique/types'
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
}

// Repli en mémoire quand le stockage du navigateur est refusé ou plein.
const vues = new Set<string>()

function dejaVue(cle: string) {
  if (vues.has(cle)) return true
  try {
    return localStorage.getItem(`jlpt-aide:${cle}`) !== null
  } catch {
    return false
  }
}

function noterVue(cle: string) {
  vues.add(cle)
  try {
    localStorage.setItem(`jlpt-aide:${cle}`, '1')
  } catch {
    // La mémoire de l'onglet suffit jusqu'au rechargement.
  }
}

/** Décidé à l'arrivée et figé ensuite. La lecture précède l'écriture, même en StrictMode. */
function usePremiereFois(cle: string) {
  const [premiere] = useState(() => !dejaVue(cle))
  useEffect(() => { noterVue(cle) }, [cle])
  return premiere
}

interface Proprietes { element: Element; type: TypeBloc; question?: Question }

export function AideExercice({ element, type, question }: Proprietes) {
  const matiere = estGrammaire(element.cle) ? 'grammaire' : 'vocabulaire'
  const grammaire = matiere === 'grammaire'
  if (question) {
    return (
      <Guide cle={question.type} titre={type === 'test' ? 'Situer ton niveau' : 'Comment répondre ?'}>
        <p>{CONSEILS[question.type]}</p>
        <NeSaitPas />
      </Guide>
    )
  }
  if (element.genre === 'tri') {
    return (
      <Guide cle={`tri-${matiere}`} titre="Ce que tu sais déjà">
        <p>{grammaire ? 'Les règles' : 'Les mots'} que tu rates reviennent en leçon.</p>
      </Guide>
    )
  }
  if (element.genre === 'voir') {
    return (
      <Guide cle={`voir-${matiere}`} titre={grammaire ? 'Comprendre la règle' : 'Retenir le mot'}>
        <p>{grammaire ? 'Observe comment la règle s’applique dans l’exemple.' : 'Lis le mot à voix haute et retiens son sens.'}</p>
      </Guide>
    )
  }
  const ecoute = estEcoute(element.cle)
  return (
    <Guide cle={`test-${ecoute ? 'ecoute' : matiere}`} titre="Comment répondre ?">
      <p>{ecoute ? 'Écoute le mot et choisis son sens.' : grammaire ? 'Regarde ce qui précède et ce qui suit le trou.' : 'D’abord la lecture, puis le sens. Il faut les deux.'}</p>
      <NeSaitPas />
    </Guide>
  )
}

/** Rappelé au tout premier QCM seulement, tous types confondus. */
function NeSaitPas() {
  const premiere = usePremiereFois('ne-sait-pas')
  return premiere ? <p><strong>Je ne sais pas</strong> compte comme une erreur.</p> : null
}

/** Dans l'en-tête de la carte. Ouverte à la première utilisation, réduite à une icône ensuite. */
function Guide({ cle, titre, children }: { cle: string; titre: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(usePremiereFois(cle))
  const id = useId()
  return (
    <>
      <BoutonInfo libelle={`Aide : ${titre}`} ouvert={ouvert} id={id} basculer={() => setOuvert(!ouvert)} />
      <div id={id} className="aide-exercice" hidden={!ouvert}>{children}</div>
    </>
  )
}
