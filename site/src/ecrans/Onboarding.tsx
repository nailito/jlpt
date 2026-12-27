import { useEffect, useRef, useState, type FormEvent } from 'react'
import { contexteEpreuve, EPREUVES, NOMS_EPREUVES } from '../logique/epreuves'
import { ADRESSE_TEST, questionsTest } from '../logique/questions'
import type { Reglages } from '../logique/types'
import { IconeEpreuve } from './Aujourdhui'
import { PremiersPas } from './PremiersPas'
import { Fleche } from './Transitions'
import { pluriel, useApplication, useContexteBloc } from './contexte'

type Vise = Reglages['niveauVise']

const NIVEAUX: Vise[] = ['N5', 'N4', 'N3']
/** Deux écrans après la création du compte : l'examen visé, puis le test qui estime le niveau. */
export function Onboarding({ terminer }: { terminer: (adresse: string) => void }) {
  const { progression, synchroniserMaintenant, guide } = useApplication()
  const contexte = useContexteBloc()
  const [etape, setEtape] = useState<1 | 2>(1)
  const [vise, setVise] = useState<Vise | null>(null)
  const [erreur, setErreur] = useState('')
  const titre = useRef<HTMLHeadingElement>(null)
  const premier = useRef(true)

  useEffect(() => {
    if (premier.current) premier.current = false
    else { titre.current?.focus(); window.scrollTo(0, 0) }
  }, [etape])

  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    if (!vise) return
    try {
      await progression.changerReglages({ niveauVise: vise })
      // Page rechargée avant de choisir : le compte n'est plus neuf, le site s'ouvre sur l'accueil.
      guide.changer('bienvenue')
      setErreur('')
      setEtape(2)
      void synchroniserMaintenant()
    } catch { setErreur('Ton choix n’a pas été enregistré. Réessaie.') }
  }

  const etapes = (
    <div className="etape" data-etape={etape}>
      <span className="masque">Étape {etape} sur 2</span>
      <i /><i />
    </div>
  )

  if (etape === 1) {
    return (
      <PremiersPas pose="bienvenue">
        {etapes}
        <h1 ref={titre} tabIndex={-1}>Quel JLPT vises-tu&nbsp;?</h1>
        <form onSubmit={enregistrer}>
          <fieldset className="options">
            <legend className="masque">Niveau visé</legend>
            {NIVEAUX.map((n) => (
              <label key={n}>
                {n}
                <input type="radio" name="vise" value={n} checked={vise === n} onChange={() => setVise(n)} />
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
                  <path d="m5 12 4 4 10-10" />
                </svg>
              </label>
            ))}
          </fieldset>
          {erreur && <p role="alert">{erreur}</p>}
          <button type="submit" data-role="action-principale" disabled={!vise}>Continuer <Fleche /></button>
        </form>
        <small>N2 et N1 bientôt disponibles</small>
      </PremiersPas>
    )
  }
  const parties = EPREUVES.map((epreuve) => ({ epreuve, nombre: questionsTest(contexteEpreuve(epreuve, contexte)).length }))
  const total = parties.reduce((n, p) => n + p.nombre, 0)
  return (
    <PremiersPas pose="guide" retour={() => setEtape(1)}>
      {etapes}
      <h1 ref={titre} tabIndex={-1}>Ton test de niveau</h1>
      <p className="introduction"><strong>{pluriel(total, 'question', 'questions')}</strong> pour trouver ton point de départ.</p>
      <ul className="parties-test">
        {parties.map(({ epreuve, nombre }) => (
          <li key={epreuve}><IconeEpreuve epreuve={epreuve} />{NOMS_EPREUVES[epreuve]} <strong>{nombre}</strong></li>
        ))}
      </ul>
      <p className="pause-test">Tu peux faire une pause et reprendre plus tard dans Progrès.</p>
      <button type="button" data-role="action-principale" onClick={() => terminer(ADRESSE_TEST)}>Commencer le test</button>
      <button type="button" onClick={() => terminer('#/aujourdhui')}>Plus tard</button>
    </PremiersPas>
  )
}
