import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { prochainesSessions } from '../logique/jours'
import { questionsTest } from '../logique/questions'
import type { Reglages } from '../logique/types'
import { useApplication, useContexteBloc } from './contexte'

type Vise = Reglages['niveauVise']
type Depart = 'fragile' | 'N5' | 'N4'
const DEPARTS: Record<Depart, string> = { fragile: 'Mes bases N5 sont encore fragiles', N5: 'J’ai le niveau N5', N4: 'J’ai le niveau N4' }
const nomSession = (jour: string) => {
  const t = new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return t[0].toUpperCase() + t.slice(1)
}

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

/** Trois écrans après la création du compte : l'examen, le point de départ, puis le test qui le vérifie. */
export function Onboarding({ terminer }: { terminer: (adresse: string) => void }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const contexte = useContexteBloc()
  const [etape, setEtape] = useState<1 | 2 | 3>(1)
  const [vise, setVise] = useState<Vise | null>(null)
  const [session, setSession] = useState<string | null>(null)
  const [depart, setDepart] = useState<Depart | null>(null)
  const [erreur, setErreur] = useState('')
  const [sessions] = useState(() => prochainesSessions(new Date()))
  const titre = useRef<HTMLHeadingElement>(null)
  const premier = useRef(true)

  useEffect(() => {
    if (premier.current) premier.current = false
    else { titre.current?.focus(); window.scrollTo(0, 0) }
  }, [etape])

  const viser = (v: Vise) => {
    setVise(v)
    if (v === 'N4' && depart === 'N4') setDepart(null)
  }
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    if (!vise || !session || !depart) return
    try {
      await progression.changerReglages({ niveauVise: vise, dateExamen: session, acquis: depart === 'fragile' ? undefined : depart })
      setErreur('')
      setEtape(3)
      void synchroniserMaintenant()
    } catch { setErreur('Tes choix n’ont pas été enregistrés. Réessaie.') }
  }

  const entete = (texte: string): ReactNode => (
    <>
      <p className="etape"><span className="masque">Étape </span>{etape}<span aria-hidden="true">/</span><span className="masque"> sur </span>3</p>
      <h1 ref={titre} tabIndex={-1}>{texte}</h1>
    </>
  )

  if (etape === 1) {
    return (
      <>
        {entete('Quel examen ?')}
        <form onSubmit={(e) => { e.preventDefault(); if (vise && session) setEtape(2) }}>
          <Options titre="Niveau visé" nom="vise" options={[['N4', 'N4'], ['N3', 'N3']]} choix={vise} choisir={viser} />
          <Options titre="Session" nom="session" options={sessions.map((s): [string, string] => [s, nomSession(s)])} choix={session} choisir={setSession} />
          <button type="submit" data-role="action-principale" disabled={!vise || !session}>Continuer</button>
        </form>
      </>
    )
  }
  if (etape === 2) {
    const possibles = (vise === 'N3' ? ['fragile', 'N5', 'N4'] : ['fragile', 'N5']) as Depart[]
    return (
      <>
        {entete('Où en es-tu ?')}
        <p>Le site ne t’interrogera pas mot par mot sur un niveau que tu as déjà.</p>
        <form onSubmit={(e) => void enregistrer(e)}>
          <Options titre="Mon point de départ" nom="depart" options={possibles.map((d): [Depart, string] => [d, DEPARTS[d]])} choix={depart} choisir={setDepart} />
          {erreur && <p role="alert">{erreur}</p>}
          <button type="submit" data-role="action-principale" disabled={!depart}>Continuer</button>
        </form>
        <button type="button" onClick={() => setEtape(1)}>Retour</button>
      </>
    )
  }
  return (
    <>
      {entete('Situer ton niveau')}
      <p>{questionsTest(contexte).length} questions, en trois petits blocs. Elles servent à vérifier ton point de départ. Tu peux t’arrêter quand tu veux.</p>
      <button type="button" data-role="action-principale" onClick={() => terminer('#/bloc/partie/vocabulaire')}>Commencer</button>
      <button type="button" onClick={() => terminer('#/aujourdhui')}>Plus tard</button>
      <button type="button" onClick={() => setEtape(2)}>Retour</button>
    </>
  )
}
