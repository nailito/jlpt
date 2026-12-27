import type { Mot } from './types'

export type Niveau = 5 | 4 | 3

/** Dans une leçon, on apprend au moins ce que demande son niveau : une leçon N4 fait lire ses kanji, même quand on vise le N5. */
export const viseEnLecon = (vise: Niveau, lecon: Niveau) => Math.min(vise, lecon) as Niveau

/** À l'examen, un kanji plus difficile que le niveau visé a sa lecture au-dessus : on ne la demande donc pas, seulement le sens. */
export const lectureDonnee = (mot: Pick<Mot, 'lireDes'>, vise: Niveau) => mot.lireDes !== undefined && vise > mot.lireDes

/** ｛食|た｝べ｛物|もの｝ : la lecture au-dessus des kanji seulement. */
export function avecLecture({ ecriture, lecture }: Pick<Mot, 'ecriture' | 'lecture'>): string {
  const parts = ecriture.match(/[㐀-鿿々ヶ]+|[^㐀-鿿々ヶ]+/g) ?? []
  const lues = new RegExp(`^${parts.map((p) => (/[㐀-鿿々ヶ]/.test(p) ? '(.+?)' : `(${p})`)).join('')}$`).exec(lecture)
  return lues ? parts.map((p, i) => (p === lues[i + 1] ? p : `｛${p}|${lues[i + 1]}｝`)).join('') : `｛${ecriture}|${lecture}｝`
}

/** Le test a montré que ce niveau est acquis. Le N4 comprend le N5. */
export const dejaAcquis = (niveau: Niveau, acquis: 5 | 4 | undefined) => acquis !== undefined && niveau >= acquis
