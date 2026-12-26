import { acquisInferieur, niveauAcquis } from '../logique/niveaux'
import { COMPETENCES, niveauARevoir, niveauSolide, resultatTest, type Competence } from '../logique/questions'
import { niveauDe, pluriel, useApplication, useProgression } from './contexte'

export const NOMS_PARTIES: Record<Competence, string> = { vocabulaire: 'Vocabulaire et kanji', grammaire: 'Grammaire', lecture: 'Lecture', ecoute: 'Écoute' }

/** Résultat du test par compétence. Rien tant qu'aucune question n'a de réponse. */
export function ResultatTest() {
  const { questions, progression, synchroniserMaintenant } = useApplication()
  const { journal, reglages } = useProgression()
  const lignes = resultatTest(questions, journal, niveauDe(reglages))
  const niveaux = [...new Set(lignes.map((l) => l.niveau))]
  const fragile = niveauARevoir(lignes, niveauAcquis(reglages))
  const faites = lignes.reduce((n, l) => n + l.faites, 0)
  const total = lignes.reduce((n, l) => n + l.total, 0)
  if (!faites) return null
  return (
    <section data-role="resultat-test" data-fini={faites === total}>
      <h2>Test de niveau</h2>
      <table>
        <thead><tr><th scope="col">Compétence</th>{niveaux.map((n) => <th key={n} scope="col">N{n}</th>)}<th scope="col">Solide</th></tr></thead>
        <tbody>
          {COMPETENCES.map((c) => {
            const solide = niveauSolide(lignes, c)
            return (
              <tr key={c} data-competence={c}>
                <th scope="row">{NOMS_PARTIES[c]}</th>
                {niveaux.map((n) => {
                  const l = lignes.find((x) => x.niveau === n && x.competence === c)!
                  return <td key={n}>{l.faites < l.total ? '–' : `${l.justes} / ${l.total}`}</td>
                })}
                <td>{solide === null ? 'À finir' : solide === 'aucun' ? `N${niveaux[0]} à revoir` : `N${solide}`}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>{faites < total ? `Encore ${pluriel(total - faites, 'question', 'questions')}.` : 'Estimation : peu de questions par case, elle donne une idée et non une note.'}</p>
      {fragile && (
        <div data-role="niveau-fragile">
          <p>Ton vocabulaire ou ta grammaire N{fragile} semble fragile.</p>
          <button type="button" onClick={() => void progression.changerReglages({ acquis: acquisInferieur(fragile) }).then(synchroniserMaintenant)}>Revoir aussi le N{fragile}</button>
        </div>
      )}
    </section>
  )
}
