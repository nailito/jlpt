import { ateliers } from './ateliers.ts'
import * as journee from '../journee.ts'
import { suivi, type Pilote } from './format.ts'
import dortoir from './g4-1.ts'
import parents from './g4-21.ts'

import { dialogues } from './catalogue.ts'
export { aParcours } from './catalogue.ts'

function preparer(pilote: Pilote, titre: string, temps: number[]) {
  const titres = ['', titre, ...pilote.pages.map(p => p.titre), pilote.dialogue.titre, 'Compréhension', pilote.fin.titre, titre]
  const series: typeof journee.series = {}
  const exemples: typeof journee.exemples = {}
  const lecons: typeof journee.lecons = {}
  pilote.pages.forEach((p, i) => {
    series[i + 2] = p.exercices
    if ('texte' in p) {
      exemples[i + 2] = p.exemples
      lecons[i + 2] = p.texte
    }
  })
  series[titres.length - 3] = pilote.comprehension
  series[titres.length - 2] = pilote.fin.exercices
  // L’ordre pédagogique peut différer de l’ordre des fiches de grammaire.
  const regles = [...new Set(pilote.pages.flatMap(p => 'texte' in p ? p.exercices.flatMap(e => e.regle ? [e.regle] : []) : []))]
  const lexique = pilote.lexique
  const mots = Object.keys(lexique).sort((a, b) => b.length - a.length)
  const decoupe = new RegExp('(' + mots.map(m => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g')
  return {
    pilote: pilote as Pilote | undefined, regles, titres, series, exemples, lecons, lexique, temps,
    titreNu: (page: number) => titres[page].replace(/[*~]/g, ''),
    motsDe: (jp: string) => jp.replaceAll(' ', '').split(decoupe).filter(Boolean),
    sensDe: (_page: number, mot: string) => lexique[mot][1],
    couleurDe: (_page: number, mot: string) => pilote.couleurs[0].includes(mot) ? 'bleu' : pilote.couleurs[1].includes(mot) ? 'vert' : undefined,
    ...suivi(series, titres.length - 1),
  }
}

const parcours = new Map<string, ReturnType<typeof preparer>>([
  ['g5-1', { ...journee, regles: ['o', 'ni', 'de'], pilote: undefined, temps: dialogues['g5-1'] }],
  [dortoir.id, preparer(dortoir, 'Les règles du dortoir', dialogues['g4-1'])],
  [parents.id, preparer(parents, 'Des parents sévères', dialogues['g4-21'])],
  ...ateliers.map(({ titre, pilote }) => [pilote.id, preparer(pilote, titre, dialogues[pilote.id])] as const),
])

export function parcoursPour(id: string) {
  const p = parcours.get(id)
  if (!p) throw new Error('Parcours inconnu ' + id)
  return p
}

/** Chaque mini-test clôt une séance. Les pages absolues restent les clés des réponses. */
export function seancesDe(id: string) {
  const { pilote } = parcoursPour(id)
  if (!pilote) return []
  const noms: Record<string, string[]> = {
    'g4-1': ['Demander la permission et interdire', 'Distinguer obligation et liberté'],
    'g4-21': ['Donner un ordre', 'Faire ou laisser faire', 'Être forcé de faire'],
  }
  let debut = 2
  const bornes = pilote.pages.flatMap((p, i) => 'texte' in p ? [] : [i + 2])
  return [...bornes, pilote.pages.length + 4].map((fin, i) => {
    const titre = i === bornes.length ? 'Dialogue et mise en pratique' : noms[id]?.[i] ?? pilote.pages[debut - 2].titre
    const seance = { cle: id + '/' + (i + 1), debut, fin, titre }
    debut = fin + 1
    return seance
  })
}
