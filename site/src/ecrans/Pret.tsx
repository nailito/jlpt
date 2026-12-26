import { causeDe, REPONSES_PRET, suisJePret, type EtatPartie } from '../logique/questions'
import { niveauDe, pluriel, useApplication, useProgression } from './contexte'
import { Info } from './Info'
import { NOMS_PARTIES } from './ResultatTest'

const NOMS_ETATS: Record<EtatPartie, string> = { trop_tot: 'Trop tôt', fragile: 'Fragile', pret: 'Prêt' }

/** Suis-je prêt ? Un état par partie de l'examen, au niveau visé. */
export function Pret() {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const niveau = niveauDe(reglages)
  const { parties, global } = suisJePret(questions, journal, niveau)
  // Hors test de niveau : sans exercices de lecture et d'écoute, le tableau resterait à « Trop tôt » pour toujours.
  const causes = new Set(questions.filter((q) => q.niveau === niveau && !q.test).map(causeDe))
  const possible = causes.has('comprehension') && causes.has('ecoute')
  return (
    <section data-role="pret" data-etat={possible ? global : 'indisponible'}>
      {!possible ? (
        <>
          <h2>Suis-je prêt pour le {reglages.niveauVise} ?</h2>
          <p>Les exercices {reglages.niveauVise} ne sont pas encore dans le site.</p>
        </>
      ) : (
        <>
          <Info titre={`Suis-je prêt pour le ${reglages.niveauVise}\u00a0?`} libelle="Explication : estimation de préparation">
            Estimation sur les {REPONSES_PRET} dernières réponses {reglages.niveauVise} de chaque partie. Prêt : 70 % ou plus. La partie la plus faible décide, car elle peut faire échouer à elle seule. Une question déjà vue dans les 30 jours ne compte pas.
          </Info>
          <p data-role="etat-global"><strong>{NOMS_ETATS[global]}</strong></p>
          <table>
            <thead><tr><th scope="col">Partie</th><th scope="col">État</th><th scope="col">Réponses justes</th></tr></thead>
            <tbody>
              {parties.map((p) => (
                <tr key={p.competence} data-competence={p.competence} data-etat={p.etat}>
                  <th scope="row">{NOMS_PARTIES[p.competence]}</th>
                  <td>{NOMS_ETATS[p.etat]}</td>
                  <td>{p.reponses < REPONSES_PRET ? `Encore ${pluriel(REPONSES_PRET - p.reponses, 'réponse', 'réponses')}` : `${Math.round((100 * p.justes) / REPONSES_PRET)} %`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}
