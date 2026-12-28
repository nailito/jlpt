import { exempleRegle, phraseRemplie, regleApprise } from '../logique/correction-mot'
import { lireExplication } from '../logique/explication'
import { formesExpliquees } from '../logique/lecons-grammaire'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { AutreExemple, AutresReponses, DansLaPhrase, Partie, TaReponse } from './PartiesCorrection'
import { Construire } from './Regle'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

/** La même structure que pour un mot, avec la règle à la place du mot. « versLecon » : hors d'un exercice en cours. */
export function CorrectionRegle({ question: q, choisi, versLecon }: { question: Question; choisi: string | null; versLecon?: boolean }) {
  const { grammaireParId } = useApplication()
  const { contenu, erreur } = useGrammaire()
  const point = grammaireParId.get(q.lien?.slice(5) ?? '')
  const regle = point && contenu?.regles[point.id]
  const { titre, sens } = regleApprise(q, point)
  const juste = choisi === q.choix[0]
  const exemple = regle && exempleRegle(q, point.id, contenu)
  const formes = regle ? formesExpliquees(regle) : []
  const lecon = versLecon && point && contenu?.lecons.find((l) => l.regles.includes(point.id))
  return (
    <div className="details-correction correction-en-parties">
      <TaReponse question={q} choisi={choisi} />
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
      <DansLaPhrase jp={phraseRemplie(q)} fr={lireExplication(q).traduction!} pourquoi={q.pourquoi!} />
      {!juste && exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresReponses question={q} choisi={choisi} />}
    </div>
  )
}
