import { useEffect, useMemo, useRef, useState } from 'react'
import { apresReponse, choisirBloc, composerBloc, dureeMax, type Element } from '../logique/blocs'
import { estEcoute, estGrammaire, motDe } from '../logique/cartes'
import { conseiller, contexteEpreuve, epreuveDuHash, NOMS_EPREUVES } from '../logique/epreuves'
import { CAUSES, composerSerie, effets, estQuestion, idQuestion } from '../logique/questions'
import type { Mot, Resultat, TypeBloc } from '../logique/types'
import { AideExercice } from './AideExercice'
import { NOMS_BLOCS } from './Aujourdhui'
import { CarteGrammaire } from './CarteGrammaire'
import { CarteQuestion } from './CarteQuestion'
import { parler, pluriel, useApplication, useContexteBloc, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { FicheMot } from './FicheMot'
import { ResultatTest } from './ResultatTest'
import { Confettis, Nombre } from './Transitions'

const NOTES = [['rate', 'Raté'], ['difficile', 'Difficile'], ['su', 'Su']] as const
const TRI = [['a_apprendre', 'À apprendre'], ['connu', 'Connu']] as const

/** Enchaîne les blocs. La clé remet tout à zéro à chaque nouveau bloc. */
export function Bloc() {
  const [numero, setNumero] = useState(0)
  return <UnBloc key={numero} encore={() => setNumero((n) => n + 1)} />
}

function UnBloc({ encore }: { encore: () => void }) {
  const complet = useContexteBloc()
  const [plan, setPlan] = useState<{ id: string; type: TypeBloc; file: Element[] } | null>(null)
  const { progression, motsParId, grammaireParId, questionsParId, synchroniserMaintenant, voix } = useApplication()
  const [position, setPosition] = useState(0)
  const [bilan, setBilan] = useState({ reponses: 0, reussies: 0 })
  const [erreur, setErreur] = useState('')
  const [fini, setFini] = useState(false)
  const debut = useRef(Date.now())
  const occupe = useRef(false)

  // Une correction longue peut avoir fait défiler la page avant la carte suivante.
  useEffect(() => { window.scrollTo(0, 0) }, [position, fini])

  // #/bloc/kanji : série du carnet d'erreurs sur une seule cause.
  const [cause] = useState(() => CAUSES.find((c) => location.hash === `#/bloc/${c}`))
  // #/bloc/partie/ecoute : une épreuve. Sans précision, celle qui est conseillée.
  const [epreuve] = useState(() => (cause ? null : epreuveDuHash(location.hash) ?? conseiller(complet)?.epreuve ?? 'vocabulaire'))
  const contexte = useMemo(() => (epreuve ? contexteEpreuve(epreuve, complet) : complet), [epreuve, complet])
  const suivant = cause ? 'questions' : choisirBloc(contexte)
  const commencer = () => {
    if (!suivant) return
    const file = cause ? composerSerie(cause, contexte) : composerBloc(suivant, contexte)
    if (!file.length) return
    debut.current = Date.now()
    setPlan({ id: crypto.randomUUID(), type: suivant, file })
  }
  // Le contenu est figé au départ : la voix ou une synchronisation qui arrive ensuite ne change pas un bloc commencé.
  useEffect(() => { if (!plan) commencer() }, [suivant])

  if (!plan) {
    return (
      <>
        <h1>{epreuve ? NOMS_EPREUVES[epreuve] : 'Bloc'}</h1>
        <p>{cause ? 'Rien à refaire sur cette cause pour l’instant.' : 'Rien à faire dans cette partie pour l’instant.'}</p>
        <a href={cause ? '#/erreurs' : '#/aujourdhui'}>Retour</a>
      </>
    )
  }

  const avancer = async (file: Element[]) => {
    if (position + 1 < file.length) {
      setPlan({ ...plan, file })
      setPosition(position + 1)
      debut.current = Date.now()
      return
    }
    await progression.ajouter({ bloc: plan.id, typeBloc: plan.type, element: '', resultat: 'termine', duree: 0 })
    setFini(true)
    void synchroniserMaintenant()
  }

  const duree = () => Math.min(Date.now() - debut.current, dureeMax(plan.type))

  const repondre = async (resultat: Resultat | null) => {
    // Un double appui ne doit pas compter deux fois.
    if (occupe.current) return
    occupe.current = true
    const e = plan.file[position]
    try {
      if (resultat) {
        await progression.ajouter({ bloc: plan.id, typeBloc: plan.type, element: e.cle, resultat, duree: duree() })
        setBilan((b) => ({ reponses: b.reponses + 1, reussies: b.reussies + (resultat === 'rate' || resultat === 'a_apprendre' ? 0 : 1) }))
      }
      await avancer(apresReponse(plan.file, position, resultat === 'rate'))
      setErreur('')
    } catch {
      setErreur('La réponse n’a pas été enregistrée. Réessaie.')
    } finally {
      occupe.current = false
    }
  }

  /** Enregistre dès la validation : quitter pendant la correction ne perd rien. */
  const valider = async (juste: boolean) => {
    if (occupe.current) return false
    occupe.current = true
    const question = questionsParId.get(idQuestion(plan.file[position].cle))!
    try {
      await progression.ajouter(...effets(plan.type, question, juste).map((x) => ({ ...x, bloc: plan.id, typeBloc: plan.type, duree: duree() })))
      setBilan((b) => ({ reponses: b.reponses + 1, reussies: b.reussies + (juste ? 1 : 0) }))
      // En leçon, une phrase ratée revient à la fin.
      if (plan.type === 'grammaire') setPlan({ ...plan, file: apresReponse(plan.file, position, !juste) })
      setErreur('')
      return true
    } catch {
      setErreur('La réponse n’a pas été enregistrée. Réessaie.')
      return false
    } finally {
      occupe.current = false
    }
  }

  const arreter = () => {
    void synchroniserMaintenant()
    location.hash = cause ? '#/erreurs' : '#/aujourdhui'
  }

  if (fini) {
    return (
      <>
        <h1>Bloc terminé</h1>
        <p data-role="bilan">
          {plan.type === 'tri'
            ? `${pluriel(bilan.reponses, 'élément trié', 'éléments triés')}, dont ${pluriel(bilan.reponses - bilan.reussies, 'à apprendre', 'à apprendre')}.`
            : `${pluriel(bilan.reussies, 'réponse réussie', 'réponses réussies')} sur ${bilan.reponses}.`}
        </p>
        {plan.type === 'test' && <ResultatTest />}
        <button type="button" data-role="action-principale" className="encore" onClick={encore}><Confettis />Encore un</button>{' '}
        <a href={cause ? '#/erreurs' : '#/aujourdhui'}>Stop</a>
        <EtatCompte />
      </>
    )
  }

  const e = plan.file[position]
  const question = estQuestion(e.cle) ? questionsParId.get(idQuestion(e.cle)) : undefined
  const signaler = () => progression.ajouter({ bloc: plan.id, typeBloc: plan.type, element: e.cle, resultat: 'signale', duree: 0 })
  return (
    <>
      <AideExercice element={e} type={plan.type} question={question} />
      <article data-role="carte" data-genre={e.genre} data-type={plan.type}>
        <header>
          <h1>{NOMS_BLOCS[plan.type]}</h1>
          <label><Nombre valeur={position + 1} /> / {plan.file.length} <progress max={plan.file.length} value={position} /></label>{' '}
          <button type="button" data-role="arreter" onClick={arreter}>Arrêter</button>
        </header>
        {question
          ? <CarteQuestion key={position} question={question} test={plan.type === 'test'} valider={valider}
              continuer={() => void repondre(null)} passer={() => void repondre(null)} signaler={signaler} />
          : estGrammaire(e.cle)
            ? <CarteGrammaire key={position} element={e} point={grammaireParId.get(e.cle.slice(5))!} repondre={repondre} signaler={signaler} />
            : <Carte key={position} element={e} mot={motsParId.get(motDe(e.cle))!} voix={voix} repondre={repondre} signaler={signaler} />}
        {erreur && <p role="alert">{erreur}</p>}
      </article>
    </>
  )
}

interface ProprietesCarte {
  element: Element
  mot: Mot
  voix: SpeechSynthesisVoice | null
  repondre: (r: Resultat | null) => void
  signaler: () => Promise<void>
}

function Carte({ element, mot, voix, repondre, signaler }: ProprietesCarte) {
  const { cartes } = useProgression()
  const [revele, setRevele] = useState(element.genre === 'voir')
  const [signalee, setSignalee] = useState(false)
  const ecoute = estEcoute(element.cle)
  const difficile = cartes.get(element.cle)?.difficile ?? false

  useEffect(() => { if (ecoute && voix) parler(mot.lecture, voix) }, [])

  return (
    <>
      <div data-role="question">
        {!revele && ecoute && <button type="button" data-role="ecouter" disabled={!voix} onClick={() => voix && parler(mot.lecture, voix)}>Écouter</button>}
        {!revele && !ecoute && <p data-role="mot" lang="ja">{mot.affixe && '～'}{mot.ecriture}</p>}
        {!revele && !ecoute && difficile && mot.phrase && <p data-role="indice" lang="ja">{mot.phrase.jp}</p>}
      </div>
      {(revele || element.genre === 'tri') && <FicheMot key={String(revele)} mot={mot} masquee={!revele} />}
      <div data-role="reponses">
        {element.genre === 'voir' && <button type="button" data-role="action-principale" onClick={() => repondre(null)}>Suivant</button>}
        {(!revele || element.genre === 'tri') && (
          <button type="button" data-role="reveler" aria-expanded={revele} onClick={() => setRevele(!revele)}>
            {revele ? 'Masquer' : 'Voir la réponse'}
          </button>
        )}{' '}
        {element.genre === 'question' && revele && NOTES.map(([r, texte]) => <button key={r} type="button" data-note={r} onClick={() => repondre(r)}>{texte}</button>)}
        {element.genre === 'tri' && TRI.map(([r, texte]) => <button key={r} type="button" data-note={r} onClick={() => repondre(r)}>{texte}</button>)}
      </div>
      {revele && (signalee
        ? <p role="status">Signalé. Le mot apparaît dans Progrès.</p>
        : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Signaler une erreur</button>)}
    </>
  )
}
