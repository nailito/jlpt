import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { parcoursPour } from '../../logique/parcours/moteur'
import { dialogueFr, sansLectures } from '../../logique/journee'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { Texte } from '../Texte'
import { useSonsParcours } from '../useLecons'

interface Lecteur {
  parcours: ReturnType<typeof parcoursPour>
  page: number
  ouvrir: (mot: string, bouton: HTMLElement) => void
  ecouter: (jp: string, bouton: HTMLElement) => void
  arreter: () => void
  dialogue: { current: HTMLAudioElement | null }
  pret: boolean
}
const Contexte = createContext<Lecteur | null>(null)

export const useParcours = () => useContext(Contexte)!.parcours

export function Ecoute({ page, lecon, children }: { page: number; lecon: LeconGrammaire; children: ReactNode }) {
  const parcours = parcoursPour(lecon.id)
  const { lexique, sensDe } = parcours
  const { contenu, erreur, reessayer } = useSonsParcours(lecon.id)
  const extrait = useRef<HTMLAudioElement | null>(null)
  const joue = useRef<HTMLElement | null>(null)
  const dialogue = useRef<HTMLAudioElement | null>(null)
  const [bulle, montrer] = useState<{ mot: string; bouton: HTMLElement }>()
  const [echec, signaler] = useState(false)
  const boite = useRef<HTMLDivElement>(null)
  const cadre = useRef<HTMLDivElement>(null)
  const arreter = () => { extrait.current?.pause(); joue.current?.removeAttribute('data-joue') }
  useEffect(() => arreter, [])

  // La bulle se place au-dessus du mot, sans jamais sortir de la leçon.
  useLayoutEffect(() => {
    if (!bulle) return
    const b = boite.current!, zone = cadre.current!.getBoundingClientRect(), r = bulle.bouton.getBoundingClientRect()
    b.style.left = Math.max(0, Math.min(zone.width - b.offsetWidth, r.x + r.width / 2 - b.offsetWidth / 2 - zone.x)) + 'px'
    b.style.top = (r.top > b.offsetHeight + 12 ? r.top - b.offsetHeight - 8 : r.bottom + 5) - zone.y + 'px'
    b.querySelector('button')!.focus({ preventScroll: true })
    bulle.bouton.setAttribute('aria-expanded', 'true')
    const dehors = (e: Event) => {
      const cible = e.target as Element
      if (!b.contains(cible) && !cible.closest('.mj-mot')) montrer(undefined)
    }
    const clavier = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer() }
    document.addEventListener('pointerdown', dehors)
    document.addEventListener('keydown', clavier)
    return () => { bulle.bouton.removeAttribute('aria-expanded'); document.removeEventListener('pointerdown', dehors); document.removeEventListener('keydown', clavier) }
  }, [bulle])
  function fermer() {
    bulle?.bouton.focus({ preventScroll: true })
    montrer(undefined)
  }
  function ecouter(jp: string, bouton: HTMLElement) {
    arreter()
    dialogue.current?.pause()
    if (!contenu?.[jp]) return signaler(true)
    signaler(false)
    joue.current = bouton
    bouton.setAttribute('data-joue', '')
    const son = extrait.current = new Audio('data:audio/mpeg;base64,' + contenu[jp])
    son.onended = () => bouton.removeAttribute('data-joue')
    son.play().catch(e => { if (e.name !== 'AbortError') { arreter(); signaler(true) } })
  }
  return (
    <Contexte.Provider value={{
      parcours, page, ecouter, arreter, dialogue, pret: !!contenu,
      ouvrir: (mot, bouton) => montrer(bulle?.bouton === bouton ? undefined : { mot, bouton }),
    }}>
      <div className="mj-cadre" ref={cadre}>
        {children}
        {bulle && <div className="mj-bulle" ref={boite} role="dialog" aria-label="Traduction">
          <div><span lang="ja">{lexique[bulle.mot][0]}</span><br />{sensDe(page, bulle.mot)}</div>
          <Son jp={bulle.mot} />
          <button aria-label="Fermer" onClick={fermer}>×</button>
        </div>}
        {erreur ? <p role="alert">Les sons n’ont pas chargé. <button className="mj-lien" onClick={reessayer}>Réessayer</button></p>
          : echec && <p role="alert">Lecture impossible. Relance l’écoute.</p>}
      </div>
    </Contexte.Provider>
  )
}

export function Son({ jp }: { jp: string }) {
  const { ecouter, pret } = useContext(Contexte)!
  return <button className="mj-son" lang="fr" disabled={!pret} aria-label={'Écouter ' + jp} onClick={e => ecouter(jp, e.currentTarget)}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9h4l5-4v14l-5-4H3zM16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </svg>
  </button>
}

export function Lecture({ mot }: { mot: string }) {
  const { lexique, motsDe } = useParcours()
  const lecture = lexique[mot]?.[0]
  // Une tuile peut assembler plusieurs mots. Garder les lectures de chaque kanji.
  if (!lecture && /\p{Script=Han}/u.test(mot)) {
    return <>{motsDe(mot).map((partie, i) => lexique[partie] ? <Lecture key={i} mot={partie} /> : partie)}</>
  }
  if (!lecture || !/\p{Script=Han}/u.test(mot)) return mot
  if (mot === '昼ご飯') return <><ruby>昼<rt>ひる</rt></ruby>ご<ruby>飯<rt>はん</rt></ruby></>
  if (mot === 'ご飯') return <>ご<ruby>飯<rt>はん</rt></ruby></>
  if (mot === 'この道') return <>この<ruby>道<rt>みち</rt></ruby></>
  const suffixe = mot.match(/[ぁ-ん]+$/)?.[0] ?? ''
  // Les lectures audio notent la prononciation des particules finales (夜は → よるわ).
  const finalLu = suffixe.replace(/は$/, 'わ').replace(/を$/, 'お').replace(/へ$/, 'え')
  const fin = lecture.endsWith(suffixe) || lecture.endsWith(finalLu) ? suffixe : ''
  return <><ruby>{mot.slice(0, mot.length - fin.length)}<rt>{lecture.slice(0, lecture.length - fin.length)}</rt></ruby>{fin}</>
}

/** Après la réponse : vert pour ce qui est juste, rouge pour ce qui est faux, et rien d'autre. */
export type Etat = 'juste' | 'faux'

/** Une phrase dont chaque mot se touche. Un signe de ponctuation reste collé au mot qui précède. */
export function Mots({ jp, couleur = true, etat }: { jp: string; couleur?: boolean; etat?: Etat }) {
  const { page, ouvrir, parcours: { lexique, motsDe, couleurDe } } = useContext(Contexte)!
  return <>{jp.split(/(?<=[。、])/).map((partie, n) => {
    const mots = motsDe(partie).map((mot, i) => lexique[mot]
      ? <button key={i} className="mj-mot" lang="ja" data-couleur={couleur && !etat ? couleurDe(page, mot) : undefined} data-etat={etat}
          onClick={e => ouvrir(mot, e.currentTarget)}><Lecture mot={mot} /></button>
      : mot)
    return <Fragment key={n}>{mots.slice(0, -2)}<span className="mj-uni">{mots.slice(-2)}</span></Fragment>
  })}</>
}

/** Une phrase et son bouton d'écoute, ou plusieurs l'une sous l'autre. */
export function Phrase({ jp, grande, couleur }: { jp: string; grande?: boolean; couleur?: boolean }) {
  return <>{jp.split(/(?<=。)/).map(phrase =>
    <div key={phrase} lang="ja" className={grande ? 'mj-jp mj-grande' : 'mj-jp'}><Mots jp={phrase} couleur={couleur} /><Son jp={phrase} /></div>)}</>
}

/** Texte français : *mot* en avant, ~mot~ dans la seconde couleur, ｛行|い｝きます avec sa lecture. */
export function Riche({ children }: { children: string }) {
  return <>{children.split(/(\*[^*]+\*|~[^~]+~|｛[^｝]+｝[ぁ-ん]*)/).map((t, i) => {
    if (t.startsWith('*')) return <strong key={i}><Texte>{t.slice(1, -1)}</Texte></strong>
    if (t.startsWith('~')) return <span key={i} className="mj-vert"><Texte>{t.slice(1, -1)}</Texte></span>
    if (!t.startsWith('｛')) return <Texte key={i}>{t}</Texte>
    const [, mot, lu, fin] = t.match(/｛(.+)\|(.+)｝(.*)/)!
    return <span key={i} lang="ja"><ruby>{mot}<rt>{lu}</rt></ruby>{fin}</span>
  })}</>
}

export const Aide = () => <div className="mj-aide">Touche un mot souligné pour le traduire et l’écouter.</div>

export function Conversation({ lecon, texte, partie, choisir, children }: {
  lecon: LeconGrammaire; texte: boolean; partie: number; choisir: (i: number) => void; children?: (lire: (i: number) => void) => ReactNode
}) {
  const { dialogue, arreter, parcours: { pilote, temps } } = useContext(Contexte)!
  const onglets = pilote?.dialogue.onglets ?? ['Le réveil', 'Le trajet', 'Le déjeuner']
  const [active, marquer] = useState(-1)
  const [japonais, voirJp] = useState(true)
  const [francais, voirFr] = useState(false)
  const [particules, accentuer] = useState(false)
  const [lent, ralentir] = useState(false)
  const [erreur, echec] = useState(false)
  const [essai, reessayer] = useState(0)
  const fin = useRef(0)
  const [url, source] = useState('')
  useEffect(() => {
    let fichier = '', actif = true
    const lecteur = dialogue.current!
    fetch(import.meta.env.BASE_URL + 'contenu/audio/' + lecon.audio + '.mp3')
      .then(r => { if (!r.ok) throw Error(); return r.blob() })
      .then(b => { if (actif) source(fichier = URL.createObjectURL(b)) })
      .catch(() => { if (actif) echec(true) })
    return () => { actif = false; lecteur.pause(); if (fichier) URL.revokeObjectURL(fichier) }
  }, [lecon.audio, dialogue, essai])

  function lire(i: number) {
    const a = dialogue.current!
    a.currentTime = i < 0 ? 0 : temps[i]
    fin.current = i < 0 ? 0 : temps[i + 1]
    a.play().catch(e => { if (e.name !== 'AbortError') echec(true) })
  }
  function suivre() {
    const a = dialogue.current!
    if (a.paused) return
    if (fin.current && a.currentTime >= fin.current) { a.pause(); return }
    const i = Math.min(lecon.dialogue.length - 1, temps.findLastIndex(t => a.currentTime >= t))
    choisir(Math.floor(i / 2))
    marquer(i)
  }
  // Vérifier plus souvent que timeupdate pour éviter le début de la réplique suivante.
  useEffect(() => {
    if (active < 0) return
    const id = window.setInterval(suivre, 40)
    return () => window.clearInterval(id)
  }, [active])
  const coche = (nom: string, oui: boolean, changer: (v: boolean) => void) =>
    <label><input type="checkbox" checked={oui} onChange={() => changer(!oui)} />{nom}</label>
  return <>
    <audio ref={dialogue} src={url || undefined} controls aria-label={'Dialogue · ' + lecon.titre}
      onPlay={() => { arreter(); echec(false); suivre() }} onTimeUpdate={suivre}
      onPause={() => { fin.current = 0; marquer(-1) }} onError={() => echec(true)} />
    {erreur && <p role="alert">Audio indisponible. <button className="mj-lien" onClick={() => { source(''); echec(false); reessayer(essai + 1) }}>Réessayer</button></p>}
    <div className="mj-rang">
      <button className="mj-lien" disabled={!url} onClick={() => lire(-1)}>Réécouter en entier</button>
      <button className="mj-lien" onClick={() => { dialogue.current!.playbackRate = lent ? 1 : .8; ralentir(!lent) }}>{lent ? 'Vitesse normale' : 'Ralentir à 0,8×'}</button>
    </div>
    {texte ? <>
      <div className="mj-rang">{coche('Japonais', japonais, voirJp)}{coche('Français', francais, voirFr)}{coche(pilote ? 'Formes' : 'Particules', particules, accentuer)}</div>
      <Onglets noms={onglets} actif={partie} choisir={i => { dialogue.current?.pause(); choisir(i) }} />
      {[2 * partie, 2 * partie + 1].filter(i => i < lecon.dialogue.length).map(i => <article key={i} className="mj-replique" data-active={active === i}>
        <div className="mj-rang"><b>{pilote ? 'Réplique ' + (i + 1) : i % 2 ? 'Réponse' : 'Question'}</b><button className="mj-lien" disabled={!url} onClick={() => lire(i)}>Écouter</button></div>
        {japonais && <div lang="ja" className="mj-jp"><Mots jp={sansLectures(lecon.dialogue[i].jp)} couleur={particules} /></div>}
        {francais && <p><Texte>{pilote ? lecon.dialogue[i].fr : dialogueFr[i]}</Texte></p>}
      </article>)}
      {japonais ? <Aide /> : <p className="mj-note">Tu peux afficher le japonais ou le français à tout moment.</p>}
      {!pilote && partie === 1 && particules && <p className="mj-note"><Texte>Dans 電車で, le train est le moyen de transport. Dans 電車の中で, l’intérieur du train est le lieu où il lit.</Texte></p>}
    </> : <div className="mj-credit">Voix du dialogue · VOICEVOX Nemo</div>}
    {children?.(lire)}
  </>
}

export function Onglets({ noms, actif, choisir, dessins }: { noms: string[]; actif: number; choisir: (i: number) => void; dessins?: ReactNode[] }) {
  return <div className="mj-onglets" role="group">{noms.map((nom, i) =>
    <button key={nom} aria-pressed={i === actif} onClick={() => choisir(i)}>{dessins?.[i]}<span><Texte>{nom}</Texte></span></button>)}</div>
}
