import { useState } from 'react'
import { cleGrammaire } from '../logique/cartes'
import { preuves } from '../logique/explication'
import { CAUSES, erreurs, historique, SERIE, type Cause } from '../logique/questions'
import type { Question } from '../logique/types'
import { pluriel, useApplication, useMaintenant, useProgression } from './contexte'
import { Correction } from './Correction'
import { Dialogue } from './Dialogue'
import { Info } from './Info'
import { Sortie } from './navigation'
import { Japonais, Phrase, TexteALire } from './Texte'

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
                  <Faute question={q} />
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
      <Sortie vers="#/progres">Retour</Sortie>
    </>
  )
}

/** Son contenu ne se charge qu'à l'ouverture. */
function Faute({ question: q }: { question: Question }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <details onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary><Phrase>{q.phrase}</Phrase></summary>
      {ouvert && (
        <>
          {q.situation && <p>{q.situation}</p>}
          {q.texte && <TexteALire preuves={preuves(q)}>{q.texte}</TexteALire>}
          {q.audio && <Dialogue nom={q.audio} test={false} corrige passer={() => setOuvert(false)} />}
          <Correction question={q} choisi={null} seule />
        </>
      )}
    </details>
  )
}
