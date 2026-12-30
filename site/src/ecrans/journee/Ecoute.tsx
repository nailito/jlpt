import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { lexique, motsDe, sansLectures } from '../../logique/journee'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { useRetour } from '../navigation'
import { Texte } from '../Texte'
import { useSonsJournee } from '../useLecons'

interface Lecteur {
  ouvrir: (mot: string) => void
  ecouter: (jp: string) => void
  arreter: () => void
  dialogue: { current: HTMLAudioElement | null }
  pret: boolean
}
const Contexte = createContext<Lecteur | null>(null)

export function Ecoute({ children }: { children: ReactNode }) {
  const { contenu, erreur, reessayer } = useSonsJournee()
  const extrait = useRef<HTMLAudioElement | null>(null)
  const dialogue = useRef<HTMLAudioElement | null>(null)
  const [mot, ouvrir] = useState('')
  const [echec, signaler] = useState(false)
  const fenetre = useRef<HTMLDialogElement>(null)
  useRetour(!!mot, () => fenetre.current?.close())
  useEffect(() => { if (mot) fenetre.current?.showModal() }, [mot])
  const arreter = () => extrait.current?.pause()
  useEffect(() => arreter, [])
  function ecouter(jp: string) {
    arreter()
    dialogue.current?.pause()
    if (!contenu?.[jp]) return signaler(true)
    signaler(false)
    const son = extrait.current = new Audio('data:audio/mpeg;base64,' + contenu[jp])
    son.play().catch(e => { if (e.name !== 'AbortError') signaler(true) })
  }
  const alerte = erreur ? <p role="alert">Les sons n’ont pas chargé. <button onClick={reessayer}>Réessayer</button></p>
    : echec && <p role="alert">Lecture impossible. Relance l’écoute.</p>
  return (
    <Contexte.Provider value={{ ouvrir, ecouter, arreter, dialogue, pret: !!contenu }}>
      {children}
      {!mot && alerte}
      <dialog className="mj-mot" ref={fenetre} aria-label="Sens du mot" onClose={() => ouvrir('')} onClick={e => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}>
        {mot && <section>
          <div className="ligne"><h2 lang="ja">{mot}</h2><button onClick={() => fenetre.current?.close()}>Fermer</button></div>
          <div className="mj-ligne"><span lang="ja">{lexique[mot][0]}</span><Son jp={mot} /></div>
          <p>{lexique[mot][1]}</p>{alerte}
        </section>}
      </dialog>
    </Contexte.Provider>
  )
}

export function Son({ jp }: { jp: string }) {
  const { ecouter, pret } = useContext(Contexte)!
  return <button className="mj-son" disabled={!pret} aria-label={'Écouter ' + jp} onClick={() => ecouter(jp)}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9h4l5-4v14l-5-4H3zM16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </svg>
  </button>
}

export function Lecture({ mot }: { mot: string }) {
  const lecture = lexique[mot]?.[0]
  if (!lecture || !/\p{Script=Han}/u.test(mot)) return mot
  if (mot === '昼ご飯') return <><ruby>昼<rt>ひる</rt></ruby>ご<ruby>飯<rt>はん</rt></ruby></>
  if (mot === 'ご飯') return <>ご<ruby>飯<rt>はん</rt></ruby></>
  const fin = mot.match(/[ぁ-ん]+$/)?.[0] ?? ''
  return <><ruby>{mot.slice(0, mot.length - fin.length)}<rt>{lecture.slice(0, lecture.length - fin.length)}</rt></ruby>{fin}</>
}

export function Mots({ jp, accent = true }: { jp: string; accent?: boolean }) {
  const { ouvrir } = useContext(Contexte)!
  // Un signe de ponctuation reste collé au mot qui précède : jamais seul à la ligne.
  return <>{jp.split(/(?<=[。、])/).map((bout, n) => {
    const mots = motsDe(bout).map((mot, i) => lexique[mot]
      ? <button key={i} className="mj-terme" data-accent={accent && ['に', 'へ', 'で', 'を'].includes(mot)}
          onClick={() => ouvrir(mot)}><Lecture mot={mot} /></button>
      : mot)
    return <Fragment key={n}>{mots.slice(0, -2)}<span className="mj-uni">{mots.slice(-2)}</span></Fragment>
  })}</>
}

export function Phrase({ jp }: { jp: string }) {
  return <>{jp.split('。').filter(Boolean).map((texte, i) => (
    <div key={i} className="mj-ligne"><span lang="ja" className="mj-jp"><Mots jp={texte + '。'} /></span><Son jp={texte + '。'} /></div>
  ))}</>
}

export function Onglets({ noms, actif, choisir }: { noms: string[]; actif: number; choisir: (i: number) => void }) {
  return <div className="mj-onglets">{noms.map((nom, i) =>
    <button key={nom} aria-pressed={i === actif} onClick={() => choisir(i)}>{nom}</button>)}</div>
}

// Bornes dans les silences du fichier lecon-g5-1.mp3, en secondes.
const temps = [0, 2.77, 6.31, 8.85, 13.09, 15.83, 18.76]
export function Conversation({ lecon, questions = false, preuve }: { lecon: LeconGrammaire; questions?: boolean; preuve?: number }) {
  const { dialogue, arreter } = useContext(Contexte)!
  const [partie, choisir] = useState(0)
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

  function lecture(i = -1) {
    const a = dialogue.current!
    a.currentTime = i < 0 ? 0 : temps[i]
    fin.current = i < 0 ? 0 : temps[i + 1]
    a.play().catch(e => { if (e.name !== 'AbortError') echec(true) })
  }
  function suivre() {
    const a = dialogue.current!
    if (a.paused) return
    if (fin.current && a.currentTime >= fin.current) { a.pause(); return }
    const i = Math.min(5, temps.findLastIndex(t => a.currentTime >= t))
    choisir(Math.floor(i / 2))
    marquer(i)
  }
  // Vérifier plus souvent que timeupdate pour éviter le début de la réplique suivante.
  useEffect(() => {
    if (active < 0) return
    const id = window.setInterval(suivre, 40)
    return () => window.clearInterval(id)
  }, [active])
  const lignes = questions ? (preuve === undefined ? [] : [preuve]) : [2 * partie, 2 * partie + 1]
  return <section className="mj-dialogue">
    {!questions && <p>Deux collègues discutent. Repère l’heure du réveil, le trajet et le déjeuner.</p>}
    <audio ref={dialogue} src={url || undefined} controls aria-label="Dialogue entre collègues"
      onPlay={() => { arreter(); echec(false); suivre() }} onTimeUpdate={suivre}
      onPause={() => { fin.current = 0; marquer(-1) }} onError={() => echec(true)} />
    {erreur && <p role="alert">Audio indisponible. <button onClick={() => { source(''); echec(false); reessayer(essai + 1) }}>Réessayer</button></p>}
    <div className="mj-ligne">
      <button disabled={!url} onClick={() => lecture()}>Réécouter en entier</button>
      <button aria-pressed={lent} onClick={() => { dialogue.current!.playbackRate = lent ? 1 : .8; ralentir(!lent) }}>{lent ? 'Vitesse normale' : 'Ralentir à 0,8×'}</button>
    </div>
    {!questions && <>
      <div className="mj-ligne">
        <label><input type="checkbox" checked={japonais} onChange={() => voirJp(!japonais)} /> Japonais</label>
        <label><input type="checkbox" checked={francais} onChange={() => voirFr(!francais)} /> Français</label>
        <label><input type="checkbox" checked={particules} onChange={() => accentuer(!particules)} /> Particules</label>
      </div>
      <Onglets noms={['Le réveil', 'Le trajet', 'Le déjeuner']} actif={partie} choisir={i => { dialogue.current?.pause(); choisir(i) }} />
    </>}
    {lignes.map(i => <article key={i} data-active={active === i}>
      <div className="ligne"><strong>{questions ? 'L’indice dans le dialogue' : i % 2 ? 'Réponse' : 'Question'}</strong>
        <button disabled={!url} onClick={() => lecture(i)}>Écouter</button></div>
      {(questions || japonais) && <div lang="ja" className="mj-jp"><Mots jp={sansLectures(lecon.dialogue[i].jp)} accent={questions || particules} /></div>}
      {(questions || francais) && <p><Texte>{lecon.dialogue[i].fr}</Texte></p>}
    </article>)}
    {!questions && partie === 1 && particules && <p>Dans 電車で, le train est le moyen de transport. Dans 電車の中で, l’intérieur du train est le lieu où il lit.</p>}
    <p className="compteur">Voix du dialogue · VOICEVOX Nemo</p>
  </section>
}
