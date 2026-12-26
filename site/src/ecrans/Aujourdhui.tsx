import { useMemo, useRef } from 'react'
import { cartesDues, choisirBloc, prochaineDate, type Contexte } from '../logique/blocs'
import { adresseEpreuve, conseiller, contexteEpreuve, EPREUVES, NOMS_EPREUVES, type Raison } from '../logique/epreuves'
import { blocsParJour, decaler, feuilleDuMois, jourDe, joursActifs } from '../logique/jours'
import type { TypeBloc } from '../logique/types'
import { pluriel, useApplication, useContexteBloc, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'

export const NOMS_BLOCS: Record<TypeBloc, string> = {
  revisions: 'Révisions', nouveaux: 'Nouveaux mots', tri: 'Trier les cartes',
  test: 'Test de niveau', questions: 'Questions', grammaire: 'Leçon de grammaire',
  lecture: 'Textes à lire', ecoute: 'Exercices d’écoute',
}
const RAISONS: Record<Raison, string> = {
  retard: 'beaucoup de révisions t’y attendent',
  moins_avancee: 'c’est ta partie la moins avancée',
  peu_travaillee: 'c’est la moins travaillée cette semaine',
}
const CASES = 5
const dateDuJour = (jour: string) => new Date(`${jour}T12:00:00`)

function Fleche() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  )
}

/** Une épreuve de l'examen et ce qui y attend. */
function Epreuve({ contexte, conseillee }: { contexte: Contexte; conseillee: boolean }) {
  const epreuve = contexte.epreuve!
  const suivant = choisirBloc(contexte)
  if (!suivant) {
    const prochaine = prochaineDate(contexte)
    return (
      <p data-role="epreuve" data-epreuve={epreuve}>
        <strong>{NOMS_EPREUVES[epreuve]}</strong>
        <span>{epreuve === 'ecoute' && !contexte.audio ? 'Le son est coupé'
          : prochaine === null ? 'Rien pour l’instant'
          : `Suite ${new Date(prochaine).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}`}</span>
      </p>
    )
  }
  const dues = cartesDues(contexte).length
  return (
    <a data-role={conseillee ? 'action-principale' : 'epreuve'} data-epreuve={epreuve} href={adresseEpreuve(epreuve)}>
      <strong>{NOMS_EPREUVES[epreuve]}</strong>
      <span>{suivant === 'revisions' ? '' : NOMS_BLOCS[suivant]}{suivant !== 'revisions' && dues > 0 && ', '}{dues > 0 && `${dues} à réviser`}</span>
      <Fleche />
    </a>
  )
}

export function Aujourdhui() {
  const { sansSon, changerSansSon, voix, synchro } = useApplication()
  const { journal, reglages } = useProgression()
  const contexte = useContexteBloc()
  const { maintenant } = contexte
  const [epreuves, conseil] = useMemo(() => {
    const l = EPREUVES.map((e) => contexteEpreuve(e, contexte))
    return [l, conseiller(contexte, l)] as const
  }, [contexte])
  const aujourdhui = jourDe(maintenant)
  const date = dateDuJour(aujourdhui)
  const parJour = blocsParJour(journal)
  const faits = parJour.get(aujourdhui) ?? 0
  const semaine = Array.from({ length: 7 }, (_, i) => decaler(aujourdhui, i - 6))
  const feuille = useRef<HTMLDialogElement>(null)

  return (
    <>
      <h1 className="masque">Accueil</h1>
      <div className="panneau">
        <section data-role="suivant">
          <h2 className="masque">Les trois parties du JLPT</h2>
          {epreuves.map((c) => <Epreuve key={c.epreuve} contexte={c} conseillee={c.epreuve === conseil?.epreuve} />)}
          {conseil && <p className="info">Commence par {NOMS_EPREUVES[conseil.epreuve]}{conseil.raison && ` : ${RAISONS[conseil.raison]}`}.</p>}
        </section>

        <section data-role="options" aria-label="Son et compte">
          <label className="son"><input type="checkbox" role="switch" checked={sansSon} onChange={(e) => changerSansSon(e.target.checked)} /> Sans le son</label>
          {!voix && !sansSon && <p className="info">Voix japonaise indisponible. Les cartes à l’oreille attendent.</p>}
          {synchro.etat !== 'non_configure' && <EtatCompte />}
        </section>

        <section data-role="objectif">
          <div className="ligne">
            <h2>Objectif du jour</h2>
            <strong>{faits} / {reglages.objectif} {reglages.objectif > 1 ? 'blocs' : 'bloc'}</strong>
          </div>
          <div className="jauge" aria-hidden="true">
            {Array.from({ length: reglages.objectif }, (_, i) => <span key={i} data-case={i < faits ? 'pleine' : 'vide'} />)}
          </div>
          <div className="ligne">
            <span>{joursActifs(journal, maintenant)} / 5 jours actifs</span>
            <button type="button" aria-haspopup="dialog" onClick={() => feuille.current?.showModal()}>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" />
              </svg>
              Voir le mois <Fleche />
            </button>
          </div>
          <ol className="semaine" aria-label="Les sept derniers jours">
            {semaine.map((jour) => {
              const d = dateDuJour(jour)
              const n = parJour.get(jour) ?? 0
              const nom = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
              return (
                <li key={jour} data-actif={n > 0} aria-current={jour === aujourdhui ? 'date' : undefined}>
                  {nom}<span>{d.getDate()}</span>
                  <span className="masque">{pluriel(n, 'bloc', 'blocs')}</span>
                </li>
              )
            })}
          </ol>
        </section>
      </div>

      <dialog ref={feuille} data-role="feuille" aria-labelledby="titre-mois">
        <form method="dialog" className="ligne">
          <h2 id="titre-mois">{date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>
          <button>Fermer</button>
        </form>
        <table>
          <thead><tr><th scope="col">Jour</th><th scope="col">Blocs</th></tr></thead>
          <tbody>
            {feuilleDuMois(journal, maintenant).reverse().map((l) => (
              <tr key={l.jour} data-jour={l.jour} data-blocs={l.blocs}>
                <th scope="row">{dateDuJour(l.jour).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}</th>
                <td>
                  <span aria-hidden="true">{Array.from({ length: Math.max(CASES, l.blocs) }, (_, i) => <span key={i} data-case={i < l.blocs ? 'pleine' : 'vide'}>{i < l.blocs ? '●' : '○'}</span>)}</span>{' '}
                  {l.blocs}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <EtatCompte />
      </dialog>
    </>
  )
}
