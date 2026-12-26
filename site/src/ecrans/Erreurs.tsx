import { cleGrammaire } from '../logique/cartes'
import { CAUSES, erreurs, historique, SERIE, type Cause } from '../logique/questions'
import { pluriel, useApplication, useMaintenant, useProgression } from './contexte'
import { Info } from './Info'
import { Japonais, Phrase, Texte, TexteALire } from './Texte'

export const NOMS_CAUSES: Record<Cause, string> = { mot: 'Mots', kanji: 'Kanji', grammaire: 'Grammaire', comprehension: 'Compréhension', ecoute: 'Écoute' }

/** Carnet d'erreurs, rangé par cause. */
export function Erreurs() {
  const { questions, grammaire } = useApplication()
  const { journal } = useProgression()
  const liste = erreurs(questions, journal, useMaintenant())
  const { douteuses } = historique(journal)
  const signales = new Set(journal.filter((e) => e.resultat === 'signale').map((e) => e.element))
  const questionsSignalees = questions.filter((q) => douteuses.has(q.id))
  const pointsSignales = grammaire.filter((g) => signales.has(cleGrammaire(g.id)))

  return (
    <>
      {liste.length ? (
        <Info principal titre="Erreurs" libelle="Explication : quand une faute quitte la liste">
          Une faute quitte la liste après deux réussites, à des jours différents.
        </Info>
      ) : (
        <>
          <h1>Erreurs</h1>
          <p>Aucune faute à revoir.</p>
        </>
      )}
      {CAUSES.map((cause) => {
        const l = liste.filter((e) => e.cause === cause)
        if (!l.length) return null
        const restantes = l.filter((e) => !e.refaiteAujourdhui).length
        return (
          <section key={cause} data-role="erreurs" data-cause={cause}>
            <h2>{NOMS_CAUSES[cause]} ({l.length})</h2>
            {restantes > 0 ? <a data-role="relancer" href={`#/bloc/${cause}`}>Refaire {pluriel(Math.min(restantes, SERIE[cause]), 'question', 'questions')}</a>
              : <p>Terminé aujourd’hui ✓</p>}
            <ul>
              {l.map(({ question: q, reussites }) => (
                <li key={q.id}>
                  <details>
                    <summary><Phrase>{q.phrase}</Phrase></summary>
                    {q.texte && <TexteALire>{q.texte}</TexteALire>}
                    <p>Réponse : <span lang="ja"><Japonais>{q.choix[0]}</Japonais></span></p>
                    {q.explication.split('\n').map((x) => <p key={x}><Texte>{x}</Texte></p>)}
                  </details>
                  <span data-role="reussites">{reussites} / 2</span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {questionsSignalees.length + pointsSignales.length > 0 && (
        <section data-role="signales">
          <h2>Signalements</h2>
          <ul>
            {pointsSignales.map((g) => <li key={g.id}><span lang="ja"><Japonais>{g.titre}</Japonais></span> {g.sens}</li>)}
            {questionsSignalees.map((q) => <li key={q.id}><Phrase>{q.phrase}</Phrase></li>)}
          </ul>
        </section>
      )}
      <a href="#/progres">Retour</a>
    </>
  )
}
