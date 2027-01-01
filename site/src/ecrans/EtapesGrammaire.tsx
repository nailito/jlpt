import { useRef, useState, type ReactNode } from 'react'
import { melanger } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { composerExercices, melangerMorceaux, ordreJuste, type ContenuGrammaire, type Exercice, type LeconGrammaire, type Regle as TRegle } from '../logique/lecons-grammaire'
import { lirePlaceFile, lireRang } from '../logique/reprise'
import type { Mot } from '../logique/types'
import { CarteTest, etapeTrou, type Etape } from './CarteTri'
import { Composer } from './Composer'
import { useApplication } from './contexte'
import { CorrectionDire } from './CorrectionDire'
import { CorrectionRegle } from './CorrectionRegle'
import { Dialogue } from './Dialogue'
import { Avancement, Flashcards, MotsLecon, useFile, type Position, type Reprise } from './Etapes'
import { Produire } from './Produire'
import { FicheLecon, Regle, Repliques } from './Regle'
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

type Partie = 'comprendre' | 'construire' | 'pratique'
const PARTIES: Partie[] = ['comprendre', 'construire', 'pratique']

interface ProprietesRegles extends Proprietes {
  contenu: ContenuGrammaire
  /** Enregistre la première réponse à la pratique de chaque règle. */
  noter?: (regle: string, su: boolean, duree: number) => Promise<void>
}

/** Une règle à la fois : la comprendre, la construire, puis s'en servir tout de suite. */
export function EtapeRegles({ lecon, contenu, suite, noter, position, place, garder }: ProprietesRegles) {
  const { grammaireParId } = useApplication()
  const garde = place as { partie?: unknown; notees?: unknown } | undefined
  const [rang, setRang] = useState(() => lireRang(place, lecon.regles.length))
  const [partie, setPartie] = useState<Partie>(() => PARTIES.find((p) => p === garde?.partie) ?? 'comprendre')
  const [erreur, setErreur] = useState(false)
  /** Règles dont la première réponse est déjà enregistrée : la refaire après une reprise ne compte plus. */
  const notees = useRef(new Set(Array.isArray(garde?.notees) ? (garde.notees as string[]) : []))
  const debut = useRef(0)
  const id = lecon.regles[rang]
  const sauver = (n: number, p: Partie) => garder?.({ rang: n, partie: p, notees: [...notees.current] })
  const aller = (n: number, p: Partie) => {
    if (p === 'pratique') debut.current = Date.now()
    setRang(n)
    setPartie(p)
    setErreur(false)
    sauver(n, p)
    window.scrollTo(0, 0)
  }
  // Reprise directement dans la pratique.
  if (!debut.current) debut.current = Date.now()
  const repondre = async (juste: boolean) => {
    if (!noter || notees.current.has(id)) return true
    try {
      await noter(id, juste, Date.now() - debut.current)
      notees.current.add(id)
      sauver(rang, 'pratique')
      setErreur(false)
      return true
    } catch {
      setErreur(true)
      return false
    }
  }
  const avancement = <Avancement position={position} rang={rang} total={lecon.regles.length} nom="Règle" fait={rang + PARTIES.indexOf(partie) / PARTIES.length} />
  if (partie === 'pratique') {
    return (
      <>
        {avancement}
        <Produire key={id} exercice={contenu.regles[id].produire} regle={id} cle={`produire:${id}`} noter={repondre}
          continuer={() => (rang + 1 < lecon.regles.length ? aller(rang + 1, 'comprendre') : suite())} />
        {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
      </>
    )
  }
  const comprendre = partie === 'comprendre'
  return (
    <>
      {avancement}
      <FicheLecon key={`${id}-${partie}`} point={grammaireParId.get(id)!} regle={contenu.regles[id]} dialogue={lecon.dialogue} partie={partie} />
      <div className="commandes">
        {(rang > 0 || !comprendre) && <button type="button" className="secondaire" onClick={() => (comprendre ? aller(rang - 1, 'construire') : aller(rang, 'comprendre'))}>Précédent</button>}
        <button type="button" data-role="action-principale" onClick={() => aller(rang, comprendre ? 'construire' : 'pratique')}>{comprendre ? 'La construire' : 'À toi'}</button>
      </div>
    </>
  )
}

/** Après les cartes individuelles, retrouver le sens d'une expression de la leçon. */
function Expression({ lecon, rang, suite, position }: Proprietes & { rang: number }) {
  const cible = lecon.expressions[rang]
  const [autres] = useState(() => melanger(lecon.expressions.filter((e) => e !== cible)).slice(0, 2))
  const choix = [cible, ...autres].map((e) => ({ cle: e.fr, vue: <Texte>{e.fr}</Texte> }))
  return (
    <>
      <Avancement position={position} rang={lecon.mots.length} total={lecon.mots.length + 1} nom="Carte" />
      <CarteTest cle={`expression:${cible.jp.replace(/｛(.+?)\|.+?｝/g, '$1')}`} etapes={[{ consigne: 'Que signifie cette expression ?', choix }]}
        noter={() => Promise.resolve(true)} continuer={suite}
        correction={(choisi) => {
          const autre = autres.find((e) => e.fr === choisi)
          return autre && <p><span lang="ja"><Japonais>{autre.jp}</Japonais></span> signifie « <Texte>{autre.fr}</Texte> ».</p>
        }}>
        {() => <><p className="consigne">Que signifie cette expression ?</p><Phrase>{cible.jp}</Phrase></>}
      </CarteTest>
    </>
  )
}

export function EtapeMots({ lecon, suite, position, noter, place, garder }: Proprietes & { noter?: (mot: Mot, su: boolean, duree: number) => Promise<void> }) {
  const { motsParId } = useApplication()
  const [liste, setListe] = useState(() => !lirePlaceFile(place))
  const [expression, setExpression] = useState(() => (place as { expression?: number } | undefined)?.expression)
  if (expression !== undefined && lecon.expressions[expression]) {
    return <Expression lecon={lecon} rang={expression} suite={suite} position={position} />
  }
  const testerExpression = () => {
    const rang = Math.floor(Math.random() * lecon.expressions.length)
    garder?.({ expression: rang })
    setExpression(rang)
    window.scrollTo(0, 0)
  }
  if (liste) {
    return (
      <>
        <Avancement position={position} rang={0} total={lecon.mots.length} nom="Mot" />
        <MotsLecon ids={lecon.mots} />
        {lecon.expressions.length > 0 && (
          <section className="expressions">
            <h2>Expressions utiles</h2>
            <ul>
              {lecon.expressions.map((e) => <li key={e.jp}><span lang="ja"><Japonais>{e.jp}</Japonais></span><span className="traduction"><Texte>{e.fr}</Texte></span></li>)}
            </ul>
          </section>
        )}
        <div className="commandes"><button type="button" data-role="action-principale" onClick={() => { setListe(false); window.scrollTo(0, 0) }}>Continuer</button></div>
      </>
    )
  }
  return (
    <Flashcards niveau={lecon.niveau} lecons={[]} kanji={[]} suite={testerExpression} noter={noter} position={position} place={place} garder={garder}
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

/** Après une phrase mal remise en ordre, la règle entière revient. Les autres corrections la contiennent déjà. */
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
      <CarteTest etapes={[etape]} {...commandes} cle={exercice.question.id} correction={(choisi) => <CorrectionRegle question={exercice.question} choisi={choisi} />}>
        {() => <><p className="consigne">{etape.consigne}</p><Phrase>{exercice.question.phrase}</Phrase></>}
      </CarteTest>
    )
  }
  const { situation, choix } = regle.dire
  const etape: Etape = {
    consigne: 'Que dis-tu ?',
    choix: choix.map((c) => ({ cle: c, vue: <span lang="ja"><Japonais>{c}</Japonais></span> })),
  }
  return (
    <CarteTest etapes={[etape]} {...commandes} cle={`dire:${exercice.regle}`} correction={(choisi) => <CorrectionDire id={exercice.regle} dire={regle.dire} choisi={choisi} />}>
      {() => <><p className="consigne">{etape.consigne}</p><p className="demande-lecon"><Texte>{situation}</Texte></p></>}
    </CarteTest>
  )
}

interface ProprietesOrdre { cle: string; ordre: TRegle['ordre']; rappel: ReactNode; noter: (juste: boolean) => Promise<boolean>; continuer: () => void }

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
      <Composer morceaux={morceaux} poses={poses} poser={setPoses} etat={verdict === 'juste' ? 'juste' : verdict === 'faux' ? 'faux' : undefined} fige={corrige} />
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
