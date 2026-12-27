import { COMPETENCES, estimerNiveau, niveauSolide, resultatTest, type Competence } from '../logique/questions'
import { niveauDe, pluriel, useApplication, useProgression } from './contexte'

export const NOMS_PARTIES: Record<Competence, string> = { vocabulaire: 'Vocabulaire et kanji', grammaire: 'Grammaire', lecture: 'Lecture', ecoute: 'Écoute' }

/** Résultat du test par compétence. Rien tant qu'aucune question n'a de réponse. */
export function ResultatTest({ compact = false }: { compact?: boolean }) {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const lignes = resultatTest(questions, journal, niveauDe(reglages))
  const niveaux = [...new Set(lignes.map((l) => l.niveau))]
  const faites = lignes.reduce((n, l) => n + l.faites, 0)
  const total = lignes.reduce((n, l) => n + l.total, 0)
  if (!faites) return null
  return (
    <section data-role="resultat-test" data-fini={faites === total}>
      <h2 className={compact ? 'masque' : undefined}>Test de niveau</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">{compact ? 'Bonnes réponses' : 'Compétence'}</th>
            {niveaux.map((n) => <th key={n} scope="col">N{n}</th>)}
            {!compact && <th scope="col">Solide</th>}
          </tr>
        </thead>
        <tbody>
          {COMPETENCES.map((c) => {
            const solide = niveauSolide(lignes, c)
            return (
              <tr key={c} data-competence={c}>
                <th scope="row">{NOMS_PARTIES[c]}</th>
                {niveaux.map((n) => {
                  const l = lignes.find((x) => x.niveau === n && x.competence === c)
                  return <td key={n}>{!l || l.faites < l.total ? '–' : `${l.justes} / ${l.total}`}</td>
                })}
                {!compact && <td>{solide === null ? 'À finir' : solide === 'aucun' ? `N${lignes.find((l) => l.competence === c)!.niveau} à revoir` : `N${solide}`}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
      {faites < total && <p>Encore {pluriel(total - faites, 'question', 'questions')}.</p>}
    </section>
  )
}

/** Le test montre que le niveau visé est déjà solide : reste à trouver les leçons qui manquent. */
export function useDejaSolide(): boolean {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const vise = niveauDe(reglages), niveau = estimerNiveau(resultatTest(questions, journal, vise))
  return typeof niveau === 'number' && niveau <= vise
}

/** Ce que le test change pour la suite, en une phrase. */
export function Depart({ activite }: { activite?: string }) {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const vise = niveauDe(reglages)
  const niveau = estimerNiveau(resultatTest(questions, journal, vise))
  const suite = activite ? ` On commence par ${activite}.` : ''
  const [titre, texte] = niveau === null ? ['Test terminé', '']
    : niveau === 'aucun' ? ['Cap sur le N5 !', (vise < 5 ? `C’est la base du N${vise}.` : 'On avance à ton rythme.') + suite]
    : niveau > vise ? [`Cap sur le N${niveau - 1} !`, `Tes bases du N${niveau} sont solides.${suite}`]
    : [`Ton N${niveau} est déjà solide`, 'On cherche ce qu’il te manque ?']
  return <><h1>{titre}</h1>{texte && <p className="introduction" data-role="bilan">{texte}</p>}</>
}
