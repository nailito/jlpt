/** Le guide de l'accueil. Il vit sur cet appareil, hors du journal : il ne compte dans aucun résultat. */
export type EtapeGuide = 'bienvenue' | 'lecons' | 'prochaine' | 'commencer' | 'bravo' | 'revisions' | 'objectif' | 'fin'

/** Où en est la personne. `test` : le guide attend la fin du test commencé pendant l'onboarding. */
const PHASES = ['test', 'bienvenue', 'lecons', 'revisions', 'objectif', 'fin'] as const
export type PhaseGuide = (typeof PHASES)[number]

/** Les écrans où une bulle peut paraître. Partout ailleurs, le guide se tait. */
export type LieuGuide = 'accueil' | 'lecons' | 'lecon'

const avantLecon = (phase: PhaseGuide | null) => phase === 'bienvenue' || phase === 'lecons'

/** La bulle dépend de l'écran ouvert, pas d'un ordre imposé : on peut revenir en arrière, s'arrêter ou prendre un autre chemin. */
export function etapeGuide(phase: PhaseGuide | null, lieu: LieuGuide): EtapeGuide | null {
  if (!phase || phase === 'test') return null
  if (lieu === 'accueil') return phase
  if (!avantLecon(phase)) return null
  return lieu === 'lecons' ? 'prochaine' : 'commencer'
}

/** Après « suite ». Null : le guide est fini. Les étapes `lecons`, `prochaine` et `commencer` avancent par la navigation. */
export function phaseSuivante(etape: EtapeGuide): PhaseGuide | null {
  if (etape === 'fin') return null
  if (etape === 'bravo') return 'revisions'
  if (etape === 'revisions') return 'objectif'
  if (etape === 'objectif') return 'fin'
  return 'lecons'
}

/** Première leçon terminée, ou plus aucune leçon à proposer : la suite se passe à l'accueil. */
export const apresLecon = (phase: PhaseGuide | null): PhaseGuide | null => (avantLecon(phase) ? 'revisions' : phase)

/** Le bilan du test mène à l'accueil guidé. */
export const accueilGuide = (phase: PhaseGuide | null) => phase === 'test' || phase === 'bienvenue'

/**
 * Le guide appartient à la copie de la progression : se déconnecter ou effacer l'appareil donne un nouvel
 * identifiant, et le guide commencé par un compte ne s'ouvre pas chez un autre.
 */
export const ecrireGuide = (appareil: string, phase: PhaseGuide) => JSON.stringify({ appareil, phase })

export function lireGuide(texte: string | null, appareil: string): PhaseGuide | null {
  try {
    const g = JSON.parse(texte ?? 'null') as { appareil?: unknown; phase?: unknown } | null
    return g?.appareil === appareil ? PHASES.find((p) => p === g.phase) ?? null : null
  } catch { return null }
}
