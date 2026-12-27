import { useEffect, useRef, useState } from 'react'

/** Lecteur d'un dialogue. Le fichier est lu en entier d'abord : il marche ainsi hors ligne, iPhone compris. */
export function Dialogue({ nom, test, corrige, lancer, passer }: { nom: string; test: boolean; corrige: boolean; lancer?: () => void; passer: () => void }) {
  const uneFois = test && !corrige
  const [etat, setEtat] = useState<'charge' | 'pret' | 'joue' | 'fini' | 'erreur'>('charge')
  const [essai, setEssai] = useState(0)
  const son = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let url = ''
    let actif = true
    setEtat('charge')
    fetch(`${import.meta.env.BASE_URL}contenu/audio/${nom}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob() })
      .then((b) => {
        if (!actif) return
        url = URL.createObjectURL(b)
        const a = new Audio(url)
        a.onended = () => setEtat('fini')
        a.onerror = () => setEtat('erreur')
        son.current = a
        setEtat('pret')
      })
      .catch(() => { if (actif) setEtat('erreur') })
    return () => {
      actif = false
      if (son.current) { son.current.onerror = null; son.current.pause() }
      son.current = null
      if (url) URL.revokeObjectURL(url)
    }
  }, [nom, essai])

  const jouer = () => {
    if (!son.current) return
    son.current.currentTime = 0
    setEtat('joue')
    son.current.play().then(lancer, () => setEtat('erreur'))
  }

  if (etat === 'erreur') {
    return (
      <div data-role="dialogue" data-etat="erreur">
        <p role="alert">Le dialogue ne se lance pas.</p>
        <button type="button" onClick={() => setEssai((n) => n + 1)}>Réessayer</button>{' '}
        <button type="button" onClick={passer}>Passer, à faire plus tard</button>
      </div>
    )
  }
  const libelle = { charge: 'Chargement…', pret: 'Écouter', joue: 'Écoute en cours', fini: uneFois ? 'Écouté' : 'Réécouter' }[etat]
  const bloque = etat === 'charge' || etat === 'joue' || (etat === 'fini' && uneFois)
  return (
    <div data-role="dialogue" data-etat={etat}>
      <button type="button" data-role="ecouter" aria-label={libelle} disabled={bloque} onClick={jouer}>
        <span key={etat} className="libelle-audio">
          <span>{libelle.slice(0, 2)}</span>{libelle.slice(2, -2)}<span>{libelle.slice(-2)}</span>
        </span>
      </button>
      {test && <p aria-hidden={corrige || etat !== 'pret'}>1 écoute</p>}
    </div>
  )
}
