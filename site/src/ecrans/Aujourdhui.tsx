import { useEffect, useMemo, useRef, useState } from 'react'
import { cartesDues, choisirBloc, prochaineDate, type Contexte } from '../logique/blocs'
import { adresseEpreuve, conseiller, contexteEpreuve, EPREUVES, NOMS_EPREUVES, type Epreuve as TypeEpreuve } from '../logique/epreuves'
import { rappelExamen, type ExamenEnCours } from '../logique/examen'
import { blocsParJour, decaler, feuilleDuMois, jourDe, joursActifs } from '../logique/jours'
import { resteTest } from '../logique/questions'
import type { TypeBloc } from '../logique/types'
import { pluriel, useApplication, useContexteBloc, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { Guide } from './Guide'
import { useRetour } from './navigation'
import { Fleche, Nombre, ouvrirMois, reflet } from './Transitions'
import { heureDe } from './usePauseEcoute'

export const NOMS_BLOCS: Record<TypeBloc, string> = {
  revisions: 'Révisions', nouveaux: 'Nouveaux mots', tri: 'Ce que tu sais déjà',
  test: 'Test de niveau', questions: 'Questions', grammaire: 'Leçon de grammaire',
  lecture: 'Textes à lire', ecoute: 'Exercices d’écoute',
}
const CASES = 5
const dateDuJour = (jour: string) => new Date(`${jour}T12:00:00`)

export function IconeEpreuve({ epreuve }: { epreuve: TypeEpreuve }) {
  return (
    <span className="icone-epreuve" aria-hidden="true">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {epreuve === 'vocabulaire' && <path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14" />}
        {epreuve === 'grammaire' && <><rect x="4" y="2.5" width="16" height="19" rx="3" /><path d="M8 8h8m-8 4h8m-8 4h4" /></>}
        {epreuve === 'ecoute' && <path d="M3 16v-4a9 9 0 0 1 18 0v4M3 14a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-1a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2Z" />}
      </svg>
    </span>
  )
}

interface Partie { contexte: Contexte; suivant: TypeBloc | null }

/** Une épreuve de l'examen et ce qui y attend. */
function Epreuve({ contexte, suivant, conseillee }: Partie & { conseillee: boolean }) {
  const epreuve = contexte.epreuve!
  const { pauseEcoute: { fin } } = useApplication()
  const enPause = !suivant && fin && choisirBloc({ ...contexte, son: true, audio: true }) !== null
  if (!suivant && !enPause) {
    const prochaine = prochaineDate(contexte)
    return (
      <p data-role="epreuve" data-epreuve={epreuve}>
        <IconeEpreuve epreuve={epreuve} />
        <strong>{NOMS_EPREUVES[epreuve]}</strong>
        <span>{prochaine === null ? 'Rien pour l’instant'
          : `Suite ${new Date(prochaine).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}`}</span>
      </p>
    )
  }
  const dues = cartesDues(contexte).length
  // Le test s'annonce seul : les révisions attendent le bloc suivant.
  const detail = enPause ? `En pause jusqu’à ${heureDe(fin)}` : suivant === 'test' ? `${NOMS_BLOCS.test}, ${resteTest(contexte).texte}`
    : [suivant && suivant !== 'revisions' && NOMS_BLOCS[suivant], dues > 0 && `${dues} à réviser`].filter(Boolean).join(', ')
  return (
    <a data-role={conseillee ? 'action-principale' : 'epreuve'} data-epreuve={epreuve} href={adresseEpreuve(epreuve)}
      onPointerMove={reflet} onPointerDown={reflet}>
      <IconeEpreuve epreuve={epreuve} />
      <strong>{NOMS_EPREUVES[epreuve]}{conseillee && <span className="masque"> (épreuve conseillée)</span>}</strong>
      {detail && <span>{detail}</span>}
      <Fleche />
    </a>
  )
}

/** Un examen commencé sur cet appareil ne se fait pas oublier : son temps court toujours. */
function RappelExamen() {
  const { progression } = useApplication()
  const { reglages } = useProgression()
  const [examen, setExamen] = useState<ExamenEnCours | null>(null)
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => { progression.lireExamen().then(setExamen, () => setExamen(null)) }, [progression, reglages.repartirDe])
  const ouvert = !!examen?.fin
  useEffect(() => {
    if (!ouvert) return
    const f = () => setMaintenant(Date.now())
    const id = setInterval(f, 1000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [ouvert])
  const texte = rappelExamen(examen, maintenant)
  return texte && <a href="#/examen" data-role="rappel-examen">{texte}<Fleche /></a>
}

export function Aujourdhui() {
  const { journal, reglages } = useProgression()
  const contexte = useContexteBloc()
  const { maintenant } = contexte
  const [epreuves, conseil] = useMemo(() => {
    const l = EPREUVES.map((e) => contexteEpreuve(e, contexte))
    return [l.map((c) => ({ contexte: c, suivant: choisirBloc(c) })), conseiller(contexte, l)] as const
  }, [contexte])
  const aujourdhui = jourDe(maintenant)
  const date = dateDuJour(aujourdhui)
  const parJour = blocsParJour(journal)
  const faits = parJour.get(aujourdhui) ?? 0
  const semaine = Array.from({ length: 7 }, (_, i) => decaler(aujourdhui, i - 6))
  const feuille = useRef<HTMLDialogElement>(null)
  const [mois, setMois] = useState(false)
  useRetour(mois, () => feuille.current?.close())

  return (
    <>
      <h1 className="masque">Accueil</h1>
      <div className="panneau">
        <section data-role="suivant" data-guide-cible="revisions">
          <h2 className="masque">Les trois parties du JLPT</h2>
          <RappelExamen />
          {epreuves.map((e) => <Epreuve key={e.contexte.epreuve} {...e} conseillee={e.contexte.epreuve === conseil?.epreuve} />)}
        </section>

        <section data-role="objectif" data-guide-cible="objectif">
          <div className="ligne">
            <h2>Objectif du jour</h2>
            <strong><Nombre valeur={faits} /> / <Nombre valeur={reglages.objectif} decalage={String(faits).length} /> {reglages.objectif > 1 ? 'blocs' : 'bloc'}</strong>
          </div>
          <div className="jauge" aria-hidden="true">
            {Array.from({ length: reglages.objectif }, (_, i) => <span key={i} data-case={i < faits ? 'pleine' : 'vide'} />)}
          </div>
          <div className="ligne">
            <span>{joursActifs(journal, maintenant)} / 5 jours actifs</span>
            <button type="button" aria-haspopup="dialog" onClick={(e) => { ouvrirMois(e.currentTarget, feuille.current); setMois(true) }}>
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
        <EtatCompte />
      </div>

      <dialog ref={feuille} onClose={() => setMois(false)} data-role="feuille" aria-labelledby="titre-mois">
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
      <Guide lieu="accueil" />
    </>
  )
}
