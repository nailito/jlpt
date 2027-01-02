export interface RepliqueOrale {
  qui: 'F' | 'M'
  jp: string
  fr: string
}

export interface QuestionOrale {
  demande: string
  choix: string[]
  juste: number
  preuves: number[]
  explication: string
}

export interface EvaluationOrale {
  id: string
  repliques: RepliqueOrale[]
  questions: QuestionOrale[]
}
