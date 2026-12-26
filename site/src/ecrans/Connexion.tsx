import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { client, connecter, creerCompte } from '../donnees/supabase'
import { refusCreation } from '../logique/compte'
import { useApplication } from './contexte'

const saisieLibre = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } as const

/** Porte d'entrée : se connecter, ou créer son compte avec le code du groupe. */
export function Connexion() {
  const { synchroniserMaintenant } = useApplication()
  const [creation, setCreation] = useState(false)
  const [visible, setVisible] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const titre = useRef<HTMLHeadingElement>(null)
  const premier = useRef(true)
  const id = useId()

  useEffect(() => {
    if (premier.current) premier.current = false
    else titre.current?.focus()
  }, [creation])

  const changer = () => { setCreation(!creation); setErreur(''); setVisible(false) }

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
    <>
      <h1 ref={titre} tabIndex={-1}>{creation ? 'Créer mon compte' : 'S’entraîner au JLPT'}</h1>
      <form onSubmit={envoyer} data-role={creation ? 'creation' : 'connexion'}>
        <div className="champ">
          <label htmlFor={`${id}-pseudo`}>Pseudo</label>
          <input id={`${id}-pseudo`} name="identifiant" type="text" autoComplete="username" {...saisieLibre} required />
        </div>
        <div className="champ">
          <label htmlFor={`${id}-mdp`}>Mot de passe</label>
          <button type="button" aria-pressed={visible} aria-controls={`${id}-mdp`} onClick={() => setVisible(!visible)}>
            {visible ? 'Masquer' : 'Afficher'}<span className="masque"> le mot de passe</span>
          </button>
          <input key={String(creation)} id={`${id}-mdp`} name="mot-de-passe" type={visible ? 'text' : 'password'} {...saisieLibre}
            autoComplete={creation ? 'new-password' : 'current-password'} aria-describedby={creation ? `${id}-aide` : undefined} required />
          {creation && <p id={`${id}-aide`}>8 caractères au moins. Retiens-le bien : il ne peut pas être récupéré par e-mail. En cas d’oubli, demande à la personne qui gère le site.</p>}
        </div>
        {creation && (
          <div className="champ">
            <label htmlFor={`${id}-code`}>Code du groupe</label>
            <input id={`${id}-code`} name="code" type="text" autoComplete="off" {...saisieLibre} required />
          </div>
        )}
        {erreur && <p role="alert">{erreur}</p>}
        <button type="submit" data-role="action-principale" disabled={envoi}>{envoi ? 'Un instant…' : creation ? 'Créer mon compte' : 'Se connecter'}</button>
        {creation && <p>La personne qui gère le site peut voir les réponses enregistrées.</p>}
      </form>
      <button type="button" disabled={envoi} onClick={changer}>{creation ? 'J’ai déjà un compte' : 'Créer mon compte'}</button>
    </>
  )
}
