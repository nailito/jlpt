import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { enHiragana, lisible, pendantLaFrappe } from '../logique/production'
import './produire.css'

interface Proprietes {
  corrige: boolean
  juste: boolean
  /** « Je ne sais pas » a été répondu. */
  inconnue: boolean
  /** Il reste un kanji à retracer avant de continuer. */
  bloque: boolean
  /** null : « Je ne sais pas ». */
  repondre: (saisie: string | null) => void
  continuer: () => void
}

/** Écrire la lecture d'un mot en hiragana. Rien n'est suggéré, et tout se passe sur l'appareil. */
export function SaisieLecture({ corrige, juste, inconnue, bloque, repondre, continuer }: Proprietes) {
  const [saisie, setSaisie] = useState('')
  const [illisible, setIllisible] = useState(false)
  const champ = useRef<HTMLInputElement>(null)
  const suivant = useRef<HTMLButtonElement>(null)
  const curseur = useRef<number | null>(null)
  const id = useId()
  const kana = enHiragana(saisie).trim()

  /** Un clavier japonais compose lui-même ses kana : y toucher pendant ce temps casserait sa saisie. */
  const changer = (cible: HTMLInputElement, compose: boolean) => {
    setIllisible(false)
    if (compose) { setSaisie(cible.value); return }
    const r = pendantLaFrappe(cible.value, cible.selectionStart ?? undefined)
    curseur.current = r.texte === cible.value ? null : r.curseur
    setSaisie(r.texte)
  }
  // Changer le texte envoie le curseur à la fin : on le remet après le kana écrit.
  useLayoutEffect(() => {
    if (curseur.current !== null) champ.current?.setSelectionRange(curseur.current, curseur.current)
    curseur.current = null
  }, [saisie])
  // Entrée continue tout de suite, et le lecteur d'écran arrive sur la suite.
  useEffect(() => { if (corrige && !bloque) suivant.current?.focus({ preventScroll: true }) }, [corrige, bloque])

  const verifier = (e: FormEvent) => {
    e.preventDefault()
    if (corrige || !saisie.trim()) return
    if (lisible(saisie)) repondre(saisie)
    else setIllisible(true)
  }

  return (
    <>
      <form className="produire" autoComplete="off" onSubmit={verifier}
        // Entrée qui valide la conversion du clavier japonais, ou restée enfoncée, n'est pas une réponse.
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat)) e.preventDefault() }}>
        <label htmlFor={id}>Sa lecture en hiragana</label>
        <input ref={champ} id={id} type="text" lang="ja" value={saisie} readOnly={corrige} autoFocus autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          aria-describedby={`${id}-aide ${id}-lu`} aria-invalid={illisible || undefined} data-etat={!corrige || inconnue ? undefined : juste ? 'juste' : 'faux'}
          onChange={(e) => changer(e.target, (e.nativeEvent as InputEvent).isComposing)} onCompositionEnd={(e) => changer(e.currentTarget, false)} />
        {/* Certains claviers de téléphone composent aussi les lettres latines : la conversion se voit alors ici. La ligne est réservée. */}
        <p id={`${id}-lu`} className="lu">{!corrige && kana && kana !== saisie.trim() ? <>Lu : <span lang="ja">{kana}</span></> : '\u00a0'}</p>
        <p id={`${id}-aide`} className="aide">Les lettres latines deviennent des hiragana : « kitte » donne <span lang="ja">きって</span>. Écris « di » pour <span lang="ja">ぢ</span>, « du » pour <span lang="ja">づ</span>.</p>
        {illisible && <p role="alert">Il reste des signes qui ne sont pas des kana. Corrige ta réponse avant de la vérifier.</p>}
        <div data-role="reponses">
          {corrige
            ? <button key="suite" ref={suivant} type="button" data-role="action-principale" disabled={bloque} onClick={continuer}>Continuer</button>
            : (
              <>
                <button key="verifier" type="submit" data-role="action-principale" disabled={!saisie.trim()}>Vérifier</button>
                <button key="passer" type="button" data-role="ne-sait-pas" onClick={() => repondre(null)}>Je ne sais pas</button>
              </>
            )}
        </div>
      </form>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : inconnue ? 'À apprendre' : 'Faux'}</strong></span>}
      </p>
    </>
  )
}
