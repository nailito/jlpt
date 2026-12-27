import { Fragment, useState } from 'react'
import { melanger } from '../logique/blocs'
import { raisonsMot } from '../logique/explication'
import { composerQuiz, sensCourt, type CarteFlash, type KanjiLecon, type Lecon, type QuestionLecon } from '../logique/lecons'
import { choixKanji, questionsMot } from '../logique/tri'
import type { Mot } from '../logique/types'
import { Atelier, Trace } from './Atelier'
import { CarteTest, etapesKanji, etapesMot } from './CarteTri'
import { useApplication, useProgression } from './contexte'
import { AutresChoix } from './Explication'
import { Retracer } from './Retracer'
import type { ContenuLecons } from './useLecons'
import { useVoixMot } from './voixMot'

/** Une carte ou une question ratée revient, deux fois au plus. */
const RETOURS_MAX = 2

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
          <span className="mot-ja" lang="ja"><ruby>{m.ecriture}<rp>（</rp><rt>{m.lecture}</rt><rp>）</rp></ruby></span>
          <span>{sensCourt(m)}</span>
          <Ecouter mot={m} />
        </li>
      ))}
    </ul>
  )
}

/** Place de l'étape dans la leçon suivie. Absente quand on s'entraîne librement. */
export interface Position { rang: number; total: number; nom: string }

interface Etape { lecon: Lecon; contenu: ContenuLecons; suite: () => void; position?: Position }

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

export function Decouvrir({ lecon, contenu, suite, position }: Etape) {
  const [rang, setRang] = useState(0)
  const fiche = lecon.kanji[rang]
  return (
    <>
      <Avancement position={position} rang={rang} total={lecon.kanji.length} nom="Kanji" />
      <Trace key={fiche.kanji} kanji={fiche.kanji} traits={contenu.traits[fiche.kanji]} />
      <p className="sens">{fiche.sens}</p>
      <Lectures fiche={fiche} />
      <MotsLecon ids={fiche.mots} />
      <div className="commandes">
        {rang > 0 && <button type="button" className="secondaire" onClick={() => setRang(rang - 1)}>Précédent</button>}
        <button type="button" data-role="action-principale" onClick={() => (rang + 1 < lecon.kanji.length ? setRang(rang + 1) : suite())}>Suivant</button>
      </div>
    </>
  )
}

export function Ecrire({ lecon, contenu, suite, position }: Etape) {
  const [rang, setRang] = useState(0)
  const [mode, setMode] = useState<'modele' | 'memoire'>('modele')
  const [essai, setEssai] = useState(0)
  const [fini, setFini] = useState(false)
  const fiche = lecon.kanji[rang]
  const recommencer = () => { setEssai(essai + 1); setFini(false) }
  const avancer = () => {
    setFini(false)
    if (mode === 'modele') setMode('memoire')
    else if (rang + 1 < lecon.kanji.length) { setRang(rang + 1); setMode('modele') }
    else suite()
  }
  return (
    <>
      <Avancement position={position} rang={rang} total={lecon.kanji.length} nom="Kanji" fait={rang + (mode === 'memoire' ? 0.5 : 0)} />
      <p className="sens">{fiche.sens}</p>
      <p className="consigne">{mode === 'modele' ? 'Avec modèle' : 'De mémoire'}</p>
      <Atelier key={`${fiche.kanji}-${mode}-${essai}`} kanji={fiche.kanji} traits={contenu.traits[fiche.kanji]} mode={mode} fini={() => setFini(true)} />
      <div className="commandes">
        <button type="button" className="secondaire" onClick={recommencer}>Recommencer</button>
        <button type="button" data-role={fini ? 'action-principale' : undefined} className={fini ? undefined : 'secondaire'} onClick={avancer}>{fini ? 'Continuer' : 'Passer'}</button>
      </div>
      <button type="button" className="lien" onClick={suite}>Passer toute l’écriture</button>
    </>
  )
}

/** File où ce qui est raté revient à la fin. */
export function useFile<T>(composer: () => T[]) {
  const [file, setFile] = useState(composer)
  const [rang, setRang] = useState(0)
  const suivre = (rate: boolean, fin: () => void) => {
    const actuel = file[rang]
    const vues = file.slice(0, rang + 1).filter((x) => x === actuel).length
    const suite = rate && vues <= RETOURS_MAX ? [...file, actuel] : file
    setFile(suite)
    if (rang + 1 < suite.length) setRang(rang + 1)
    else fin()
  }
  return { actuel: file[rang], rang, total: file.length, premiere: file.indexOf(file[rang]) === rang, suivre }
}

interface ProprietesCartes {
  /** Tirées une seule fois, au début de l'étape. */
  composer: () => CarteFlash[]
  lecons: Lecon[]
  suite: () => void
  position?: Position
  /** Enregistre la première réponse sur un mot. Absent quand on s'entraîne librement. */
  noter?: (mot: Mot, su: boolean, duree: number) => Promise<void>
}

export function Flashcards({ composer, lecons, suite, noter, position }: ProprietesCartes) {
  const { actuel, rang, total, premiere, suivre } = useFile(composer)
  return (
    <>
      <Avancement position={position} rang={rang} total={total} nom="Carte" />
      <Flashcard key={rang} carte={actuel} lecons={lecons} noter={premiere ? noter : undefined} suivre={(rate) => suivre(rate, suite)} />
    </>
  )
}

interface ProprietesFlashcard { carte: CarteFlash; lecons: Lecon[]; noter: ProprietesCartes['noter']; suivre: (rate: boolean) => void }

/** Des questions, puis la carte se retourne sur la réponse. */
function Flashcard({ carte, lecons, noter, suivre }: ProprietesFlashcard) {
  const { mots } = useApplication()
  const mot = carte.genre === 'mot' ? carte.mot : null
  const [etapes] = useState(() => (carte.genre === 'mot' ? etapesMot(carte.mot, questionsMot(carte.mot, mots), mots) : etapesKanji(carte.kanji, choixKanji(carte.kanji, lecons), lecons)))
  const [debut] = useState(() => Date.now())
  const [rate, setRate] = useState(false)
  const [erreur, setErreur] = useState(false)
  const repondre = async (juste: boolean) => {
    try {
      if (mot && noter) await noter(mot, juste, Date.now() - debut)
      setErreur(false)
      setRate(!juste)
      return true
    } catch {
      setErreur(true)
      return false
    }
  }
  const devant = carte.genre === 'kanji' ? carte.kanji.kanji : carte.mot.ecriture
  const lecture = carte.genre === 'kanji' ? [...carte.kanji.on, ...carte.kanji.kun].join('、') : carte.mot.lecture
  return (
    <>
      <CarteTest etapes={etapes} noter={repondre} continuer={() => suivre(rate)} correction={mot && (
        <>
          <Ecouter mot={mot} />
          {mot.phrase && <p className="exemple"><span lang="ja">{mot.phrase.jp}</span><br />{mot.phrase.fr}</p>}
        </>
      )}>
        {({ rang, corrige: retournee }) => (
          <div className="flashcard" data-genre={carte.genre} data-retournee={retournee}>
            <div className="face devant" aria-hidden={retournee}>
              <span className="grand" lang="ja">{devant}</span>
              {rang > 0 && <span className="lecture" lang="ja">{lecture}</span>}
              <span className="demande" aria-live="polite">{etapes[rang].consigne}</span>
            </div>
            <div className="face dos" aria-hidden={!retournee}>
              {retournee && <><span className="moyen" lang="ja">{devant}</span><span className="lecture" lang="ja">{lecture}</span>
                <span className="sens">{carte.genre === 'kanji' ? carte.kanji.sens : sensCourt(carte.mot)}</span></>}
            </div>
          </div>
        )}
      </CarteTest>
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
    </>
  )
}

const CONSIGNES: Record<QuestionLecon['type'], string> = { lecture: 'Comment se lit ce mot ?', sens: 'Que veut dire ce mot ?', ecriture: 'Comment s’écrit ce mot ?' }

export function Quiz({ lecon, contenu, suite, position }: Omit<Etape, 'suite'> & { suite: (justes: number, total: number) => void }) {
  const { mots, motsParId } = useApplication()
  const { actuel: q, rang, total, premiere, suivre } = useFile<QuestionLecon>(() => composerQuiz(lecon, contenu.lecons, motsParId))
  const [nombre] = useState(total)
  const [justes, setJustes] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null)
  const [retrace, setRetrace] = useState(false)
  const { reglages } = useProgression()
  const [ordre, setOrdre] = useState<{ q: QuestionLecon; rang: number; choix: string[] }>(() => ({ q, rang, choix: melanger(q.choix) }))
  // Nouvel ordre à chaque question, même quand la même revient.
  if (ordre.q !== q || ordre.rang !== rang) setOrdre({ q, rang, choix: melanger(q.choix) })
  const bon = q.choix[0]
  const aRetracer = choisi !== null && choisi !== bon && q.type === 'ecriture' && !!reglages.retracer
  const repondre = (c: string) => {
    if (choisi !== null) return
    setChoisi(c)
    if (c === bon && premiere) setJustes(justes + 1)
  }
  const continuer = () => {
    const rate = choisi !== bon
    setChoisi(null)
    setRetrace(false)
    suivre(rate, () => suite(justes, nombre))
  }
  return (
    <>
      <Avancement position={position} rang={rang} total={total} nom="Question" />
      <p className="consigne">{CONSIGNES[q.type]}</p>
      {q.type === 'ecriture'
        ? <p className="enonce"><span lang="ja">{q.mot.lecture}</span><span className="precision">{sensCourt(q.mot)}</span></p>
        : <p className="enonce" lang="ja">{q.mot.ecriture}</p>}
      <div className="choix-lecon">
        {ordre.choix.map((c) => (
          <button key={c} type="button" lang={q.type === 'sens' ? undefined : 'ja'} aria-disabled={choisi !== null} onClick={() => repondre(c)}
            data-etat={choisi === null ? undefined : c === bon ? 'juste' : c === choisi ? 'faux' : 'autre'}>{c}</button>
        ))}
      </div>
      <p className="verdict" role="status">
        {choisi !== null && <span data-resultat={choisi === bon ? 'juste' : 'faux'}><strong>{choisi === bon ? 'Juste' : 'Faux'}</strong> <span lang="ja">{q.mot.ecriture}（{q.mot.lecture}）</span> {sensCourt(q.mot)}</span>}
      </p>
      <div className="commandes quiz-suite">
        {choisi !== null && <button type="button" data-role="action-principale" autoFocus disabled={aRetracer && !retrace} onClick={continuer}>Continuer</button>}
      </div>
      {choisi !== null && choisi !== bon && <div className="details-correction"><AutresChoix choix={q.choix} raisons={raisonsMot(q.type, q.mot, q.choix, mots)} choisi={null} /></div>}
      {aRetracer && <Retracer key={rang} bon={bon} choisi={choisi} fini={() => setRetrace(true)} />}
    </>
  )
}
