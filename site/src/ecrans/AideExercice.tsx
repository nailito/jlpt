import type { Element } from '../logique/blocs'
import { estEcoute, estGrammaire } from '../logique/cartes'
import type { Question, TypeBloc, TypeQuestion } from '../logique/types'

const CONSEILS: Record<TypeQuestion, string> = {
  lecture_kanji: 'Lis le mot souligné à voix haute, puis retrouve sa prononciation en hiragana.',
  orthographe: 'Lis le mot souligné et choisis les caractères qui correspondent à son sens dans la phrase.',
  contexte: 'Lis toute la phrase pour comprendre la situation avant de choisir le mot manquant.',
  paraphrase: 'Cherche la proposition qui garde le sens de la phrase, même si les mots changent.',
  usage: 'Lis chaque exemple et repère celui où le mot est utilisé naturellement.',
  forme: 'Regarde ce qui précède et ce qui suit le trou pour choisir la bonne forme.',
  ordre: 'Reconstitue la phrase avec les quatre morceaux, puis choisis celui qui va à la place de l’étoile.',
  texte_trous: 'Complète le trou entre parenthèses. Les autres numéros correspondent à d’autres questions.',
  lecture: 'Lis d’abord la question, puis repère dans le texte le passage qui justifie ta réponse.',
  lecture_courte: 'Repère qui écrit, à qui et dans quel but. Vérifie ta réponse dans le texte.',
  lecture_moyenne: 'Lis la question avant le texte pour savoir quelle information chercher.',
  lecture_longue: 'Repère l’idée de chaque paragraphe. Les questions suivent souvent l’ordre du texte.',
  lecture_info: 'Repère les conditions de la question, puis vérifie que ton choix les respecte toutes.',
  ecoute: 'Lis les choix avant de lancer le dialogue. Tu ne pourras l’écouter qu’une fois pendant le test.',
  ecoute_tache: 'Écoute ce que la personne doit faire ensuite. Son programme peut changer pendant la discussion.',
  ecoute_points: 'Retiens la question posée au début, puis repère le détail demandé dans le dialogue.',
  ecoute_generale: 'Ne cherche pas les détails. Demande-toi de quoi on parle et ce que la personne veut dire. La question et les choix sont lus à la fin.',
  ecoute_expression: 'Imagine ce que tu dirais dans cette situation. Écoute les propositions et choisis le numéro qui convient.',
  ecoute_reponse: 'Écoute la phrase, puis les réponses proposées. Choisis le numéro de la réplique la plus naturelle.',
}

interface Proprietes { element: Element; type: TypeBloc; question?: Question }

export function AideExercice({ element, type, question }: Proprietes) {
  const grammaire = estGrammaire(element.cle)
  if (question) {
    return (
      <Guide titre={type === 'test' ? 'Situer ton niveau' : 'Comment répondre ?'}>
        <p>{CONSEILS[question.type]}</p>
        <p>Choisis une réponse puis appuie sur <strong>Valider</strong> pour voir la correction.</p>
        <p><strong>Je ne sais pas</strong> affiche la solution et compte comme une erreur.</p>
      </Guide>
    )
  }
  if (element.genre === 'tri') {
    return (
      <Guide titre="Comment trier les cartes ?">
        <p>{grammaire ? 'Essaie d’expliquer cette règle.' : 'Essaie de lire et de traduire ce mot.'} Appuie sur <strong>Voir la réponse</strong> pour vérifier.</p>
        <p><strong>À apprendre</strong> ajoute la carte à tes prochaines leçons. Choisis cette option si tu hésites.</p>
        <p><strong>Connu</strong> si tu as trouvé sans aide. Tu reverras la carte plus tard pour confirmer.</p>
      </Guide>
    )
  }
  if (element.genre === 'voir') {
    return (
      <Guide titre={grammaire ? 'Comprendre la règle' : 'Retenir le mot'}>
        <p>{grammaire ? 'Lis la règle et observe comment elle s’applique dans l’exemple.' : 'Lis le mot à voix haute et retiens son sens.'}</p>
        <p>Appuie sur <strong>Suivant</strong> quand tu es prêt. {grammaire ? 'Tu vas compléter des phrases avec cette règle.' : 'Tu retrouveras ce mot sans la traduction.'}</p>
      </Guide>
    )
  }
  const consigne = estEcoute(element.cle) ? 'Écoute le mot et retrouve son sens.'
    : grammaire ? 'Essaie de compléter la phrase ou de retrouver le sens de la règle.'
    : 'Essaie de lire et de traduire le mot de mémoire.'
  return (
    <Guide titre="Comment te noter ?">
      <p>{consigne} Appuie sur <strong>Voir la réponse</strong> pour comparer.</p>
      <p><strong>Raté</strong> si tu as oublié ou fait une erreur.</p>
      <p><strong>Difficile</strong> si tu as trouvé en hésitant.</p>
      <p><strong>Su</strong> si tu as trouvé facilement.</p>
    </Guide>
  )
}

function Guide({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <details className="aide-exercice" open>
      <summary>{titre}</summary>
      {children}
    </details>
  )
}
