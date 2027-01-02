// Import nommé : le reste du fichier (leçons, phrases à écrire) n'entre pas dans le site.
import { revisions } from '../donnees/lexique-grammaire.json'
import type { Question } from './types'

const motsParPhrase: Record<string, readonly string[]> = revisions

/**
 * La phrase à trou d'une règle qui contient le moins de mots pas encore appris. « appris » : des identifiants de mots, « 連絡|れんらく ».
 * À égalité, le hasard choisit. Les phrases sans mot repéré reviennent dans le tirage
 * quand tous les mots repérés pour la règle sont appris.
 */
export function choisirPhraseRevision(phrases: Question[], appris: ReadonlySet<string>, hasard: () => number = Math.random): Question {
  if (!phrases.length) throw new Error('Aucune phrase à choisir pour cette règle')
  const inconnus = phrases.map(({ id }) => {
    const mots = Object.hasOwn(motsParPhrase, id) ? motsParPhrase[id] : []
    return mots.length ? mots.filter((m) => !appris.has(m)).length : Infinity
  })
  // Une liste vide ne prouve pas que le texte est simple. Une fois la règle couverte,
  // les quatre phrases sans mot reconnu peuvent aussi servir, sans être privilégiées.
  const reste = inconnus.some(n => Number.isFinite(n) && n > 0)
  const minimum = Math.min(...inconnus)
  const meilleures = reste ? phrases.filter((_, i) => inconnus[i] === minimum) : phrases
  return meilleures[Math.floor(hasard() * meilleures.length)]
}
