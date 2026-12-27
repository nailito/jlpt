import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { apresLeSon, avantLeSon, chrono, estFinie, minutesRestantes, ordreChoix, pages, texteCommun, type ExamenEnCours } from '../logique/examen'
import { NOMS_EPREUVES, type Epreuve } from '../logique/epreuves'
import type { Question } from '../logique/types'
import { CONSIGNES } from './CarteQuestion'
import { pluriel, useApplication } from './contexte'
import { sortirVers, useQuitter } from './navigation'
import { Quitter } from './Quitter'
import { Japonais, Phrase, TexteALire } from './Texte'

export interface Proprietes {
  examen: ExamenEnCours
  epreuve: Epreuve
  modifier: (plus: Partial<ExamenEnCours>) => void
  rendre: () => Promise<void>
}

export const CINQ_MINUTES = 300_000

/** Heure actuelle, et la copie rendue toute seule à l'heure limite. */
export function useChrono(examen: ExamenEnCours, rendre: () => Promise<void>): number {
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => {
    const f = () => setMaintenant(Date.now())
    const id = setInterval(f, 500)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [])
  const finie = estFinie(examen, maintenant)
  useEffect(() => { if (finie) void rendre() }, [finie])
  return maintenant
}

/** L'écran ne s'éteint pas pendant une longue lecture ou un dialogue. */
export function useEcranAllume() {
  useEffect(() => {
    let verrou: WakeLockSentinel | null = null
    let actif = true
    const demander = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock?.request('screen').then((v) => { if (actif) verrou = v; else void v.release() }, () => { /* Batterie faible : l'écran garde son réglage. */ })
    }
    demander()
    document.addEventListener('visibilitychange', demander)
    return () => { actif = false; document.removeEventListener('visibilitychange', demander); void verrou?.release() }
  }, [])
}

/** Quitter demande toujours : le temps ne s'arrête pas. `perte` : ce que l'écoute perd en plus. */
export function Entete({ examen, epreuve, maintenant, perte, children }: Pick<Proprietes, 'examen' | 'epreuve'> & { maintenant: number; perte?: string; children: ReactNode }) {
  const quitter = () => sortirVers('#/aujourdhui')
  const { ouvert, demander, rester } = useQuitter(true, quitter)
  return (
    <header>
      <h1>{NOMS_EPREUVES[epreuve]}</h1>
      {children}
      <button type="button" onClick={demander}>Quitter</button>
      {ouvert && (
        <Quitter titre="Quitter l’épreuve ?" continuer="Continuer l’épreuve" rester={rester} quitter={quitter}>
          <p>Le temps continue : {minutesRestantes(examen.fin!, maintenant)} min.{perte && ` ${perte}`}</p>
        </Quitter>
      )}
    </header>
  )
}

function Choix({ question: q, examen, modifier }: { question: Question } & Pick<Proprietes, 'examen' | 'modifier'>) {
  return (
    <fieldset data-role="choix" data-entendus={!!q.ordre || undefined}>
      <legend className="masque">Réponses</legend>
      {ordreChoix(q, examen.id).map((rang, i) => (
        <label key={rang}>
          <input type="radio" name={q.id} checked={examen.reponses[q.id] === rang} onChange={() => modifier({ reponses: { ...examen.reponses, [q.id]: rang } })} />{' '}
          <span data-role="numero">{i + 1}</span>{!q.ordre && <> <span lang="ja"><Japonais>{q.choix[rang]}</Japonais></span></>}
        </label>
      ))}
    </fieldset>
  )
}

export function Confirmer({ vides, continuer, rendre }: { vides: number; continuer: () => void; rendre: () => Promise<void> }) {
  const boite = useRef<HTMLDivElement>(null)
  useEffect(() => boite.current?.scrollIntoView({ block: 'nearest' }), [])
  return (
    <div ref={boite} role="group" aria-labelledby="confirmer" className="confirmer">
      <p id="confirmer">{pluriel(vides, 'question', 'questions')} sans réponse. Une fois rendue, la copie ne change plus.</p>
      <button type="button" className="secondaire" onClick={continuer}>Continuer</button>
      <button type="button" data-role="action-principale" onClick={() => void rendre()}>Rendre la copie</button>
    </div>
  )
}

/** Vocabulaire, ou grammaire et lecture. On répond dans l'ordre qu'on veut, sans correction. */
export function EpreuveEcrite({ examen, epreuve, modifier, rendre }: Proprietes) {
  const { questionsParId } = useApplication()
  const maintenant = useChrono(examen, rendre)
  useEcranAllume()
  const [confirmer, setConfirmer] = useState(false)
  const liste = useMemo(() => pages(examen.tirage[epreuve], questionsParId), [examen.tirage, epreuve, questionsParId])
  const position = Math.min(examen.position, liste.length - 1)
  const page = liste[position]
  const toutes = liste.flat()
  const vides = toutes.filter((q) => examen.reponses[q.id] === undefined).length
  const premier = toutes.indexOf(page[0]) + 1
  const texte = texteCommun(page)
  const trous = page[0].type === 'texte_trous'
  const reste = examen.fin! - maintenant

  const aller = (n: number) => { setConfirmer(false); modifier({ position: n }); window.scrollTo(0, 0) }
  const demander = () => (vides ? setConfirmer(true) : void rendre())
  return (
    <div className="epreuve" data-examen="en-cours">
      <Entete examen={examen} epreuve={epreuve} maintenant={maintenant}>
        <span role="timer" aria-label="Temps restant" data-presse={reste < CINQ_MINUTES || undefined}>{chrono(examen.fin!, maintenant)}</span>
      </Entete>
      <p data-role="consigne">{trous ? 'Lis le texte, puis complète les trous.' : CONSIGNES[page[0].type]}</p>
      {texte && <TexteALire key={position}>{texte}</TexteALire>}
      {page.map((q, i) => (
        <section key={q.id} data-role="question" data-question={q.type} aria-label={`Question ${premier + i}`}>
          <p className="rang">{premier + i} / {toutes.length}</p>
          {trous ? <Phrase>{`〔${i + 1}〕`}</Phrase> : <Phrase>{q.phrase}</Phrase>}
          <Choix question={q} examen={examen} modifier={modifier} />
        </section>
      ))}
      {confirmer ? (
        <Confirmer vides={vides} continuer={() => setConfirmer(false)} rendre={rendre} />
      ) : (
        <nav aria-label="Pages de l’épreuve">
          <button type="button" className="secondaire" disabled={position === 0} onClick={() => aller(position - 1)}>Précédent</button>
          {position < liste.length - 1
            ? <button type="button" data-role="action-principale" onClick={() => aller(position + 1)}>Suivant</button>
            : <button type="button" data-role="action-principale" onClick={demander}>Rendre la copie</button>}
        </nav>
      )}
      <details>
        <summary>Feuille de réponses ({toutes.length - vides} / {toutes.length})</summary>
        <ol className="feuille">
          {liste.flatMap((l, n) => l.map((q) => {
            const fait = examen.reponses[q.id] !== undefined
            const rang = toutes.indexOf(q) + 1
            return (
              <li key={q.id}>
                <button type="button" data-fait={fait} aria-current={n === position ? 'page' : undefined} aria-label={`Question ${rang}, ${fait ? 'répondue' : 'sans réponse'}`} onClick={() => aller(n)}>{rang}</button>
              </li>
            )
          }))}
        </ol>
        {position < liste.length - 1 && !confirmer && <button type="button" onClick={demander}>Rendre la copie maintenant</button>}
      </details>
    </div>
  )
}

/** Sons de l'épreuve, gardés en mémoire : une coupure du réseau n'arrête pas l'écoute. */
const sons = new Map<string, Blob>()

function useSons(noms: string[]) {
  const [faits, setFaits] = useState(() => noms.filter((n) => sons.has(n)).length)
  const [erreur, setErreur] = useState(false)
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    let actif = true
    const file = noms.filter((n) => !sons.has(n))
    const suivant = async (): Promise<void> => {
      const nom = file.shift()
      if (!nom || !actif) return
      const r = await fetch(`${import.meta.env.BASE_URL}contenu/audio/${nom}.mp3`)
      if (!r.ok) throw new Error(String(r.status))
      sons.set(nom, await r.blob())
      if (actif) setFaits(noms.filter((n) => sons.has(n)).length)
      return suivant()
    }
    setErreur(false)
    Promise.all(Array.from({ length: 4 }, suivant)).catch(() => { if (actif) setErreur(true) })
    return () => { actif = false }
  }, [noms, essai])
  return { pret: faits === noms.length, faits, erreur, reessayer: () => setEssai((n) => n + 1) }
}

type Phase = 'attente' | 'avant' | 'son' | 'apres' | 'bloque'

/** L'écoute avance toute seule, comme le jour de l'examen. Revenir après avoir quitté ne fait pas repasser un son. */
export function Ecoute({ examen, epreuve, modifier, rendre }: Proprietes) {
  const { questionsParId } = useApplication()
  const maintenant = useChrono(examen, rendre)
  useEcranAllume()
  const questions = useMemo(() => pages(examen.tirage[epreuve], questionsParId).flat(), [examen.tirage, epreuve, questionsParId])
  const noms = useMemo(() => questions.map((q) => q.audio!), [questions])
  const { pret, faits, erreur, reessayer } = useSons(noms)
  const [phase, setPhase] = useState<Phase>('attente')
  const [rang, setRang] = useState(() => examen.position - 1)
  const lecteur = useRef<HTMLAudioElement | null>(null)
  const url = useRef('')
  const q = questions[rang] as Question | undefined

  useEffect(() => () => {
    const a = lecteur.current
    if (a) { a.onended = null; a.onerror = null; a.pause() }
    URL.revokeObjectURL(url.current)
  }, [])

  const preparer = (n: number) => {
    const a = (lecteur.current ??= new Audio())
    URL.revokeObjectURL(url.current)
    url.current = URL.createObjectURL(sons.get(noms[n])!)
    a.src = url.current
    return a
  }
  const jouer = () => {
    const a = preparer(rang)
    a.onended = () => setPhase('apres')
    a.onerror = () => setPhase('bloque')
    setPhase('son')
    // Compté dès que le son part vraiment : un son bloqué par le navigateur peut être relancé.
    a.play().then(() => modifier({ position: rang + 1 }), () => { if (lecteur.current === a) setPhase('bloque') })
  }
  const passer = () => {
    if (rang + 1 >= questions.length) { setPhase('attente'); void rendre(); return }
    setRang(rang + 1)
    setPhase('avant')
    window.scrollTo(0, 0)
  }
  const lancer = () => {
    // L'iPhone n'autorise la suite que si le même lecteur a démarré pendant un appui.
    if (rang + 1 < questions.length) { const a = preparer(rang + 1); a.play().catch(() => {}); a.pause() }
    passer()
  }
  const attente = phase === 'avant' ? avantLeSon(q!) : phase === 'apres' ? apresLeSon(q!) : 0

  return (
    <div className="epreuve" data-examen="en-cours">
      <Entete examen={examen} epreuve={epreuve} maintenant={maintenant} perte="Un dialogue commencé ne repassera pas."><span>{Math.max(1, rang + 1)} / {questions.length}</span></Entete>
      {q && (
        <section data-role="question" data-question={q.type} aria-label={`Question ${rang + 1}`}>
          <p data-role="consigne">{CONSIGNES[q.type]}</p>
          {q.situation && <p data-role="situation">{q.situation}</p>}
          <Choix question={q} examen={examen} modifier={modifier} />
        </section>
      )}
      <div className="deroule" data-phase={phase}>
        {phase === 'attente' && (erreur ? (
          <><p role="alert">Le son ne se charge pas. Vérifie ta connexion.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
        ) : (
          <>
            <p>{q ? 'Le son ne repasse pas. Réponds, puis reprends à la question suivante.' : 'Mets le son, puis lance l’écoute. Elle avance toute seule.'}</p>
            <button type="button" data-role="action-principale" disabled={!pret} onClick={lancer}>
              {!pret ? `Chargement du son… ${faits} / ${noms.length}` : !q ? 'Lancer l’écoute' : rang + 1 < questions.length ? 'Reprendre' : 'Rendre la copie'}
            </button>
          </>
        ))}
        {phase === 'son' && <p role="status">Écoute en cours</p>}
        {phase === 'bloque' && <><p role="alert">Le son ne se lance pas.</p><button type="button" data-role="action-principale" onClick={jouer}>Lancer le son</button></>}
        {attente > 0 && <Attente key={`${rang}${phase}`} secondes={attente} finie={phase === 'avant' ? jouer : passer}>{phase === 'avant' ? 'Le son part dans' : rang + 1 < questions.length ? 'Question suivante dans' : 'Fin dans'}</Attente>}
      </div>
    </div>
  )
}

function Attente({ secondes, finie, children }: { secondes: number; finie: () => void; children: string }) {
  const [fin] = useState(() => Date.now() + secondes * 1000)
  const [reste, setReste] = useState(secondes)
  const suite = useRef(finie)
  suite.current = finie
  useEffect(() => {
    const id = setInterval(() => {
      const s = Math.ceil((fin - Date.now()) / 1000)
      setReste(Math.max(0, s))
      if (s <= 0) { clearInterval(id); suite.current() }
    }, 200)
    return () => clearInterval(id)
  }, [fin])
  return <p>{children} <span aria-hidden="true">{reste} s</span><span className="masque">{secondes} secondes</span></p>
}
