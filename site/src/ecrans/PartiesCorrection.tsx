import type { ReactNode } from 'react'
import { separerSens } from '../logique/correction-mot'
import { choixAvecKanji } from '../logique/ecriture'
import type { Question } from '../logique/types'
import { Japonais, Texte } from './Texte'

/** Les morceaux communs à la correction d'un mot et à celle d'une règle. Chaque partie a son titre, toujours à la même place. */
export const Partie = ({ titre, children }: { titre: string; children: ReactNode }) => <section><h2>{titre}</h2>{children}</section>

interface Proprietes { question: Question; choisi: string | null }

const Choix = ({ question, children }: { question: Question; children: string }) => <span lang="ja" className="choix-ja"><Japonais>{choixAvecKanji(question, children)}</Japonais></span>

/** Le choix pris, quand il est faux : ce qu'il veut dire, puis pourquoi il ne va pas. */
export function TaReponse({ question: q, choisi }: Proprietes) {
  const rang = choisi === null ? 0 : q.choix.indexOf(choisi)
  if (rang < 1) return null
  const { sens, suite } = separerSens(q.raisons[rang - 1])
  return (
    <Partie titre="Ta réponse">
      <p><Choix question={q}>{choisi!}</Choix> : <Texte>{sens ?? ''}</Texte></p>
      <p><Texte>{suite}</Texte></p>
    </Partie>
  )
}

export const DansLaPhrase = ({ jp, fr, pourquoi }: { jp: string; fr: string; pourquoi: string }) => (
  <Partie titre="Dans la phrase">
    <p lang="ja" className="phrase-expliquee"><Japonais>{jp}</Japonais></p>
    <p><Texte>{fr}</Texte></p>
    <p className="traduction"><Texte>{pourquoi}</Texte></p>
  </Partie>
)

export const AutreExemple = ({ jp, fr }: { jp: string; fr: string }) => (
  <Partie titre="Un autre exemple">
    <p lang="ja" className="phrase-expliquee"><Japonais>{jp}</Japonais></p>
    <p>{fr}</p>
  </Partie>
)

/** Le sens de chaque autre choix se voit ; la raison s'ouvre en touchant la ligne. */
export const AutresReponses = ({ question: q, choisi }: Proprietes) => (
  <Partie titre="Les autres choix">
    {q.choix.slice(1).map((c, i) => {
      const { sens, suite } = separerSens(q.raisons[i])
      return c !== choisi && <details key={c}><summary data-long={c.replace(/｛(.+?)\|.+?｝/g, '$1').length > 8 || undefined}><Choix question={q}>{c}</Choix> <span><Texte>{sens ?? ''}</Texte></span></summary><p><Texte>{suite}</Texte></p></details>
    })}
  </Partie>
)
