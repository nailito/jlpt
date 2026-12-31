import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { entreeValide } from '../logique/clavier'
import { enHiragana, pendantLaFrappe } from '../logique/production'
import './champ-japonais.css'

interface Proprietes {
  /** Relie le champ à son nom et à son aide, voir AideSaisie. */
  id: string
  valeur: string
  changer: (valeur: string) => void
  /** Entrée, hors conversion du clavier japonais. */
  valider: () => void
  /** La réponse est donnée : elle reste lisible à sa place. */
  etat?: 'juste' | 'faux'
  fini?: boolean
  illisible?: boolean
  autoFocus?: boolean
  /** Le signe qui suit le trou, à garder sur la même ligne. */
  children?: ReactNode
}

/** Le trou de la phrase, où l'on écrit directement en kana, en kanji ou en lettres latines. */
export function ChampJaponais({ id, valeur, changer, valider, etat, fini, illisible, autoFocus, children }: Proprietes) {
  const champ = useRef<HTMLInputElement>(null)
  const curseur = useRef<number | null>(null)
  const composition = useRef(false)

  /** Un clavier japonais compose lui-même ses kana : y toucher pendant ce temps casserait sa saisie. */
  const ecrire = (cible: HTMLInputElement, compose: boolean) => {
    if (compose) { changer(cible.value); return }
    const r = pendantLaFrappe(cible.value, cible.selectionStart ?? undefined)
    curseur.current = r.texte === cible.value ? null : r.curseur
    changer(r.texte)
  }
  // Changer le texte envoie le curseur à la fin : on le remet après le kana écrit.
  useLayoutEffect(() => {
    if (curseur.current !== null) champ.current?.setSelectionRange(curseur.current, curseur.current)
    curseur.current = null
  }, [valeur])

  return (
    <span className="champ-japonais">
      <input ref={champ} id={id} type="text" lang="ja" value={valeur} readOnly={fini} autoFocus={autoFocus} maxLength={60}
        style={{ width: `${Math.max(6.75, Array.from(valeur).length + .75)}em` }}
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done"
        aria-labelledby={`${id}-nom`} aria-describedby={`${id}-aide ${id}-lu`} aria-invalid={illisible || undefined} data-etat={etat}
        onCompositionStart={() => { composition.current = true }}
        onChange={(e) => ecrire(e.target, composition.current || (e.nativeEvent as InputEvent).isComposing)}
        onCompositionEnd={(e) => { composition.current = false; ecrire(e.currentTarget, false) }}
        onKeyDown={(e) => {
          if (fini || composition.current || !entreeValide(e.nativeEvent)) return
          e.preventDefault()
          valider()
        }} />
      {children}
    </span>
  )
}

/** Le nom du champ, ce que donneront les lettres latines, et ce qui empêche de juger la réponse. */
export function AideSaisie({ id, valeur, fini, illisible }: Pick<Proprietes, 'id' | 'valeur' | 'fini' | 'illisible'>) {
  const kana = enHiragana(valeur).trim()
  const latin = /[a-zａ-ｚ]/i.test(valeur)
  return (
    <div className="aide-saisie">
      <span id={`${id}-nom`} className="masque">Ta réponse, dans le trou de la phrase</span>
      {/* Certains claviers de téléphone composent aussi les lettres latines : la conversion se voit alors ici. La ligne est réservée. */}
      <p id={`${id}-lu`} className="lu">{!fini && latin && kana !== valeur.trim() ? <>Lu : <span lang="ja">{kana}</span></> : '\u00a0'}</p>
      <p id={`${id}-aide`} className="aide">Écris dans la phrase, en kana ou en kanji. Sans clavier japonais, utilise les lettres latines : « sakura » donne <span lang="ja">さくら</span>. Les particules <span lang="ja">は、を、へ</span> s’écrivent « ha », « wo », « he ».</p>
      {illisible && <p role="alert">Il reste des signes qui ne sont ni des kana ni des kanji. Corrige ta réponse avant de la vérifier.</p>}
    </div>
  )
}
