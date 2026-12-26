import { useMemo, useState } from 'react'
import { noter, resultatsExamens, type Copie, type ExamenEnCours, type NotePartie } from '../logique/examen'
import { NOMS_EPREUVES } from '../logique/epreuves'
import { cleQuestion } from '../logique/questions'
import type { Question, TypeQuestion } from '../logique/types'
import { useApplication, useProgression } from './contexte'
import { Dialogue } from './Dialogue'
import { Info } from './Info'
import { Japonais, Phrase, Texte, TexteALire } from './Texte'

const NOMS_NOTES: Record<NotePartie['nom'], string> = { langue: 'Vocabulaire et grammaire', lecture: 'Lecture', langue_lecture: 'Vocabulaire, grammaire et lecture', ecoute: 'Écoute' }
const NOMS_TYPES: Record<TypeQuestion, string> = {
  lecture_kanji: 'Lire les kanji', orthographe: 'Écrire en kanji', contexte: 'Mot à trouver', paraphrase: 'Même sens', usage: 'Bon emploi du mot',
  forme: 'Phrase à compléter', ordre: 'Phrase à remettre en ordre', texte_trous: 'Texte à trous',
  lecture: 'Lecture', lecture_courte: 'Textes courts', lecture_moyenne: 'Textes moyens', lecture_longue: 'Texte long', lecture_info: 'Recherche d’information',
  ecoute: 'Écoute', ecoute_tache: 'Que faut-il faire ?', ecoute_points: 'Point précis', ecoute_generale: 'Idée générale', ecoute_expression: 'Que dire ?', ecoute_reponse: 'Réponse rapide',
}

/** Note estimée, détail par exercice et correction. */
export function ResultatExamen({ id, examen }: { id: string; examen: ExamenEnCours | null }) {
  const { questions, progression } = useApplication()
  const { journal } = useProgression()
  const [signalee, setSignalee] = useState(false)
  const resultat = useMemo(() => resultatsExamens(questions, journal).find((x) => x.id === id), [questions, journal, id])
  if (!resultat) return <><h1>Examen blanc</h1><p>Ce résultat n’est pas sur cet appareil.</p><a href="#/examen">Retour</a></>
  const note = noter(resultat)
  // Les choix faits ne sont gardés que sur l'appareil, pour le dernier examen.
  const choix = examen?.id === id ? examen.reponses : {}

  const signaler = async (q: Question) => {
    const ligne = journal.find((e) => e.element === cleQuestion(q.id) && e.resultat !== 'signale')!
    await progression.ajouter({ bloc: ligne.bloc, typeBloc: ligne.typeBloc, element: cleQuestion(q.id), resultat: 'signale', duree: 0 })
    setSignalee(true)
  }
  return (
    <div className="examen">
      <h1>Examen blanc N{resultat.niveau}</h1>
      {note && (
        <section data-role="note" data-recu={note.recu}>
          <p className="total"><strong>{note.total}</strong> / 180</p>
          <p className="decision">{note.recu ? 'Reçu' : 'Pas encore reçu'}</p>
          <Info titre="Note estimée" libelle="Explication : note estimée">
            Il faut {note.reussite} points au total, et le minimum dans chaque partie. Le vrai examen donne plus ou moins de poids à chaque question : la note réelle peut être différente.
          </Info>
          <table>
            <thead><tr><th scope="col">Partie</th><th scope="col">Note</th><th scope="col">Minimum</th></tr></thead>
            <tbody>{note.notes.map((p) => (
              <tr key={p.nom} data-assez={p.points >= p.minimum}><th scope="row">{NOMS_NOTES[p.nom]}</th><td>{p.points} / {p.sur}</td><td>{p.minimum}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}
      {signalee && <p role="status">Question signalée ✓ Elle ne compte plus.</p>}
      {resultat.copies.map((c) => {
        const types = [...new Set(c.reponses.map((r) => r.question.type))]
        const fautes = c.reponses.filter((r) => !r.juste)
        const reussies = c.reponses.filter((r) => r.juste)
        const item = (r: Copie['reponses'][number]) => <Corrige key={r.question.id} {...r} choisi={choix[r.question.id]} signaler={() => signaler(r.question)} />
        return (
          <section key={c.epreuve} data-role="copie">
            <h2>{NOMS_EPREUVES[c.epreuve]}</h2>
            <table>
              <thead className="masque"><tr><th scope="col">Exercice</th><th scope="col">Réponses justes</th></tr></thead>
              <tbody>{types.map((t) => {
                const l = c.reponses.filter((r) => r.question.type === t)
                return <tr key={t}><th scope="row">{NOMS_TYPES[t]}</th><td>{l.filter((r) => r.juste).length} / {l.length}</td></tr>
              })}</tbody>
            </table>
            {fautes.length > 0 && <details><summary>Corriger les fautes ({fautes.length})</summary><ul>{fautes.map(item)}</ul></details>}
            {reussies.length > 0 && <details><summary>Revoir les réussites ({reussies.length})</summary><ul>{reussies.map(item)}</ul></details>}
          </section>
        )
      })}
      <a href="#/examen">Retour</a>
    </div>
  )
}

/** Une question corrigée. Son contenu ne se charge qu'à l'ouverture. */
function Corrige({ question: q, juste, vide, choisi, signaler }: Copie['reponses'][number] & { choisi?: number; signaler: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <li>
      <details onToggle={(e) => setOuvert(e.currentTarget.open)}>
        <summary><Phrase>{q.phrase}</Phrase></summary>
        {ouvert && (
          <>
            {q.situation && <p>{q.situation}</p>}
            {q.texte && <TexteALire>{q.texte}</TexteALire>}
            {q.audio && <Dialogue nom={q.audio} test={false} corrige passer={() => setOuvert(false)} />}
            <p>Bonne réponse : <span lang="ja"><Japonais>{q.choix[0]}</Japonais></span></p>
            {!juste && vide && <p>Tu n’as pas répondu.</p>}
            {!juste && !!choisi && <p>Ta réponse : <span lang="ja"><Japonais>{q.choix[choisi]}</Japonais></span>. <Texte>{q.raisons[choisi - 1]}</Texte></p>}
            {q.explication.split('\n').map((l) => <p key={l}><Texte>{l}</Texte></p>)}
            {q.script && (
              <details data-role="script">
                <summary>Lire le dialogue</summary>
                <dl>{q.script.split('\n').map((l, i) => <div key={i}><dt>{{ N: 'Voix', F: 'Femme', M: 'Homme' }[l[0]]}</dt><dd lang="ja"><Japonais>{l.slice(3)}</Japonais></dd></div>)}</dl>
              </details>
            )}
            <button type="button" data-role="signaler" onClick={() => void signaler()}>Question douteuse ?</button>
          </>
        )}
      </details>
    </li>
  )
}
