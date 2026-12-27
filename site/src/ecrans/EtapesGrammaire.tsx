import { useRef, useState, type ReactNode } from 'react'
import { melanger } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { composerExercices, melangerMorceaux, ordreJuste, type ContenuGrammaire, type Exercice, type LeconGrammaire, type Regle as TRegle } from '../logique/lecons-grammaire'
import { lirePlaceFile, lireRang } from '../logique/reprise'
import type { Mot } from '../logique/types'
import { Exemple } from './CarteGrammaire'
import { CarteTest, etapeTrou, type Etape } from './CarteTri'
import { useApplication } from './contexte'
import { Dialogue } from './Dialogue'
import { Avancement, Flashcards, MotsLecon, useFile, type Position, type Reprise } from './Etapes'
import { Regle, Repliques } from './Regle'
import { useDelai, useTouches } from './reponse'
import { Signaler } from './Signaler'
import { Japonais, Phrase, Texte } from './Texte'

interface Proprietes extends Reprise { lecon: LeconGrammaire; suite: () => void; position?: Position }

/** Écouter et lire, puis une question sur le sens. Elle ne note rien : elle vérifie que le dialogue est compris. */
export function EtapeDialogue({ lecon, suite, position, place, garder }: Proprietes) {
  const [question, setQuestion] = useState((place as { question?: unknown } | undefined)?.question === true)
  const [traduit, setTraduit] = useState(false)
  const { demande, choix } = lecon.question
  const poser = () => { setQuestion(true); garder?.({ question: true }); setTraduit(false); window.scrollTo(0, 0) }
  const traduire = <button type="button" className="lien" aria-pressed={traduit} onClick={() => setTraduit(!traduit)}>{traduit ? 'Cacher la traduction' : 'Afficher la traduction'}</button>
  return (
    <>
      <Avancement position={position} rang={question ? 1 : 0} total={2} nom="Partie" />
      {!question && <p className="situation">{lecon.situation}</p>}
      <Dialogue nom={lecon.audio} test={false} corrige={false} passer={poser} />
      <Repliques lignes={lecon.dialogue} traduites={traduit} />
      {question
        ? (
          <CarteTest etapes={[{ consigne: demande, choix: choix.map((c) => ({ cle: c, vue: c })) }]} noter={() => Promise.resolve(true)} continuer={suite} cle={`dialogue:${lecon.id}`} correction={traduire}>
            {() => <p className="demande-lecon">{demande}</p>}
          </CarteTest>
        )
        : <>{traduire}<div className="commandes"><button type="button" data-role="action-principale" onClick={poser}>Continuer</button></div></>}
    </>
  )
}

export function EtapeRegles({ lecon, contenu, suite, position, place, garder }: Proprietes & { contenu: ContenuGrammaire }) {
  const { grammaireParId } = useApplication()
  const [rang, setRang] = useState(() => lireRang(place, lecon.regles.length))
  const aller = (n: number) => { setRang(n); garder?.({ rang: n }); window.scrollTo(0, 0) }
  return (
    <>
      <Avancement position={position} rang={rang} total={lecon.regles.length} nom="Règle" />
      <Regle key={rang} point={grammaireParId.get(lecon.regles[rang])!} contenu={contenu} />
      <div className="commandes">
        {rang > 0 && <button type="button" className="secondaire" onClick={() => aller(rang - 1)}>Précédent</button>}
        <button type="button" data-role="action-principale" onClick={() => (rang + 1 < lecon.regles.length ? aller(rang + 1) : suite())}>Suivant</button>
      </div>
    </>
  )
}

/** La liste, puis des questions sur chaque mot. */
export function EtapeMots({ lecon, suite, position, noter, place, garder }: Proprietes & { noter?: (mot: Mot, su: boolean, duree: number) => Promise<void> }) {
  const { motsParId } = useApplication()
  const [liste, setListe] = useState(() => !lirePlaceFile(place))
  if (liste) {
    return (
      <>
        <Avancement position={position} rang={0} total={lecon.mots.length} nom="Mot" />
        <MotsLecon ids={lecon.mots} />
        <div className="commandes"><button type="button" data-role="action-principale" onClick={() => setListe(false)}>Continuer</button></div>
      </>
    )
  }
  return (
    <Flashcards niveau={lecon.niveau} lecons={[]} kanji={[]} suite={suite} noter={noter} position={position} place={place} garder={garder}
      composer={() => melanger(lecon.mots).map((id) => motsParId.get(id)).filter((m) => m !== undefined).map((mot) => ({ genre: 'mot', mot }))} />
  )
}

interface ProprietesExercices extends Omit<Proprietes, 'suite'> {
  contenu: ContenuGrammaire
  suite: (justes: number, total: number) => void
  /** Enregistre la première réponse à chaque exercice. */
  noter?: (regle: string, su: boolean, duree: number) => Promise<void>
}

export function Exercices({ lecon, contenu, suite, noter, position, place, garder }: ProprietesExercices) {
  const { questions, questionsParId } = useApplication()
  const { actuel, rang, total, premiere, repondre: repondu, continuer: suivant } = useFile<Exercice>({
    composer: () => composerExercices(lecon, questions), place, garder, fin: suite,
    ecrire: (e) => (e.type === 'trou' ? `trou:${e.question.id}` : `${e.type}:${e.regle}`),
    lire: (t) => {
      const i = t.indexOf(':'), type = t.slice(0, i), id = t.slice(i + 1)
      const question = type === 'trou' ? questionsParId.get(id) : undefined
      const regle = lecon.regles.find((r) => (question ? question.lien === cleGrammaire(r) : r === id))
      if (!regle) return null
      return question ? { type: 'trou', regle, question } : type === 'dire' || type === 'ordre' ? { type, regle } : null
    },
  })
  const [erreur, setErreur] = useState(false)
  const debut = useRef({ rang: -1, date: 0 })
  if (debut.current.rang !== rang) debut.current = { rang, date: Date.now() }
  if (!actuel) return null
  const repondre = async (juste: boolean) => {
    try {
      if (premiere && noter) await noter(actuel.regle, juste, Date.now() - debut.current.date)
      repondu(juste)
      setErreur(false)
      return true
    } catch {
      setErreur(true)
      return false
    }
  }
  const continuer = () => {
    suivant()
    window.scrollTo(0, 0)
  }
  return (
    <>
      <Avancement position={position} rang={rang} total={total} nom="Exercice" />
      <UnExercice key={rang} exercice={actuel} contenu={contenu} noter={repondre} continuer={continuer} />
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
    </>
  )
}

interface ProprietesExercice { exercice: Exercice; contenu: ContenuGrammaire; noter: (juste: boolean) => Promise<boolean>; continuer: () => void }

/** Après une erreur, la règle entière revient sous la correction. */
export function UnExercice({ exercice, contenu, noter, continuer }: ProprietesExercice) {
  const { grammaireParId } = useApplication()
  const [rate, setRate] = useState(false)
  const regle = contenu.regles[exercice.regle]
  const commandes = {
    noter: async (juste: boolean) => {
      const fait = await noter(juste)
      if (fait) setRate(!juste)
      return fait
    },
    continuer,
  }
  const rappel = rate && <Regle point={grammaireParId.get(exercice.regle)!} contenu={contenu} />

  if (exercice.type === 'ordre') return <Ordre cle={`ordre:${exercice.regle}`} ordre={regle.ordre} rappel={rappel} {...commandes} />
  if (exercice.type === 'trou') {
    const etape = etapeTrou(exercice.question)
    return (
      <CarteTest etapes={[etape]} {...commandes} cle={exercice.question.id} correction={<Exemple explication={exercice.question.explication} />} rappel={rappel}>
        {() => <><p className="consigne">{etape.consigne}</p><Phrase>{exercice.question.phrase}</Phrase></>}
      </CarteTest>
    )
  }
  const { situation, choix, raisons } = regle.dire
  const etape: Etape = {
    consigne: 'Que dis-tu ?',
    choix: choix.map((c) => ({ cle: c, vue: <span lang="ja"><Japonais>{c}</Japonais></span> })),
    raisons,
  }
  return (
    <CarteTest etapes={[etape]} {...commandes} cle={`dire:${exercice.regle}`} rappel={rappel}>
      {() => <><p className="consigne">{etape.consigne}</p><p className="demande-lecon"><Texte>{situation}</Texte></p></>}
    </CarteTest>
  )
}

interface ProprietesOrdre { cle: string; ordre: TRegle['ordre']; rappel: ReactNode; noter: (juste: boolean) => Promise<boolean>; continuer: () => void }

/** Toucher un morceau le pose dans la phrase, le toucher encore l'enlève. */
function Ordre({ cle, ordre, rappel, noter, continuer }: ProprietesOrdre) {
  const [morceaux] = useState(() => melangerMorceaux(ordre))
  const [poses, setPoses] = useState<number[]>([])
  const [verdict, setVerdict] = useState<'juste' | 'faux' | 'passe' | null>(null)
  const corrige = verdict !== null
  const complet = poses.length === morceaux.length
  const pret = useDelai(corrige)
  const repondre = async (passe: boolean) => {
    if (corrige || !pret()) return
    const juste = !passe && ordreJuste(ordre, poses.map((i) => morceaux[i]))
    if (await noter(juste)) setVerdict(passe ? 'passe' : juste ? 'juste' : 'faux')
  }
  const fin = () => { if (pret()) continuer() }
  useTouches(corrige ? { continuer: fin } : { passer: () => void repondre(true) })
  return (
    <>
      <p className="consigne">Remets la phrase en ordre</p>
      <p className="demande-lecon">{ordre.fr}</p>
      <div className="phrase-posee" data-etat={verdict === 'juste' ? 'juste' : verdict === 'faux' ? 'faux' : undefined}>
        {/* Garde la place de la phrase entière : rien ne bouge pendant qu'on la compose. */}
        <div className="rangee reserve" aria-hidden="true">{morceaux.map((m, i) => <span key={i} className="morceau" lang="ja"><span><Japonais>{m}</Japonais></span></span>)}</div>
        <div className="rangee" role="group" aria-label="Ta phrase">
          {poses.map((i) => (
            <button key={i} type="button" className="morceau" lang="ja" aria-disabled={corrige} onClick={() => { if (!corrige) setPoses(poses.filter((x) => x !== i)) }}><span><Japonais>{morceaux[i]}</Japonais></span></button>
          ))}
        </div>
      </div>
      <div className="rangee morceaux" role="group" aria-label="Morceaux">
        {morceaux.map((m, i) => (
          <button key={i} type="button" className="morceau" lang="ja" disabled={corrige || poses.includes(i)} onClick={() => setPoses([...poses, i])}><span><Japonais>{m}</Japonais></span></button>
        ))}
      </div>
      <div data-role="reponses">
        <button type="button" data-role={corrige || complet ? 'action-principale' : 'ne-sait-pas'} onClick={corrige ? fin : () => void repondre(!complet)}>
          {corrige ? 'Continuer' : complet ? 'Vérifier' : 'Je ne sais pas'}
        </button>
      </div>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={verdict === 'juste' ? 'juste' : 'faux'}><strong>{{ juste: 'Juste', faux: 'Faux', passe: 'À apprendre' }[verdict]}</strong></span>}
      </p>
      {corrige && verdict !== 'juste' && <p className="bonne-phrase" lang="ja"><Japonais>{`${ordre.morceaux.join('')}。`}</Japonais></p>}
      {corrige && <Signaler cle={cle} choisi={poses.map((i) => morceaux[i]).join('')} choix={[ordre.morceaux.join('')]} />}
      {rappel}
    </>
  )
}
