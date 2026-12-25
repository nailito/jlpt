import { COMPETENCES, niveauSolide, resultatTest, type Competence } from '../logique/questions'
import { pluriel, useApplication, useProgression } from './contexte'

export const NOMS_PARTIES: Record<Competence, string> = { vocabulaire: 'Vocabulaire et kanji', grammaire: 'Grammaire', lecture: 'Lecture', ecoute: 'Écoute' }
const NIVEAUX = [5, 4, 3] as const

/** Résultat du test par compétence. Rien tant qu'aucune question n'a de réponse. */
export function ResultatTest() {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const lignes = resultatTest(questions, journal)
  const faites = lignes.reduce((n, l) => n + l.faites, 0)
  const total = lignes.reduce((n, l) => n + l.total, 0)
  if (!faites) return null
  return (
    <section data-role="resultat-test" data-fini={faites === total}>
      <h2>Test de niveau</h2>
      <table>
        <thead><tr><th scope="col">Compétence</th>{NIVEAUX.map((n) => <th key={n} scope="col">N{n}</th>)}<th scope="col">Solide</th></tr></thead>
        <tbody>
          {COMPETENCES.map((c) => {
            const solide = niveauSolide(lignes, c)
            return (
              <tr key={c} data-competence={c}>
                <th scope="row">{NOMS_PARTIES[c]}</th>
                {NIVEAUX.map((n) => {
                  const l = lignes.find((x) => x.niveau === n && x.competence === c)!
                  return <td key={n}>{l.faites < l.total ? '–' : `${l.justes} / ${l.total}`}</td>
                })}
                <td>{solide === null ? 'À finir' : solide === 'aucun' ? 'N5 à revoir' : `N${solide}`}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>{faites < total ? `Encore ${pluriel(total - faites, 'question', 'questions')}.` : 'Estimation : peu de questions par case, elle donne une idée et non une note.'}</p>
    </section>
  )
}
