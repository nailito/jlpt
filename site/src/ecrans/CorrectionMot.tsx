import { autreExemple, motAppris, phraseComplete, separerSens } from '../logique/correction-mot'
import { lireExplication } from '../logique/explication'
import { avecLecture } from '../logique/niveaux'
import type { Mot, Question } from '../logique/types'
import { Ecouter } from './Ecouter'
import { Ecriture } from './Ecriture'
import { AutreExemple, AutresReponses, DansLaPhrase, Partie, TaReponse } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'

/** Toujours dans le même ordre : ta réponse si elle est fausse, le mot, sa phrase, un autre exemple, les autres choix. Après une bonne réponse, le mot et sa phrase suffisent. */
export function CorrectionMot({ question: q, mot, choisi }: { question: Question; mot?: Mot; choisi: string | null }) {
  const appris = motAppris(q, mot)
  const juste = choisi === q.choix[0]
  const exemple = autreExemple(q, mot)
  return (
    <div className="details-correction correction-en-parties">
      <TaReponse question={q} choisi={choisi} />
      <Partie titre="Le mot">
        <div className="mot-appris">
          <p lang="ja" data-long={appris.ecriture.length > 7 || undefined}>{mot?.affixe && '～'}<Ecriture mode="lu"><Japonais>{appris.ecriture === appris.lecture ? appris.ecriture : avecLecture(appris)}</Japonais></Ecriture></p>
          <p><Texte>{appris.sens}</Texte></p>
          {mot && <Ecouter mot={mot} />}
        </div>
        {appris.emploi && <p><Texte>{appris.emploi}</Texte></p>}
        {mot?.pourquoi && <p className="traduction"><Texte>{mot.pourquoi}</Texte></p>}
      </Partie>
      <DansLaPhrase jp={phraseComplete(q, appris)} fr={lireExplication(q).traduction!} pourquoi={separerSens(q.pourquoi!).suite} />
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}
