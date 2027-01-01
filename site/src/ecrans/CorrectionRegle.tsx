import { exempleRegle, phraseRemplie, regleApprise, separerTraduction } from '../logique/correction-mot'
import { lireExplication } from '../logique/explication'
import { formesExpliquees, type Production } from '../logique/lecons-grammaire'
import { reponsesMontrees } from '../logique/production'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { AutreExemple, AutresReponses, DansLaPhrase, Partie, TaReponse } from './PartiesCorrection'
import { Construire } from './Regle'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

interface Proprietes { question: Question; versLecon?: boolean }
interface ProprietesRegle { id?: string; /** Pour une question du test sans leçon. */ question?: Question; versLecon?: boolean; /** Dans une leçon : ses exemples donneraient la réponse d'une question à venir. */ sansConstruction?: boolean }

/** La règle demandée : son nom, son sens, quand l'employer et comment la construire. « versLecon » : hors d'un exercice en cours. */
export function LaRegle({ id = '', question, versLecon, sansConstruction }: ProprietesRegle) {
  const { grammaireParId } = useApplication()
  const { contenu, erreur } = useGrammaire()
  const point = grammaireParId.get(id)
  const regle = point && contenu?.regles[point.id]
  const { titre, sens } = point ?? regleApprise(question!)
  const formes = regle ? formesExpliquees(regle) : []
  const lecon = versLecon && point && contenu?.lecons.find((l) => l.regles.includes(point.id))
  return (
    <Partie titre="La règle">
      <div className="regle-apprise">
        <p lang="ja" data-long={titre.replace(/｛(.+?)\|.+?｝/g, '$1').length > 11 || undefined}><Japonais>{titre}</Japonais></p>
        <p><Texte>{sens}</Texte></p>
      </div>
      {regle ? <p><Texte>{regle.quand}</Texte></p> : point && (contenu || erreur) && <p><Texte>{point.explication}</Texte></p>}
      {regle && !sansConstruction && (
        <details>
          <summary>Comment la construire</summary>
          <div className="regle-simple">
            <Construire regle={regle} />
            {formes.length > 0 && <ul className="formes">{formes.map((f) => <li key={f}><Texte>{f}</Texte></li>)}</ul>}
          </div>
        </details>
      )}
      {lecon && <p><a className="lien" href={`#/lecon/${lecon.id}`}>Voir la leçon</a></p>}
    </Partie>
  )
}

/** La même structure que pour un mot, avec la règle à la place du mot. */
export function CorrectionRegle({ question: q, choisi, versLecon }: Proprietes & { choisi: string | null }) {
  const { contenu } = useGrammaire()
  const id = q.lien?.slice(5) ?? ''
  const juste = choisi === q.choix[0]
  const exemple = contenu?.regles[id] && exempleRegle(q, id, contenu)
  return (
    <div className="details-correction correction-en-parties">
      <TaReponse question={q} choisi={choisi} />
      <LaRegle id={id} question={q} versLecon={versLecon} />
      <DansLaPhrase jp={phraseRemplie(q)} fr={lireExplication(q).traduction!} pourquoi={q.pourquoi!} />
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}

/** Après une phrase écrite : la réponse, la règle, la phrase traduite et pourquoi, puis la tournure proche à ne pas confondre. */
export function CorrectionEcrite({ regle: id, exercice, donnee, solution }: { regle: string; exercice: Production; /** null après « Je ne sais pas ». */ donnee: string | null; /** La formulation reconnue, si la réponse est juste. */ solution?: string }) {
  const { contenu } = useGrammaire()
  const montrees = reponsesMontrees(exercice)
  const { traduction, suite } = separerTraduction(exercice.pourquoi)
  const nuance = contenu?.regles[id]?.nuance
  return (
    <div className="details-correction correction-en-parties">
      {donnee && !solution && <Partie titre="Ta réponse"><p lang="ja" className="phrase-expliquee">{donnee}</p></Partie>}
      <Partie titre="La bonne réponse"><p lang="ja" className="phrase-expliquee">{montrees.map((r, i) => <span key={r}>{i > 0 && '、'}<Japonais>{r}</Japonais></span>)}</p></Partie>
      <LaRegle id={id} />
      <DansLaPhrase jp={exercice.phrase.replace('（　）', `【${solution ?? montrees[0]}】`)} fr={traduction!} pourquoi={suite} />
      {!solution && nuance && <Partie titre="Ne confonds pas"><p><Texte>{nuance}</Texte></p></Partie>}
    </div>
  )
}
