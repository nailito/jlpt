import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ADRESSE_TEST, questionsTest } from '../logique/questions'
import type { Reglages } from '../logique/types'
import { useApplication, useContexteBloc } from './contexte'

type Vise = Reglages['niveauVise']

function Options<T extends string>({ titre, nom, options, choix, choisir }: { titre: string; nom: string; options: [T, string][]; choix: T | null; choisir: (v: T) => void }) {
  return (
    <fieldset className="options" data-nombre={options.length}>
      <legend>{titre}</legend>
      {options.map(([v, texte]) => (
        <label key={v}><input type="radio" name={nom} checked={choix === v} onChange={() => choisir(v)} /> {texte}</label>
      ))}
    </fieldset>
  )
}

/** Deux écrans après la création du compte : l'examen visé, puis le test qui estime le niveau. */
export function Onboarding({ terminer }: { terminer: (adresse: string) => void }) {
  const { progression, synchroniserMaintenant } = useApplication()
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
      setErreur('')
      setEtape(2)
      void synchroniserMaintenant()
    } catch { setErreur('Ton choix n’a pas été enregistré. Réessaie.') }
  }

  const entete = (texte: string): ReactNode => (
    <>
      <p className="etape"><span className="masque">Étape </span>{etape}<span aria-hidden="true">/</span><span className="masque"> sur </span>2</p>
      <h1 ref={titre} tabIndex={-1}>{texte}</h1>
    </>
  )

  if (etape === 1) {
    return (
      <>
        {entete('Quel examen ?')}
        <form onSubmit={(e) => void enregistrer(e)}>
          <Options titre="Niveau visé" nom="vise" options={[['N4', 'N4'], ['N3', 'N3']]} choix={vise} choisir={setVise} />
          {erreur && <p role="alert">{erreur}</p>}
          <button type="submit" data-role="action-principale" disabled={!vise}>Continuer</button>
        </form>
      </>
    )
  }
  return (
    <>
      {entete('Situer ton niveau')}
      <p>{questionsTest(contexte).length} questions pour estimer ton niveau et choisir par où commencer. Tu peux t’arrêter et reprendre plus tard.</p>
      <button type="button" data-role="action-principale" onClick={() => terminer(ADRESSE_TEST)}>Commencer</button>
      <button type="button" onClick={() => terminer('#/aujourdhui')}>Plus tard</button>
      <button type="button" onClick={() => setEtape(1)}>Retour</button>
    </>
  )
}
