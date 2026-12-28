import { Fragment, useEffect, useRef, useState } from 'react'
import { melanger } from '../logique/blocs'
import { cleLire } from '../logique/cartes'
import { raisonsMot } from '../logique/explication'
import { composerQuiz, sensCourt, type CarteFlash, type KanjiLecon, type Lecon, type QuestionLecon } from '../logique/lecons'
import { fileApres, lirePlaceFile, lireRang } from '../logique/reprise'
import { lectureDonnee, viseEnLecon, type Niveau } from '../logique/niveaux'
import { choixKanji, questionsMot } from '../logique/tri'
import type { Mot } from '../logique/types'
import { Atelier, Trace } from './Atelier'
import { CarteTest, etapesKanji, etapesMot } from './CarteTri'
import { useApplication, useVise } from './contexte'
import { Ecriture } from './Ecriture'
import { AutresChoix } from './Explication'
import { useDelai, useSuiteTrace, useTouches } from './reponse'
import { useRetracer } from './Retracer'
import { Signaler } from './Signaler'
import { Exemple, MotEcrit, Texte } from './Texte'
import type { ContenuLecons } from './useLecons'
import { useVoixMot } from './voixMot'

function Ecouter({ mot }: { mot: Mot }) {
  const dire = useVoixMot(mot)
  return (
    <button type="button" className="ecouter-mot" onClick={dire} aria-label={`Écouter ${mot.lecture}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 10v4h4l5 4V6l-5 4Zm12.5-1a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11" />
      </svg>
    </button>
  )
}

export function Lectures({ fiche }: { fiche: KanjiLecon }) {
  return (
    <dl className="lectures">
      {fiche.on.length > 0 && <div><dt>Lecture chinoise</dt><dd lang="ja">{fiche.on.join('、')}</dd></div>}
      {fiche.kun.length > 0 && <div><dt>Lecture japonaise</dt><dd lang="ja">{fiche.kun.join('、')}</dd></div>}
    </dl>
  )
}

export function MotsLecon({ ids }: { ids: string[] }) {
  const { motsParId } = useApplication()
  const mots = ids.map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  if (!mots.length) return null
  return (
    <ul className="mots">
      {mots.map((m) => (
        <li key={m.id}>
          <span className="mot-ja" lang="ja">{m.lecture === m.ecriture ? m.ecriture : <ruby>{m.ecriture}<rp>（</rp><rt>{m.lecture}</rt><rp>）</rp></ruby>}</span>
          <span>{sensCourt(m)}</span>
          <Ecouter mot={m} />
        </li>
      ))}
    </ul>
  )
}

/** Place de l'étape dans la leçon suivie. Absente quand on s'entraîne librement. */
export interface Position { rang: number; total: number; nom: string }

/** Pour reprendre une étape où on l'a laissée. Absents quand on s'entraîne librement. */
export interface Reprise {
  /** Ce que l'étape avait gardé. */
  place?: unknown
  garder?: (detail: object) => void
}

interface Etape extends Reprise { lecon: Lecon; contenu: ContenuLecons; suite: () => void; position?: Position }

/**
 * Une seule barre : un segment par étape, et l'étape en cours découpée en un repère par élément.
 * `fait` compte aussi les fractions d'élément, pour la valeur annoncée.
 */
export function Avancement({ position, rang, total, nom, fait = rang }: { position?: Position; rang: number; total: number; nom: string; fait?: number }) {
  const detail = `${nom} ${rang + 1} sur ${total}`
  const texte = position ? `Étape ${position.rang + 1} sur ${position.total}, ${position.nom}. ${detail}` : detail
  const valeur = position ? (position.rang + fait / total) / position.total : fait / total
  const interne = (
    <span className="interne">
      {Array.from({ length: total }, (_, i) => <i key={i} data-etat={i < rang ? 'fait' : i === rang ? 'en-cours' : undefined} />)}
    </span>
  )
  return (
    <div className="avancement" role="progressbar" aria-label={position ? 'Avancement de la leçon' : 'Avancement de l’exercice'}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valeur * 100)} aria-valuetext={texte}>
      {position
        ? Array.from({ length: position.total }, (_, i) => i === position.rang
          ? <Fragment key={i}>{interne}</Fragment>
          : <span key={i} data-etat={i < position.rang ? 'fait' : undefined} />)
        : interne}
    </div>
  )
}

export function Decouvrir({ lecon, contenu, suite, position, place, garder }: Etape) {
  const [rang, setRang] = useState(() => lireRang(place, lecon.kanji.length))
  const aller = (n: number) => { setRang(n); garder?.({ rang: n }) }
  const fiche = lecon.kanji[rang]
  return (
    <>
      <Avancement position={position} rang={rang} total={lecon.kanji.length} nom="Kanji" />
      <Trace key={fiche.kanji} kanji={fiche.kanji} traits={contenu.traits[fiche.kanji]} />
      <p className="sens">{fiche.sens}</p>
      <Lectures fiche={fiche} />
      <MotsLecon ids={fiche.mots} />
      <div className="commandes">
        {rang > 0 && <button type="button" className="secondaire" onClick={() => aller(rang - 1)}>Précédent</button>}
        <button type="button" data-role="action-principale" onClick={() => (rang + 1 < lecon.kanji.length ? aller(rang + 1) : suite())}>Suivant</button>
      </div>
    </>
  )
}

export function Ecrire({ lecon, contenu, suite, position, place, garder }: Etape) {
  const [rang, setRang] = useState(() => lireRang(place, lecon.kanji.length))
  const [mode, setMode] = useState<'modele' | 'memoire'>(() => ((place as { mode?: unknown } | undefined)?.mode === 'memoire' ? 'memoire' : 'modele'))
  const [essai, setEssai] = useState(0)
  const [fini, setFini] = useState(false)
  const fiche = lecon.kanji[rang]
  const recommencer = () => { setEssai(essai + 1); setFini(false) }
  const aller = (n: number, m: typeof mode) => { setRang(n); setMode(m); garder?.({ rang: n, mode: m }) }
  const avancer = () => {
    setFini(false)
    if (mode === 'modele') aller(rang, 'memoire')
    else if (rang + 1 < lecon.kanji.length) aller(rang + 1, 'modele')
    else suite()
  }
  useSuiteTrace(fini, avancer)
  // Un appui juste après le passage ne doit pas sauter le kanji suivant.
  const pret = useDelai(`${rang}-${mode}`)
  return (
    <>
      <Avancement position={position} rang={rang} total={lecon.kanji.length} nom="Kanji" fait={rang + (mode === 'memoire' ? 0.5 : 0)} />
      <p className="sens">{fiche.sens}</p>
      <p className="consigne">{mode === 'modele' ? 'Avec modèle' : 'De mémoire'}</p>
      <Atelier key={`${fiche.kanji}-${mode}-${essai}`} kanji={fiche.kanji} traits={contenu.traits[fiche.kanji]} mode={mode} fini={() => setFini(true)} />
      <div className="commandes">
        <button type="button" className="secondaire" onClick={recommencer}>Recommencer</button>
        <button type="button" className="secondaire" onClick={() => { if (pret()) avancer() }}>Passer</button>
      </div>
      <button type="button" className="lien" onClick={suite}>Passer toute l’écriture</button>
    </>
  )
}

interface ProprietesFile<T> extends Reprise {
  /** Tirés une seule fois, au début de l'étape. */
  composer: () => T[]
  /** Un élément en texte, pour le retrouver plus tard. */
  ecrire: (x: T) => string
  /** Null si l'élément n'existe plus : l'étape recommence alors au début. */
  lire: (texte: string) => T | null
  fin: (justes: number, nombre: number) => void
}

function retrouver<T>(place: unknown, lire: ProprietesFile<T>['lire']) {
  const p = lirePlaceFile(place)
  if (!p) return null
  // Un élément raté revient : c'est le même objet, pour compter ses passages.
  const lus = new Map([...new Set(p.file)].map((c) => [c, lire(c)]))
  const file = p.file.flatMap((c) => lus.get(c) ?? [])
  return file.length === p.file.length ? { ...p, file } : null
}

/** File où ce qui est raté revient à la fin. La place est gardée dès la réponse : quitter pendant la correction ne la redemande pas. */
export function useFile<T>({ composer, ecrire, lire, place, garder, fin }: ProprietesFile<T>) {
  const [depart] = useState(() => retrouver(place, lire) ?? { file: composer(), rang: 0, justes: 0 })
  const [nombre] = useState(() => new Set(depart.file).size)
  const [file, setFile] = useState(depart.file)
  const [rang, setRang] = useState(depart.rang)
  const [justes, setJustes] = useState(depart.justes)
  const suivante = useRef(file)
  const noter = (f: T[], n: number, j: number) => garder?.({ file: f.map(ecrire), rang: n, justes: j })
  const finie = useRef(false)
  useEffect(() => {
    if (finie.current) return
    if (rang < file.length) return noter(file, rang, justes)
    // Quittée pendant la dernière correction : il ne reste rien à demander.
    finie.current = true
    fin(justes, nombre)
  }, [])
  const premiere = file.indexOf(file[rang]) === rang
  return {
    /** Absent quand tout a déjà une réponse. */
    actuel: file[rang] as T | undefined, rang, total: file.length, premiere,
    repondre: (juste: boolean) => {
      suivante.current = fileApres(file, rang, !juste)
      const j = justes + (juste && premiere ? 1 : 0)
      setJustes(j)
      noter(suivante.current, rang + 1, j)
    },
    continuer: () => {
      setFile(suivante.current)
      if (rang + 1 < suivante.current.length) setRang(rang + 1)
      else fin(justes, nombre)
    },
  }
}

interface ProprietesCartes extends Reprise {
  composer: () => CarteFlash[]
  lecons: Lecon[]
  /** Niveau de la leçon. */
  niveau: Niveau
  /** Kanji de la leçon, pour retrouver leurs cartes. */
  kanji: KanjiLecon[]
  suite: () => void
  position?: Position
  /** Enregistre la première réponse sur un mot. Absent quand on s'entraîne librement. */
  noter?: (mot: Mot, su: boolean, duree: number) => Promise<void>
}

export function Flashcards({ composer, lecons, niveau, kanji, suite, noter, position, place, garder }: ProprietesCartes) {
  const { motsParId } = useApplication()
  const { actuel, rang, total, premiere, repondre, continuer } = useFile<CarteFlash>({
    composer, place, garder, fin: suite,
    ecrire: (c) => (c.genre === 'kanji' ? `kanji:${c.kanji.kanji}` : `mot:${c.mot.id}`),
    lire: (t) => {
      const fiche = kanji.find((k) => t === `kanji:${k.kanji}`), mot = t.startsWith('mot:') && motsParId.get(t.slice(4))
      return fiche ? { genre: 'kanji', kanji: fiche } : mot ? { genre: 'mot', mot } : null
    },
  })
  if (!actuel) return null
  return (
    <>
      <Avancement position={position} rang={rang} total={total} nom="Carte" />
      <Flashcard key={rang} carte={actuel} lecons={lecons} niveau={niveau} noter={premiere ? noter : undefined} repondu={repondre} continuer={continuer} />
    </>
  )
}

interface ProprietesFlashcard { carte: CarteFlash; lecons: Lecon[]; niveau: Niveau; noter: ProprietesCartes['noter']; repondu: (juste: boolean) => void; continuer: () => void }

/** Des questions, puis la carte se retourne sur la réponse. */
function Flashcard({ carte, lecons, niveau, noter, repondu, continuer }: ProprietesFlashcard) {
  const { mots } = useApplication()
  const mot = carte.genre === 'mot' ? carte.mot : null
  const vise = viseEnLecon(useVise(), niveau)
  const [lu] = useState(() => mot !== null && lectureDonnee(mot, vise))
  const [etapes] = useState(() => (carte.genre === 'mot' ? etapesMot(carte.mot, questionsMot(carte.mot, mots, vise), mots) : etapesKanji(carte.kanji, choixKanji(carte.kanji, lecons), lecons)))
  const [debut] = useState(() => Date.now())
  const [erreur, setErreur] = useState(false)
  const repondre = async (juste: boolean) => {
    try {
      if (mot && noter) await noter(mot, juste, Date.now() - debut)
      setErreur(false)
      repondu(juste)
      return true
    } catch {
      setErreur(true)
      return false
    }
  }
  const devant = carte.genre === 'kanji' ? carte.kanji.kanji : carte.mot.ecriture
  const lecture = carte.genre === 'kanji' ? [...carte.kanji.on, ...carte.kanji.kun].join('、') : carte.mot.lecture === devant ? '' : carte.mot.lecture
  return (
    <>
      <Ecriture mode="lu"><CarteTest etapes={etapes} cle={carte.genre === 'kanji' ? `kanji:${carte.kanji.kanji}` : cleLire(carte.mot.id)} retrace={{ bon: devant }} noter={repondre} continuer={continuer} correction={mot && (
        <>
          <Ecouter mot={mot} />
          {mot.pourquoi && <p className="pourquoi"><Texte>{mot.pourquoi}</Texte></p>}
          {mot.phrase && <p className="exemple"><Exemple de={mot.phrase} /><br />{mot.phrase.fr}</p>}
        </>
      )}>
        {({ rang, corrige: retournee }) => (
          <div className="flashcard" data-genre={carte.genre} data-retournee={retournee}>
            <div className="face devant" aria-hidden={retournee}>
              <span className="grand" lang="ja">{lu ? <MotEcrit mot={mot!} lu /> : devant}</span>
              {rang > 0 && <span className="lecture" lang="ja">{lecture}</span>}
              <span className="demande" aria-live="polite">{etapes[rang].consigne}</span>
            </div>
            <div className="face dos" aria-hidden={!retournee}>
              {retournee && <><span className="moyen" lang="ja">{devant}</span>{lecture && <span className="lecture" lang="ja">{lecture}</span>}
                <span className="sens">{carte.genre === 'kanji' ? carte.kanji.sens : sensCourt(carte.mot)}</span></>}
            </div>
          </div>
        )}
      </CarteTest></Ecriture>
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
    </>
  )
}

const CONSIGNES: Record<QuestionLecon['type'], string> = { lecture: 'Comment se lit ce mot ?', sens: 'Que veut dire ce mot ?', ecriture: 'Comment s’écrit ce mot ?' }

const ecrireQuestion = ({ type, mot, choix }: QuestionLecon) => JSON.stringify([type, mot.id, choix])
function lireQuestion(texte: string, motsParId: Map<string, Mot>): QuestionLecon | null {
  try {
    const [type, id, choix] = JSON.parse(texte), mot = motsParId.get(id)
    return mot && type in CONSIGNES && Array.isArray(choix) ? { type, mot, choix } : null
  } catch { return null }
}

export function Quiz({ lecon, contenu, suite, position, place, garder }: Omit<Etape, 'suite'> & { suite: (justes: number, total: number) => void }) {
  const { motsParId } = useApplication()
  const vise = useVise()
  const { actuel, rang, total, repondre, continuer } = useFile<QuestionLecon>({
    composer: () => composerQuiz(lecon, contenu.lecons, motsParId, vise),
    ecrire: ecrireQuestion, lire: (t) => lireQuestion(t, motsParId), place, garder, fin: suite,
  })
  if (!actuel) return null
  return (
    <>
      <Avancement position={position} rang={rang} total={total} nom="Question" />
      <QuestionQuiz key={rang} question={actuel} niveau={lecon.niveau} repondu={repondre} continuer={continuer} />
    </>
  )
}

/** `rapide` : rien à retracer après une erreur. */
export function QuestionQuiz({ question: q, niveau, rapide, repondu, continuer }: { question: QuestionLecon; niveau: Niveau; rapide?: boolean; repondu: (juste: boolean) => void; continuer: () => void }) {
  const { mots } = useApplication()
  /** Null : « Je ne sais pas ». */
  const [reponse, setReponse] = useState<{ choisi: string | null } | null>(null)
  // Nouvel ordre à chaque question, même quand la même revient.
  const [choix] = useState(() => melanger(q.choix))
  const bon = q.choix[0]
  const lu = lectureDonnee(q.mot, viseEnLecon(useVise(), niveau))
  const corrige = reponse !== null, choisi = reponse?.choisi ?? null
  const juste = choisi === bon
  const { bloque, retracer } = useRetracer(corrige && !juste && !rapide ? { bon: q.mot.ecriture, choisi: q.type === 'ecriture' ? choisi : null } : null, continuer)
  const pret = useDelai(corrige)
  const repondre = (c: string | null) => {
    if (corrige || !pret()) return
    setReponse({ choisi: c })
    repondu(c === bon)
  }
  const fin = () => { if (pret() && !bloque) continuer() }
  useTouches(corrige ? { continuer: fin } : { repondre: (n) => { if (n < choix.length) repondre(choix[n]) }, passer: () => repondre(null) })
  return (
    <>
      <p className="consigne">{CONSIGNES[q.type]}</p>
      {q.type === 'ecriture'
        ? <p className="enonce"><span lang="ja">{q.mot.lecture}</span><span className="precision">{sensCourt(q.mot)}</span></p>
        : <p className="enonce" lang="ja"><MotEcrit mot={q.mot} lu={lu} /></p>}
      <div className="choix-lecon">
        {choix.map((c) => (
          <button key={c} type="button" lang={q.type === 'sens' ? undefined : 'ja'} aria-disabled={corrige} onClick={() => repondre(c)}
            data-etat={!corrige ? undefined : c === bon ? 'juste' : c === choisi ? 'faux' : 'autre'}>{c}</button>
        ))}
      </div>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}</strong> <span lang="ja">{q.mot.ecriture}（{q.mot.lecture}）</span> {sensCourt(q.mot)}</span>}
      </p>
      <div className="commandes quiz-suite">
        {corrige
          ? <button key="suite" type="button" data-role="action-principale" autoFocus disabled={bloque} onClick={fin}>Continuer</button>
          : <button key="aide" type="button" className="secondaire" onClick={() => repondre(null)}>Je ne sais pas</button>}
      </div>
      {corrige && !juste && <div className="details-correction">
        {q.mot.pourquoi && <section><h2>Pourquoi ces kanji ?</h2><p><Texte>{q.mot.pourquoi}</Texte></p></section>}
        <AutresChoix choix={q.choix} raisons={raisonsMot(q.type, q.mot, q.choix, mots)} choisi={null} />
      </div>}
      {retracer}
      {corrige && <Signaler cle={`${q.type}:${q.mot.id}`} choisi={choisi ?? ''} choix={q.choix} />}
    </>
  )
}
