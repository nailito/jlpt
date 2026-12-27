import { useEffect, useRef, useState } from 'react'
import { ajouterLivret, listerLivrets } from '../donnees/livrets'
import { client } from '../donnees/supabase'
import { titreLivret, type NomLivret } from '../logique/livrets'
import { useApplication } from './contexte'
import { Sortie } from './navigation'

export function useLivrets() {
  const { progression } = useApplication()
  const [livrets, setLivrets] = useState<{ nom: NomLivret; compte: boolean }[] | null>(null)
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    let actif = true
    listerLivrets(progression.base, client).then((l) => { if (actif) setLivrets(l) }, () => { if (actif) setLivrets([]) })
    return () => { actif = false }
  }, [progression, essai])
  return { livrets, relire: () => setEssai((n) => n + 1) }
}

/** #/examen/livrets : ranger dans son compte les livrets préparés sur le Mac. */
export function Livrets({ livrets, relire }: ReturnType<typeof useLivrets>) {
  const { progression } = useApplication()
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const choix = useRef<HTMLInputElement>(null)

  const ajouter = async (fichiers: File[]) => {
    setErreur('')
    setOccupe(true)
    try {
      for (const [i, f] of fichiers.entries()) {
        setMessage(`Envoi ${i + 1} / ${fichiers.length}…`)
        await ajouterLivret(progression.base, client, f)
        relire()
      }
      setMessage('C’est fait ✓')
    } catch (e) {
      setMessage('')
      setErreur((e as Error).message)
    }
    setOccupe(false)
  }
  return (
    <div className="examen">
      <h1>Livrets officiels</h1>
      <p>Ils restent dans ton compte. Personne d’autre ne les voit.</p>
      {livrets && livrets.length > 0 && (
        <ul className="passes">
          {livrets.map((l) => <li key={l.nom}><span>{titreLivret(l.nom)}</span><span>{l.compte ? 'Dans ton compte ✓' : 'Sur cet appareil'}</span></li>)}
        </ul>
      )}
      <button type="button" data-role="action-principale" disabled={occupe} onClick={() => choix.current?.click()}>Ajouter des livrets</button>
      <input ref={choix} type="file" hidden multiple accept=".livret" onChange={(e) => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void ajouter(l) }} />
      {message && <p role="status">{message}</p>}
      {erreur && <p role="alert">{erreur}</p>}
      <Sortie vers="#/examen">Retour</Sortie>
    </div>
  )
}
