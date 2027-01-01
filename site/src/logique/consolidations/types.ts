export interface OptionConsolidation {
  texte: string
  juste: boolean
  retour: string
}

export interface CasConsolidation {
  id: string
  situation: string
  phrase: string
  choix: OptionConsolidation[]
  traduction: string
  explication: string
}

export interface SerieConsolidation {
  id: string
  niveau: 4 | 5
  titre: string
  questions: CasConsolidation[]
}
