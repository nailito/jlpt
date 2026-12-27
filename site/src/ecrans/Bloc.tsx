import { useEffect, useMemo, useRef, useState } from 'react'
import { apresReponse, choisirBloc, composerBloc, dureeMax, type Element } from '../logique/blocs'
import { cleLire, estEcoute, estGrammaire, motDe } from '../logique/cartes'
import { adresseEpreuve, conseiller, contexteEpreuve, epreuveDuHash, NOMS_EPREUVES } from '../logique/epreuves'
import { accueilGuide } from '../logique/guide'
import { adressePlacement } from '../logique/placement'
import { reglesDuBloc } from '../logique/lecon-ratee'
import { ADRESSE_TEST, CAUSES, composerSerie, effets, estQuestion, idQuestion, questionsTest } from '../logique/questions'
import type { Mot, Resultat, TypeBloc } from '../logique/types'
import { AideExercice } from './AideExercice'
import { NOMS_BLOCS } from './Aujourdhui'
import { VoirGrammaire } from './CarteGrammaire'
import { CarteQuestion } from './CarteQuestion'
import { TestGrammaire, TestMot } from './CarteTri'
import { pluriel, useApplication, useContexteBloc, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { FicheMot } from './FicheMot'
import { Signaler } from './Signaler'
import { Remplace, remplacer, sortir, Sortie, useTitre } from './navigation'
import { ToucheContinuer } from './reponse'
import { PremiersPas } from './PremiersPas'
import { Depart, ResultatTest, useDejaSolide } from './ResultatTest'
import { Japonais } from './Texte'
import { Confettis, Fleche, Nombre } from './Transitions'
import { useGrammaire } from './useLecons'
import { precharger } from './voixMot'


/** Enchaîne les blocs. La clé remet tout à zéro à chaque nouveau bloc. */
export function Bloc() {
  const [numero, setNumero] = useState(0)
  return <UnBloc key={numero} encore={() => setNumero((n) => n + 1)} />
}

function UnBloc({ encore }: { encore: () => void }) {
  const complet = useContexteBloc()
  const [plan, setPlan] = useState<{ id: string; type: TypeBloc; file: Element[] } | null>(null)
  const { progression, motsParId, grammaireParId, questionsParId, synchroniserMaintenant, guide } = useApplication()
  const { cartes } = useProgression()
  const [position, setPosition] = useState(0)
  const [bilan, setBilan] = useState({ reponses: 0, reussies: 0 })
  const [erreur, setErreur] = useState('')
  const [fini, setFini] = useState(false)
  const debut = useRef(Date.now())
  const occupe = useRef(false)
  const dejaSolide = useDejaSolide()

  // Une correction longue peut avoir fait défiler la page avant la carte suivante.
  useEffect(() => { window.scrollTo(0, 0) }, [position, fini])

  // #/bloc/kanji : série du carnet d'erreurs sur une seule cause.
  const [cause] = useState(() => CAUSES.find((c) => location.hash === `#/bloc/${c}`))
  // #/bloc/test : tout le test de niveau à la suite.
  const [toutLeTest] = useState(() => location.hash === ADRESSE_TEST)
  const retour = cause ? '#/erreurs' : toutLeTest ? '#/progres' : '#/aujourdhui'
  // #/bloc/partie/ecoute : une épreuve. Sans précision, celle qui est conseillée.
  const [epreuve] = useState(() => (cause || toutLeTest ? null : epreuveDuHash(location.hash) ?? conseiller(complet)?.epreuve ?? 'vocabulaire'))
  const contexte = useMemo(() => (epreuve ? contexteEpreuve(epreuve, complet) : complet), [epreuve, complet])
  const suivant = cause ? 'questions' : toutLeTest ? 'test' : choisirBloc(contexte)
  useTitre(plan ? NOMS_BLOCS[plan.type] : epreuve ? NOMS_EPREUVES[epreuve] : null)
  const commencer = () => {
    if (!suivant) return
    const file = cause ? composerSerie(cause, contexte) : composerBloc(suivant, contexte)
    if (!file.length) return
    debut.current = Date.now()
    setPlan({ id: crypto.randomUUID(), type: suivant, file })
  }
  // Le contenu est figé au départ : la voix ou une synchronisation qui arrive ensuite ne change pas un bloc commencé.
  useEffect(() => { if (!plan) commencer() }, [suivant])
  // Un bloc commencé avec du réseau se finit sans : tous ses mots sont chargés au départ.
  useEffect(() => { if (plan) precharger(plan.file.flatMap((e) => motsParId.get(motDe(e.cle)) ?? [])) }, [plan?.id])

  if (!plan) {
    return (
      <>
        <h1>{epreuve ? NOMS_EPREUVES[epreuve] : toutLeTest ? NOMS_BLOCS.test : 'Bloc'}</h1>
        <p>{cause ? 'Rien à refaire sur cette cause pour l’instant.' : toutLeTest ? 'Le test est déjà fini. Son résultat est dans Progrès.' : 'Rien à faire dans cette partie pour l’instant.'}</p>
        <Sortie vers={retour}>Retour</Sortie>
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

  const continuer = async () => {
    // Un double appui ne doit pas sauter une carte.
    if (occupe.current) return
    occupe.current = true
    try {
      // Les questions suivantes du test dépendent des réponses déjà données.
      await avancer(plan.type === 'test' ? [...plan.file.slice(0, position + 1), ...composerBloc('test', contexte)] : plan.file)
      setErreur('')
    } catch {
      setErreur('La fin du bloc n’a pas été enregistrée. Réessaie.')
    } finally {
      occupe.current = false
    }
  }

  /** Enregistre dès la réponse : quitter pendant la correction ne perd rien. */
  const enregistrer = async (juste: boolean, reponses: { element: string; resultat: Resultat }[]) => {
    if (occupe.current) return false
    occupe.current = true
    try {
      await progression.ajouter(...reponses.map((x) => ({ ...x, bloc: plan.id, typeBloc: plan.type, duree: duree() })))
      setBilan((b) => ({ reponses: b.reponses + 1, reussies: b.reussies + (juste ? 1 : 0) }))
      // Une carte ou une phrase de leçon ratée revient à la fin.
      if (plan.type === 'grammaire' || plan.file[position].genre === 'question') setPlan({ ...plan, file: apresReponse(plan.file, position, !juste) })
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
    sortir(retour)
  }

  if (fini && plan.type === 'test' && !questionsTest(complet).length) {
    const premiere = conseiller(complet)?.epreuve
    const activite = premiere && { vocabulaire: 'le vocabulaire et les kanji', grammaire: 'la grammaire et la lecture', ecoute: 'l’écoute' }[premiere]
    const commencer = () => {
      if (!premiere) return
      remplacer(adresseEpreuve(premiere))
      encore()
    }
    return (
      <PremiersPas pose="bravo">
        {/* Le tutoriel mène à une leçon : ne pas annoncer un autre exercice. */}
        <Depart activite={accueilGuide(guide.phase) ? undefined : activite} />
        <ResultatTest compact />
        {dejaSolide ? (
          <>
            <Remplace vers={adressePlacement('kanji', complet.niveauVise)} data-role="action-principale" className="encore"><Confettis />Continuer <Fleche /></Remplace>
            {/* Pendant le tutoriel, un seul chemin : « Quitter » attend sur l'écran suivant. */}
            {!accueilGuide(guide.phase) && <Sortie direct vers="#/aujourdhui">Plus tard</Sortie>}
          </>
        ) : accueilGuide(guide.phase) ? (
          <Sortie direct vers="#/aujourdhui" data-role="action-principale" className="encore"><Confettis />Continuer <Fleche /></Sortie>
        ) : (
          <>
            {premiere && <button type="button" data-role="action-principale" className="encore" onClick={commencer}><Confettis />Commencer</button>}
            <Sortie direct vers="#/aujourdhui">Accueil</Sortie>
          </>
        )}
        <EtatCompte />
      </PremiersPas>
    )
  }
  if (fini) {
    return (
      <>
        <h1>Bloc terminé</h1>
        <p data-role="bilan">
          {plan.type === 'tri'
            ? `Déjà connu : ${bilan.reussies}. À apprendre : ${bilan.reponses - bilan.reussies}.`
            : `${pluriel(bilan.reussies, 'réponse réussie', 'réponses réussies')} sur ${bilan.reponses}.`}
        </p>
        {plan.type === 'test' ? <ResultatTest /> : <LeconsUtiles bloc={plan.id} />}
        <button type="button" data-role="action-principale" className="encore" onClick={encore}><Confettis />Encore un</button>{' '}
        <Sortie vers={retour}>Retour</Sortie>
        <EtatCompte />
      </>
    )
  }

  const e = plan.file[position]
  const question = estQuestion(e.cle) ? questionsParId.get(idQuestion(e.cle)) : undefined
  const valider = (juste: boolean) => enregistrer(juste, effets(plan.type, question!, juste))
  /** Une question sur une carte : c'est la réponse qui la note, jamais la personne. */
  const noter = (juste: boolean) => enregistrer(juste, [{ element: e.cle, resultat: e.genre === 'tri' ? (juste ? 'connu' : 'a_apprendre') : juste ? 'su' : 'rate' }])
  const test = { noter, continuer: () => void continuer() }
  return (
    <article data-role="carte" data-genre={e.genre} data-type={plan.type}>
      <header>
        <h1>{NOMS_BLOCS[plan.type]}</h1>
        {plan.type !== 'test' && <AideExercice key={position} element={e} question={question} />}
        <label><Nombre valeur={position + 1} /> / {plan.file.length} <progress max={plan.file.length} value={position} /></label>{' '}
        <button type="button" data-role="arreter" onClick={arreter}>Quitter</button>
      </header>
      {question
        ? <CarteQuestion key={position} question={question} test={plan.type === 'test'} valider={valider}
            continuer={() => void continuer()} passer={() => void continuer()} />
        : e.genre === 'voir'
          ? estGrammaire(e.cle)
            ? <VoirGrammaire key={position} point={grammaireParId.get(e.cle.slice(5))!} {...test} />
            : <VoirMot key={position} mot={motsParId.get(motDe(e.cle))!} {...test} />
          : estGrammaire(e.cle)
            ? <TestGrammaire key={position} point={grammaireParId.get(e.cle.slice(5))!} {...test} />
            : <TestMot key={position} mot={motsParId.get(motDe(e.cle))!} oreille={estEcoute(e.cle)} indice={cartes.get(e.cle)?.difficile} {...test} />}
      {e.genre === 'voir' && <ToucheContinuer key={position} continuer={test.continuer} />}
      {erreur && <p role="alert">{erreur}</p>}
    </article>
  )
}

/** Règles ratées pendant l'exercice, avec leur leçon : trois au plus, les plus faciles. Les autres attendent dans Leçons. */
function LeconsUtiles({ bloc }: { bloc: string }) {
  const { grammaireParId } = useApplication()
  const { journal } = useProgression()
  const { contenu } = useGrammaire()
  const ratees = contenu ? reglesDuBloc(contenu.lecons, journal, bloc).slice(0, 3) : []
  if (!ratees.length) return null
  return (
    <ul className="lecons-utiles" aria-label="Leçons à voir">
      {ratees.map(({ lecon, regle }) => (
        <li key={regle}><Remplace vers={`#/lecon/${lecon.id}`}><span lang="ja"><Japonais>{grammaireParId.get(regle)!.titre}</Japonais></span><span>Voir la leçon <Fleche /></span></Remplace></li>
      ))}
    </ul>
  )
}

function VoirMot({ mot, continuer }: { mot: Mot; continuer: () => void }) {
  return (
    <>
      <FicheMot mot={mot} />
      <div data-role="reponses"><button type="button" data-role="action-principale" onClick={continuer}>Suivant</button></div>
      <Signaler fiche cle={cleLire(mot.id)} />
    </>
  )
}
