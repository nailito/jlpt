import { choisirVerbe } from './selection'
import { situations } from './situations'
import { conjuguer, verbes } from './verbes'
import { formes, type Forme, type Tentative } from './types'

export const DIRECTS = 6
export const TOTAL = DIRECTS + 3

export function exercice(forme: Forme, rang: number, historique: Tentative[], hasard = Math.random) {
  const contexte = rang >= DIRECTS
  const phrases = situations.filter(s => s.forme === forme)
  const candidats = contexte ? verbes.filter(v => phrases.some(s => s.verbe === v.jp)) : verbes
  const verbe = choisirVerbe(forme, candidats, historique, v => conjuguer(v, forme).famille, hasard)
  const exemples = phrases.filter(s => s.verbe === verbe.jp)
  const phrase = contexte ? exemples[Math.floor(hasard() * exemples.length)] : undefined
  return { verbe, solution: conjuguer(verbe, forme), phrase }
}

export function lireHistorique(texte: string | null): Tentative[] {
  try {
    const liste = JSON.parse(texte ?? '[]')
    if (!Array.isArray(liste)) return []
    return liste.slice(-200).filter(t => t && formes.includes(t.forme) && verbes.some(v => v.jp === t.verbe)
      && typeof t.famille === 'string' && typeof t.juste === 'boolean' && typeof t.contexte === 'boolean')
  } catch { return [] }
}
