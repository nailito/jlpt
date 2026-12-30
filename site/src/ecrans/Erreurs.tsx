import { useState } from 'react'
import { preuves } from '../logique/explication'
import { sensCourt } from '../logique/proches'
import { CAUSES, erreurs, SERIE, type Cause } from '../logique/questions'
import { clesSignalees } from '../logique/signalement'
import type { Question } from '../logique/types'
import { pluriel, useApplication, useMaintenant, useProgression } from './contexte'
import { Correction } from './Correction'
import { Dialogue } from './Dialogue'
import { Ecriture } from './Ecriture'
import { Info } from './Info'
import { Sortie } from './navigation'
import { Japonais, Phrase, TexteALire } from './Texte'

export const NOMS_CAUSES: Record<Cause, string> = { mot: 'Mots', kanji: 'Kanji', grammaire: 'Grammaire', comprehension: 'Compréhension', ecoute: 'Écoute' }

/** Carnet d'erreurs, rangé par cause. */
export function Erreurs() {
  const { questions } = useApplication()
  const { journal, signalements } = useProgression()
  const liste = erreurs(questions, journal, useMaintenant())
  const signalees = clesSignalees(signalements)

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
      {signalees.length > 0 && (
        <section data-role="signales">
          <h2>Signalements</h2>
          <p>Pour en discuter. Elles restent dans tes exercices.</p>
          <ul>{signalees.map((cle) => <li key={cle}><Signalee cle={cle} /></li>)}</ul>
        </section>
      )}
      <Sortie vers="#/progres">Retour</Sortie>
    </>
  )
}

/** De quoi reconnaître une question signalée, qu'elle vienne d'une leçon, d'une révision ou d'un exercice. */
function Signalee({ cle }: { cle: string }) {
  const { questionsParId, motsParId, grammaireParId } = useApplication()
  const q = questionsParId.get(cle), id = cle.slice(cle.indexOf(':') + 1)
  const mot = motsParId.get(id), point = grammaireParId.get(id)
  if (q) return <Phrase>{q.phrase}</Phrase>
  if (mot) return <><span lang="ja">{mot.ecriture}</span> {sensCourt(mot)}</>
  if (point) return <><span lang="ja"><Japonais>{point.titre}</Japonais></span> {point.sens}</>
  if (cle.startsWith('dialogue:')) return <>Question sur un dialogue</>
  return <span lang="ja">{id}</span>
}

/** Son contenu ne se charge qu'à l'ouverture. */
function Faute({ question: q }: { question: Question }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <details onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary><Ecriture appui={false}><Phrase>{q.avecKanji?.phrase ?? q.phrase}</Phrase></Ecriture></summary>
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
