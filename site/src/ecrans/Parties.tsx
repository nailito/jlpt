import { useMemo } from 'react'
import { ADRESSE_TEST, aRevoir, COMPETENCES, competenceDe, erreurs, REPONSES_PRET, resteTest, resultatTest, SEUIL_PRET, suisJePret, texteCarnet, type Competence, type EtatPartie, type Partie } from '../logique/questions'
import { niveauDe, pluriel, useApplication, useContexteBloc, useMaintenant, useProgression } from './contexte'
import { Info } from './Info'
import { useVue } from './navigation'
import { NOMS_PARTIES } from './ResultatTest'
import { Fleche } from './Transitions'

const NOMS_COURTS: Record<Competence, string> = { ...NOMS_PARTIES, vocabulaire: 'Vocabulaire' }
const SUJETS: Record<Competence, string> = { vocabulaire: 'Le vocabulaire', grammaire: 'La grammaire', lecture: 'La lecture', ecoute: 'L’écoute' }
const assez = (p: Partie) => p.reponses >= REPONSES_PRET

/** La partie la plus faible décide : c'est elle qu'on nomme. */
function verdict(parties: Partie[], global: EtatPartie): string {
  if (global === 'pret') return 'Oui, dans les quatre parties.'
  const [faible] = parties.filter((p) => assez(p) && p.etat !== 'pret').sort((a, b) => a.justes - b.justes)
  return faible ? `Pas encore. ${SUJETS[faible.competence]} est à renforcer.` : 'Trop tôt pour le dire.'
}

const RAYON = 40
const TOUR = 2 * Math.PI * RAYON
const repere = (r: number) => [50 + r * Math.cos(2 * Math.PI * SEUIL_PRET), 50 + r * Math.sin(2 * Math.PI * SEUIL_PRET)]
const [x1, y1] = repere(RAYON - 4), [x2, y2] = repere(RAYON + 4)

/** Part de réponses justes. Tant qu'il en manque, le cercle les compte au lieu d'afficher un taux trompeur. */
function Anneau({ partie: p }: { partie: Partie }) {
  const part = (assez(p) ? p.justes : p.reponses) / REPONSES_PRET
  return (
    <span className="anneau">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={RAYON} />
        {part > 0 && <circle className="arc" data-attente={!assez(p) || undefined} cx="50" cy="50" r={RAYON} strokeDasharray={`${part * TOUR} ${TOUR}`} />}
        {assez(p) && <line data-atteint={p.etat === 'pret' || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />}
      </svg>
      <b>{assez(p) ? <>{Math.round(100 * part)}&#8239;%</> : <>{p.reponses}<small>sur {REPONSES_PRET}</small></>}</b>
    </span>
  )
}

function LienTest() {
  const contexte = useContexteBloc()
  const { nb, commence, texte } = useMemo(() => resteTest(contexte), [contexte])
  if (!nb) return null
  return (
    <a className="lien-test" href={ADRESSE_TEST}>
      <strong>{commence ? 'Reprendre le test' : 'Test de niveau'}</strong>
      <span>{texte}</span>
      <Fleche />
    </a>
  )
}

/** Toujours là, même sans erreur : le carnet garde aussi les signalements. */
function LienCarnet() {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const maintenant = useMaintenant()
  const texte = useMemo(() => texteCarnet(erreurs(questions, journal, maintenant)), [questions, journal, maintenant])
  return (
    <a className="lien-test" href="#/erreurs">
      <strong>Carnet d’erreurs</strong>
      <span>{texte}</span>
      <Fleche />
    </a>
  )
}

/** Suis-je prêt ? Un cercle par partie de l'examen, au niveau visé. Le détail s'ouvre au toucher. */
export function Parties() {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const maintenant = useMaintenant()
  const [ouverte, setOuverte] = useVue<Competence | null>('partie', null)
  const niveau = niveauDe(reglages)
  const { parties, global } = useMemo(() => suisJePret(questions, journal, niveau), [questions, journal, niveau])
  const partie = parties.find((p) => p.competence === ouverte)

  return (
    <section data-role="pret" data-etat={global}>
      <Info principal titre={`Prêt pour le ${reglages.niveauVise}\u202f?`} libelle="Explication : estimation de préparation">
        Estimation sur les {REPONSES_PRET} dernières réponses {reglages.niveauVise} de chaque partie. Le repère sur le cercle marque les 70 % à atteindre. La partie la plus faible décide, car elle peut faire échouer à elle seule. Une question déjà vue dans les 30 jours ne compte pas.
      </Info>
      <p className="verdict-pret">{verdict(parties, global)}</p>
      <LienTest />
      <LienCarnet />
      <div className="parties">
        {COMPETENCES.map((c) => {
          const p = parties.find((x) => x.competence === c)!
          return (
            <button key={c} type="button" data-competence={c} data-etat={p.etat} aria-expanded={ouverte === c} aria-controls="detail-partie" onClick={() => setOuverte(ouverte === c ? null : c)}>
              <Anneau partie={p} />
              <strong>{NOMS_COURTS[c]}</strong>
              <span className="etat">
                {p.etat === 'pret' && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}
                {p.etat === 'pret' ? 'Prêt' : assez(p) ? 'Fragile' : `Encore ${pluriel(REPONSES_PRET - p.reponses, 'réponse', 'réponses')}`}
              </span>
            </button>
          )
        })}
      </div>
      <div id="detail-partie" className="detail-partie" hidden={!partie}>
        {partie && <Detail partie={partie} maintenant={maintenant} />}
      </div>
    </section>
  )
}

function Detail({ partie: p, maintenant }: { partie: Partie; maintenant: Date }) {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const test = resultatTest(questions, journal, niveauDe(reglages)).filter((l) => l.competence === p.competence && l.total > 0 && l.faites === l.total)
  const nb = aRevoir(erreurs(questions, journal, maintenant).filter((e) => competenceDe(e.question) === p.competence))
  return (
    <>
      <p>
        <strong>{NOMS_PARTIES[p.competence]}</strong>{' : '}
        {p.reponses ? `${pluriel(p.justes, 'juste', 'justes')} sur ${p.reponses > 1 ? `les ${p.reponses} dernières réponses` : 'une réponse'}` : `aucune réponse ${reglages.niveauVise}`}
      </p>
      {p.reponses > 0 && (
        <div className="suite" style={{ gridTemplateColumns: `repeat(${p.reponses}, minmax(0, 14px))` }} aria-hidden="true">
          {p.suite.map((juste, i) => <i key={i} data-juste={juste} />)}
        </div>
      )}
      {assez(p) && <p className="bouts" aria-hidden="true"><span>Les plus anciennes</span><span>Les dernières</span></p>}
      {(test.length > 0 || nb > 0) && (
        <p className="faits">
          {test.length > 0 && <span>Test de niveau : {test.map((l) => `N${l.niveau} ${l.justes}\u00a0/\u00a0${l.total}`).join(', ')}</span>}
          {nb > 0 && <span>{pluriel(nb, 'erreur à revoir', 'erreurs à revoir')}</span>}
        </p>
      )}
    </>
  )
}
