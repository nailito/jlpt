export const formes = ['te', 'ta', 'nai', 'potentiel', 'passif', 'causatif'] as const
export type Forme = typeof formes[number]
export const noms: Record<Forme, string> = { te: 'Forme en て', ta: 'Forme en た', nai: 'Forme en ない', potentiel: 'Potentiel', passif: 'Passif', causatif: 'Causatif' }
export interface Verbe {
  jp: string
  kana: string
  sens: string
  groupe: 'godan' | 'ichidan' | 'irregulier'
}
export interface Situation {
  verbe: string
  forme: Forme
  avant: string
  apres: string
  fr: string
}
export interface Solution {
  jp: string
  kana: string
  famille: string
  regle: string
}
export interface Tentative {
  forme: Forme
  verbe: string
  famille: string
  juste: boolean
  contexte: boolean
}
