import type { KanjiLecon, Lecon } from './lecons'
import type { Mot, Question, TypeQuestion } from './types'

const AVEC_TRADUCTION: TypeQuestion[] = ['lecture_kanji', 'orthographe', 'contexte', 'paraphrase', 'usage', 'forme', 'ordre']

/** L'explication, et la traduction de la phrase quand la dernière ligne en est une. */
export function lireExplication(q: Question): { lignes: string[]; traduction?: string } {
  const lignes = q.explication.split('\n')
  return AVEC_TRADUCTION.includes(q.type) && lignes.length > 1 ? { lignes: lignes.slice(0, -1), traduction: lignes.at(-1) } : { lignes }
}

/** Les mauvais choix que l'élève n'a pas pris, avec leur raison. Une même raison n'est dite qu'une fois. */
export function autresChoix(q: Question, choisi: string | null): { choix: string[]; raison: string }[] {
  // Une phrase à remettre en ordre est déjà montrée en entier.
  if (q.type === 'ordre') return []
  const res = new Map<string, string[]>()
  q.raisons.forEach((r, i) => {
    const c = q.choix[i + 1]
    if (c !== choisi) res.set(r, [...(res.get(r) ?? []), c])
  })
  return [...res].map(([raison, choix]) => ({ choix, raison }))
}

export interface KanjiExplique { fiche: KanjiLecon; autre?: Mot }

/** Chaque kanji du mot demandé, avec un autre mot où il sert. */
export function kanjiExpliques(q: Question, lecons: Lecon[], mots: Map<string, Mot>): KanjiExplique[] {
  if (q.type !== 'lecture_kanji' && q.type !== 'orthographe') return []
  const mot = mots.get(q.lien?.replace(/^mot:/, '') ?? '')
  if (!mot) return []
  const fiches = new Map(lecons.flatMap((l) => l.kanji.map((k) => [k.kanji, k] as const)))
  return [...new Set(mot.ecriture)].flatMap((c) => {
    const fiche = fiches.get(c)
    return fiche ? [{ fiche, autre: fiche.mots.map((id) => mots.get(id)).find((m) => m && m.id !== mot.id) }] : []
  })
}
