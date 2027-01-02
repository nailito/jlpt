import { motDe } from './cartes'
import { etatsLecons, motsDe, type Lecon } from './lecons'
import { dejaAcquis } from './niveaux'
import { causeDe, cleQuestion } from './questions'
import type { Entree, Mot, Question } from './types'

/**
 * Les mots dont le sens a été trouvé au moins une fois, ou couvert par une leçon de kanji ou par le niveau montré au test.
 * Une erreur venue ensuite n'y change rien : c'est le rôle des révisions.
 *
 * - Carte d'un mot, écrite ou à l'oreille : elle finit toujours par « Que veut dire ce mot ? », donc « su » ou « connu » au tri prouve le sens.
 *   « difficile », que la personne se donnait elle-même, n'est pas un test.
 * - Question : seulement les exercices de sens (contexte, paraphrase, usage), pour le mot de leur lien. Ni lecture, ni écriture en kanji, ni les autres mots de la phrase.
 * - Leçon de kanji finie ou « Déjà su » après son test : tous ses mots. Une leçon remise à faire sans avoir été finie ne compte plus.
 *
 * « acquis » est le niveau montré par le test (niveauAcquis), jamais le niveau visé.
 */
export function sensAppris({ journal, mots, questions, acquis, lecons = [] }: {
  journal: Entree[]; mots: Mot[]; questions: Question[]; acquis?: 5 | 4; lecons?: Lecon[]
}): Set<string> {
  const reussis = new Set<string>()
  const liens = new Map(questions.filter((q) => q.lien?.startsWith('mot:') && causeDe(q) === 'mot').map((q) => [cleQuestion(q.id), motDe(q.lien!)]))
  for (const e of journal) {
    if (e.resultat === 'juste') {
      const mot = liens.get(e.element)
      if (mot !== undefined) reussis.add(mot)
    // « connu » hors du tri vient d'une leçon sautée, comptée plus bas : le mot lui-même n'a pas été demandé.
    } else if (e.element.startsWith('mot:') && (e.resultat === 'su' || (e.resultat === 'connu' && e.typeBloc === 'tri'))) reussis.add(motDe(e.element))
  }
  const etats = etatsLecons(journal)
  for (const l of lecons) if (etats.has(l.id)) for (const mot of motsDe(l)) reussis.add(mot)
  return new Set(mots.filter((m) => reussis.has(m.id) || dejaAcquis(m.niveau, acquis)).map((m) => m.id))
}
