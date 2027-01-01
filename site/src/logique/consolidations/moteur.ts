import { melanger } from '../blocs'
import type { CasConsolidation, OptionConsolidation, SerieConsolidation } from './types'

/** Une série passe ses questions, puis une seule fois celles ratées au premier essai. Rien n'est enregistré. */
export interface Posee { cas: CasConsolidation; choix: OptionConsolidation[]; reprise: boolean }
/** `reponses` suit `file` : null pour « Je ne sais pas », absente tant qu'on n'a pas répondu. */
export interface Partie { file: Posee[]; rang: number; reponses: (OptionConsolidation | null)[] }

export const TAILLE = 4

/** L'ordre des choix est tiré ici : il ne change plus, ni après la réponse, ni à la reprise. */
export const commencer = (cas: CasConsolidation[], hasard?: () => number): Partie =>
  ({ file: cas.map((c) => ({ cas: c, choix: melanger(c.choix, hasard), reprise: false })), rang: 0, reponses: [] })

/** Une série différente pour chaque question, tant qu'il en reste. */
export function tirerMelange(series: SerieConsolidation[], hasard?: () => number): CasConsolidation[] {
  const piles = melanger(series, hasard).map((s) => melanger(s.questions, hasard))
  const tours = Math.max(0, ...piles.map((p) => p.length))
  return Array.from({ length: tours }, (_, i) => piles.flatMap((p) => p.slice(i, i + 1))).flat().slice(0, TAILLE)
}

export const repondue = (p: Partie) => p.reponses.length > p.rang
export const finie = (p: Partie) => p.rang >= p.file.length

/** Une seule réponse par question affichée. `null` : « Je ne sais pas », comptée comme une erreur. */
export function repondre(p: Partie, choisi: OptionConsolidation | null): Partie {
  if (finie(p) || repondue(p)) return p
  const posee = p.file[p.rang]
  const reprendre = !choisi?.juste && !posee.reprise
  return { ...p, reponses: [...p.reponses, choisi], file: reprendre ? [...p.file, { ...posee, reprise: true }] : p.file }
}

export const avancer = (p: Partie): Partie => (repondue(p) ? { ...p, rang: p.rang + 1 } : p)

/** Les reprises sont comptées à part : elles ne changent jamais le score. */
export function bilan(p: Partie) {
  const compter = (reprise: boolean) => {
    const rangs = p.file.flatMap((q, i) => (q.reprise === reprise ? [i] : []))
    return { justes: rangs.filter((i) => p.reponses[i]?.juste).length, total: rangs.length }
  }
  return { premier: compter(false), reprise: compter(true) }
}

export const completer = (phrase: string, texte: string) => phrase.replace('（　）', () => texte)

/** Toutes les phrases justes. Le choix juste vient en premier. Sinon, respecter l’ordre pédagogique. */
export const phrasesJustes = ({ cas }: Posee, choisi: OptionConsolidation | null): string[] =>
  [...cas.choix.filter((c) => c.juste && c === choisi), ...cas.choix.filter((c) => c.juste && c !== choisi)].map((c) => completer(cas.phrase, c.texte))
