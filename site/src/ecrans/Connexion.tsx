import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { client, connecter, creerCompte } from '../donnees/supabase'
import { LONGUEUR_MOT_DE_PASSE, refusCreation } from '../logique/compte'
import { PremiersPas } from './PremiersPas'
import { useApplication } from './contexte'

const saisieLibre = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } as const

/** Un nouveau mot de passe dit sa longueur pendant la saisie. */
export function ChampMotDePasse({ nouveau, curseur, libelle = 'Mot de passe' }: { nouveau: boolean; curseur?: boolean; libelle?: string }) {
  const [visible, setVisible] = useState(false)
  const [longueur, setLongueur] = useState(0)
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <button type="button" aria-pressed={visible} aria-controls={id} onClick={() => setVisible(!visible)}>
        <span className="libelle-oeil">{visible ? 'Masquer' : 'Afficher'}<span className="masque"> le mot de passe</span></span>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" /><circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </button>
      <input id={id} name="mot-de-passe" type={visible ? 'text' : 'password'} {...saisieLibre}
        autoComplete={nouveau ? 'new-password' : 'current-password'} onChange={(e) => setLongueur(e.target.value.length)} autoFocus={curseur} required />
      {nouveau && longueur > 0 && longueur < LONGUEUR_MOT_DE_PASSE && <p role="status">{LONGUEUR_MOT_DE_PASSE} caractères au moins</p>}
    </div>
  )
}

/** Porte d'entrée : se connecter, ou créer son compte avec le code d’invitation. */
export function Connexion() {
  const { synchroniserMaintenant } = useApplication()
  const [creation, setCreation] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const titre = useRef<HTMLHeadingElement>(null)
  const premier = useRef(true)
  const id = useId()

  useEffect(() => {
    if (premier.current) premier.current = false
    else titre.current?.focus()
  }, [creation])

  const changer = () => { setCreation(!creation); setErreur('') }

  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (envoi) return
    const f = new FormData(e.currentTarget)
    const pseudo = String(f.get('identifiant')), motDePasse = String(f.get('mot-de-passe'))
    const refus = creation ? refusCreation(pseudo, motDePasse) : null
    setErreur(refus ?? '')
    if (refus) return
    setEnvoi(true)
    try {
      const probleme = creation ? await creerCompte(client!, pseudo, motDePasse, String(f.get('code'))) : await connecter(client!, pseudo, motDePasse)
      if (probleme) setErreur(probleme)
      else await synchroniserMaintenant()
    } catch {
      setErreur('Ça n’a pas marché. Réessaie.')
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <PremiersPas pose="bienvenue">
      <h1 ref={titre} tabIndex={-1}>{creation ? 'Créer mon compte' : 'S’entraîner au JLPT'}</h1>
      <form onSubmit={envoyer} data-role={creation ? 'creation' : 'connexion'}>
        <div className="champ">
          <label htmlFor={`${id}-pseudo`}>Pseudo</label>
          <input id={`${id}-pseudo`} name="identifiant" type="text" autoComplete="username" {...saisieLibre} required />
        </div>
        <ChampMotDePasse key={String(creation)} nouveau={creation} />
        {creation && (
          <div className="champ">
            <label htmlFor={`${id}-code`}>Code d’invitation</label>
            <input id={`${id}-code`} name="code" type="text" autoComplete="off" {...saisieLibre} required />
          </div>
        )}
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" data-role="action-principale" disabled={envoi}>{envoi ? 'Un instant…' : creation ? 'Créer mon compte' : 'Se connecter'}</button>
      </form>
      {!creation && (
        <details className="oubli">
          <summary>Mot de passe oublié ?</summary>
          <p>Demande un nouveau mot de passe à la personne qui t’a donné le code d’invitation. Ta progression est gardée.</p>
          <p>Si tu es encore connecté sur un autre appareil, change-le là-bas, dans Réglages.</p>
        </details>
      )}
      <button type="button" disabled={envoi} onClick={changer}>{creation ? 'J’ai déjà un compte' : 'Créer mon compte'}</button>
    </PremiersPas>
  )
}
