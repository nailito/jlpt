import type { ReactNode } from 'react'
import { autreExemple, motAppris, phraseComplete, separerSens } from '../logique/correction-mot'
import { choixAvecKanji } from '../logique/ecriture'
import { lireExplication } from '../logique/explication'
import { avecLecture } from '../logique/niveaux'
import type { Mot, Question } from '../logique/types'
import { Ecouter } from './Ecouter'
import { Ecriture } from './Ecriture'
import { Japonais, Texte } from './Texte'

/** Toujours dans le même ordre : ta réponse si elle est fausse, le mot, sa phrase, un autre exemple, les autres choix. Après une bonne réponse, le mot et sa phrase suffisent. */
export function CorrectionMot({ question: q, mot, choisi }: { question: Question; mot?: Mot; choisi: string | null }) {
  const appris = motAppris(q, mot)
  const juste = choisi === q.choix[0]
  const prise = juste || choisi === null ? 0 : q.choix.indexOf(choisi)
  const faute = prise > 0 && separerSens(q.raisons[prise - 1])
  const exemple = autreExemple(q, mot)
  const ecrit = (c: string) => <span lang="ja" className="choix-ja"><Japonais>{choixAvecKanji(q, c)}</Japonais></span>
  return (
    <div className="details-correction correction-mot">
      {faute && (
        <Partie titre="Ta réponse">
          <p>{ecrit(choisi!)} : <Texte>{faute.sens ?? ''}</Texte></p>
          <p><Texte>{faute.suite}</Texte></p>
        </Partie>
      )}
      <Partie titre="Le mot">
        <div className="mot-appris">
          <p lang="ja" data-long={appris.ecriture.length > 7 || undefined}>{mot?.affixe && '～'}<Ecriture mode="lu"><Japonais>{appris.ecriture === appris.lecture ? appris.ecriture : avecLecture(appris)}</Japonais></Ecriture></p>
          <p><Texte>{appris.sens}</Texte></p>
          {mot && <Ecouter mot={mot} />}
        </div>
        {appris.emploi && <p><Texte>{appris.emploi}</Texte></p>}
        {mot?.pourquoi && <p className="traduction"><Texte>{mot.pourquoi}</Texte></p>}
      </Partie>
      <Partie titre="Dans la phrase">
        <p lang="ja" className="phrase-expliquee"><Japonais>{phraseComplete(q, appris)}</Japonais></p>
        <p><Texte>{lireExplication(q).traduction!}</Texte></p>
        <p className="traduction"><Texte>{separerSens(q.pourquoi!).suite}</Texte></p>
      </Partie>
      {!juste && exemple && (
        <Partie titre="Un autre exemple">
          <p lang="ja" className="phrase-expliquee"><Japonais>{exemple.jp}</Japonais></p>
          <p>{exemple.fr}</p>
        </Partie>
      )}
      {!juste && (
        <Partie titre="Les autres choix">
          {q.choix.slice(1).map((c, i) => {
            const { sens, suite } = separerSens(q.raisons[i])
            return c !== choisi && <details key={c}><summary>{ecrit(c)} <span><Texte>{sens ?? ''}</Texte></span></summary><p><Texte>{suite}</Texte></p></details>
          })}
        </Partie>
      )}
    </div>
  )
}

const Partie = ({ titre, children }: { titre: string; children: ReactNode }) => <section><h2>{titre}</h2>{children}</section>
