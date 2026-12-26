import { etatsLecons, prochaineLecon, type Lecon } from '../logique/lecons'
import { niveauAcquis } from '../logique/niveaux'
import { pluriel, useProgression } from './contexte'
import { lireReprise, useLecons } from './useLecons'

export function Lecons() {
  const { contenu, erreur, reessayer } = useLecons()
  const { journal, reglages } = useProgression()
  if (erreur) return <><h1>Leçons</h1><p role="alert">Les leçons n’ont pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!contenu) return <p role="status">Chargement…</p>
  const { lecons } = contenu
  const etats = etatsLecons(journal)
  const reprise = lireReprise()
  const commencee = reprise && !etats.has(reprise.id) ? lecons.find((l) => l.id === reprise.id) : undefined
  const prochaine = commencee ?? prochaineLecon(lecons, journal, niveauAcquis(reglages))
  return (
    <div className="lecons">
      <h1>Leçons</h1>
      {prochaine ? (
        <a className="prochaine" href={`#/lecon/${prochaine.id}`}>
          <span>{commencee ? 'À reprendre' : 'Prochaine leçon'} · N{prochaine.niveau}</span>
          <strong>{prochaine.titre}</strong>
          <span className="grand" lang="ja">{prochaine.kanji.map((k) => k.kanji).join(' ')}</span>
        </a>
      ) : <p>Toutes les leçons sont faites. Bravo !</p>}
      {([5, 4, 3] as const).map((n) => <Niveau key={n} niveau={n} lecons={lecons.filter((l) => l.niveau === n)} ouvert={n === (prochaine?.niveau ?? 5)} />)}
    </div>
  )
}

function Niveau({ niveau, lecons, ouvert }: { niveau: number; lecons: Lecon[]; ouvert: boolean }) {
  const { journal } = useProgression()
  const etats = etatsLecons(journal)
  const faites = lecons.filter((l) => etats.has(l.id)).length
  return (
    <details className="niveau" open={ouvert} data-niveau={niveau}>
      <summary><h2>N{niveau}</h2><span>{faites} / {pluriel(lecons.length, 'leçon', 'leçons')}</span></summary>
      <ol>
        {lecons.map((l) => {
          const etat = etats.get(l.id)
          return (
            <li key={l.id} data-etat={etat}>
              <a href={`#/lecon/${l.id}`}>
                <span lang="ja">{l.kanji.map((k) => k.kanji).join('')}</span>
                <span>{l.titre}</span>
                {etat && <span className="etat">{etat === 'faite' ? 'Faite' : 'Déjà su'}</span>}
              </a>
            </li>
          )
        })}
      </ol>
    </details>
  )
}
