import { exempleRegle, phraseRemplie, regleApprise } from '../logique/correction-mot'
import { lireExplication } from '../logique/explication'
import { formesExpliquees } from '../logique/lecons-grammaire'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { AutreExemple, AutresReponses, DansLaPhrase, Partie, TaReponse } from './PartiesCorrection'
import { Construire } from './Regle'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

interface Proprietes { question: Question; versLecon?: boolean }
interface ProprietesRegle { id?: string; /** Pour une question du test sans leçon. */ question?: Question; versLecon?: boolean }

/** La règle demandée : son nom, son sens, quand l'employer et comment la construire. « versLecon » : hors d'un exercice en cours. */
export function LaRegle({ id = '', question, versLecon }: ProprietesRegle) {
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
      {regle && (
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
