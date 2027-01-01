import { autreExemple, autreExempleKanji, motAppris, phraseComplete, phraseDuMot, phraseEnKanji, separerPhrase, separerSens } from '../logique/correction-mot'
import { choixAvecKanji } from '../logique/ecriture'
import { kanjiExpliques, lireExplication } from '../logique/explication'
import { avecLecture } from '../logique/niveaux'
import type { Mot, Question } from '../logique/types'
import type { ReactNode } from 'react'
import { useApplication } from './contexte'
import { Ecouter } from './Ecouter'
import { Ecriture } from './Ecriture'
import { LesKanji } from './Explication'
import { AutreExemple, AutresPhrases, AutresReponses, DansLaPhrase, Partie, PhraseDite, TaReponse } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'
import { useFichesKanji } from './useLecons'

interface Proprietes { question: Question; mot?: Mot; choisi: string | null }

/** Le mot demandé, avec son sens ici, son audio, et pourquoi il a ces kanji. */
export function LeMot({ appris, mot, children }: { appris: ReturnType<typeof motAppris>; mot?: Mot; children?: ReactNode }) {
  return (
    <Partie titre="Le mot">
      <div className="mot-appris">
        <p lang="ja" data-long={appris.ecriture.length > 7 || undefined}>{mot?.affixe && '～'}<Ecriture mode="lu"><Japonais>{appris.ecriture === appris.lecture ? appris.ecriture : avecLecture(appris)}</Japonais></Ecriture></p>
        <p><Texte>{appris.sens}</Texte></p>
        {mot && <Ecouter mot={mot} />}
      </div>
      {appris.emploi && <p><Texte>{appris.emploi}</Texte></p>}
      {mot?.pourquoi && <p className="traduction"><Texte>{mot.pourquoi}</Texte></p>}
      {children}
    </Partie>
  )
}

/** Toujours dans le même ordre : ta réponse si elle est fausse, le mot, sa phrase, un autre exemple, les autres choix. Après une bonne réponse, le mot et sa phrase suffisent. */
export function CorrectionMot({ question: q, mot, choisi }: Proprietes) {
  const appris = motAppris(q, mot)
  const juste = choisi === q.choix[0]
  const exemple = autreExemple(q, mot)
  return (
    <div className="details-correction correction-en-parties">
      <TaReponse question={q} choisi={choisi} />
      <LeMot appris={appris} mot={mot} />
      <DansLaPhrase jp={phraseComplete(q, appris)} fr={lireExplication(q).traduction!} pourquoi={separerSens(q.pourquoi!).suite} />
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}

/** Lire un mot, ou l'écrire en kanji : le même ordre, avec en plus chaque kanji du mot. */
export function CorrectionKanji({ question: q, mot, choisi, ecrite }: Proprietes & { /** Lecture tapée : aucun choix n'a été montré. */ ecrite?: boolean }) {
  const { motsParId, kanji: fiches } = useApplication()
  const { contenu: lecons } = useFichesKanji()
  const juste = choisi === q.choix[0]
  const exemple = autreExempleKanji(q, mot)
  return (
    <div className="details-correction correction-en-parties">
      {ecrite && choisi !== null && !q.choix.includes(choisi)
        ? <Partie titre="Ta réponse"><p><span lang="ja" className="choix-ja">{choisi}</span></p></Partie>
        : <TaReponse question={q} choisi={choisi} />}
      <LeMot appris={motAppris(q, mot)} mot={mot} />
      {!juste && <LesKanji kanji={kanjiExpliques(q, lecons ?? [], motsParId, fiches)} />}
      <DansLaPhrase jp={phraseEnKanji(q)} fr={lireExplication(q).traduction!} />
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && !ecrite && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}

/** « Même sens » et « bien employer le mot » : le même ordre, mais chaque choix est une phrase entière. */
export function CorrectionPhrases({ question: q, mot, choisi }: Proprietes) {
  const appris = motAppris(q, mot)
  const juste = choisi === q.choix[0]
  const exemple = autreExemple(q, mot)
  const fr = lireExplication(q).traduction!
  const usage = q.type === 'usage'
  const autres = q.choix.slice(1).map((choix, i) => {
    const { traduction, suite } = separerPhrase(q.raisons[i])
    // Une phrase où le mot est mal employé ne veut pas dire cela : c'est ce qu'elle essaie de dire.
    return { choix, jp: choixAvecKanji(q, choix), traduction: usage ? `On veut dire : ${traduction}` : traduction, suite }
  })
  const prise = autres.find((c) => c.choix === choisi)
  return (
    <div className="details-correction correction-en-parties">
      {prise && <PhraseDite titre="Ta réponse" {...prise} />}
      <LeMot appris={appris} mot={mot} />
      {usage
        ? <PhraseDite titre="La bonne phrase" jp={phraseDuMot(q, appris)} traduction={fr} suite={separerSens(q.pourquoi!).suite} />
        : <><DansLaPhrase jp={phraseDuMot(q, appris)} fr={fr} /><PhraseDite titre="La phrase de même sens" jp={choixAvecKanji(q, q.choix[0])} {...separerPhrase(q.pourquoi!)} /></>}
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresPhrases phrases={autres.filter((c) => c !== prise)} />}
    </div>
  )
}
