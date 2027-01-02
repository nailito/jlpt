import { readFileSync } from 'node:fs'
import type { ContenuGrammaire, LeconGrammaire } from '../src/logique/lecons-grammaire.ts'
import { aParcours, parcoursPour } from '../src/logique/parcours/moteur.ts'
import type { Question } from '../src/logique/types.ts'

export interface PhrasesGrammaire {
  /** Par question : la phrase à trou, sans la réponse. */
  revisions: Record<string, string>
  /** Par chapitre, dans l'ordre des leçons. */
  lecons: Record<string, { dialogue: string[]; exemples: string[] }>
  /** Par règle : les deux phrases à écrire, sans la réponse. */
  ecrits: Record<string, { rappel: string; produire: string }>
}

const lire = <T>(nom: string): T => JSON.parse(readFileSync(new URL(`../public/contenu/${nom}.json`, import.meta.url), 'utf8')) as T

/** Deux phrases identiques aux lectures et aux espaces près n'en font qu'une : la première reste. */
function sansDoublon(phrases: string[]) {
  const vues = new Map<string, string>()
  for (const p of phrases) {
    const cle = p.replace(/｛([^|｝]+)\|[^｝]*｝/g, '$1').replace(/\s/g, '')
    if (!vues.has(cle)) vues.set(cle, p)
  }
  return [...vues.values()]
}

/** Ce que la leçon montre hors dialogue et hors exercices, dans l'ordre des écrans. */
function exemplesDe(l: LeconGrammaire, regles: ContenuGrammaire['regles']) {
  if (aParcours(l.id)) {
    const { exemples, motsDe, lexique } = parcoursPour(l.id)
    // Reporter les lectures du parcours sur la partie en kanji, sans englober les terminaisons conjuguées.
    function avecLecture(jp: string) {
      return motsDe(jp).map(m => {
        const mot = m.match(/^([ぁ-ゖ]*)([一-鿿々]+)([ぁ-ゖ]*)$/)
        const lu = lexique[m]?.[0]
        if (!mot || !lu || !lu.startsWith(mot[1]) || !lu.endsWith(mot[3])) return m
        const lecture = lu.slice(mot[1].length, lu.length - mot[3].length)
        return lecture ? mot[1] + '｛' + mot[2] + '|' + lecture + '｝' + mot[3] : m
      }).join('')
    }
    return Object.entries(exemples).sort(([a], [b]) => Number(a) - Number(b)).flatMap(([, page]) => page.map(e => avecLecture(e.jp)))
  }
  // Au N3 : les expressions de l'étape des mots, puis chaque fiche. Du piège, seule la phrase juste est un exemple.
  return [...l.expressions.map((e) => e.jp), ...l.regles.flatMap((id) => [...regles[id].construire.map((c) => c.jp), regles[id].piege.juste])]
}

/** Toutes les phrases japonaises des révisions et des leçons de grammaire, avec leurs lectures quand le contenu les porte. */
export function phrasesGrammaire(): PhrasesGrammaire {
  const { lecons, regles } = lire<ContenuGrammaire>('lecons-grammaire')
  // Même choix que phrasesDe (blocs.ts), que Node ne peut pas importer sans bundler. Le test compare les deux.
  const questions = lire<Question[]>('questions').filter((q) => q.type === 'forme' && !q.test && !q.examen && q.lien?.startsWith('gram:') && Object.hasOwn(regles, q.lien.slice(5)))
  return {
    revisions: Object.fromEntries(questions.map((q) => [q.id, q.phrase])),
    lecons: Object.fromEntries(lecons.map((l) => [l.id, { dialogue: l.dialogue.map((r) => r.jp), exemples: sansDoublon(exemplesDe(l, regles)) }])),
    ecrits: Object.fromEntries(lecons.flatMap((l) => l.regles).map((id) => [id, { rappel: regles[id].rappel.phrase, produire: regles[id].produire.phrase }])),
  }
}
