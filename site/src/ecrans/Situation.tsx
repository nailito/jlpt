import { cleGrammaire, estAcquise } from '../logique/cartes'
import { erreurs } from '../logique/questions'
import { pluriel, useApplication, useMaintenant, useProgression } from './contexte'
import { Pret } from './Pret'
import { ResultatTest } from './ResultatTest'

/** Haut de Progrès : suis-je prêt, erreurs, test et grammaire. */
export function Situation() {
  const { questions, grammaire } = useApplication()
  const { cartes, journal } = useProgression()
  const nb = erreurs(questions, journal, useMaintenant()).length
  return (
    <>
      <Pret />
      <p data-role="lien-erreurs"><a href="#/erreurs">{nb ? pluriel(nb, 'erreur à revoir', 'erreurs à revoir') : 'Carnet d’erreurs'}</a></p>
      <ResultatTest />
      <section data-role="grammaire">
        <h2>Grammaire</h2>
        <ul>
          {([5, 4, 3] as const).map((n) => {
            const l = grammaire.filter((g) => g.niveau === n)
            return <li key={n}>N{n} : {l.filter((g) => estAcquise(cartes.get(cleGrammaire(g.id)))).length} / {l.length} points acquis</li>
          })}
        </ul>
      </section>
    </>
  )
}
