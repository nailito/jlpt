import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { alternerRappels, apresReponse, choisirBloc, composerBloc, dureeMax, type Contexte, type Element } from '../logique/blocs'
import { cleLire, estEcoute, estGrammaire, motDe } from '../logique/cartes'
import { adresseEpreuve, conseiller, contexteEpreuve, epreuveDuHash, NOMS_EPREUVES } from '../logique/epreuves'
import { accueilGuide } from '../logique/guide'
import { adressePlacement } from '../logique/placement'
import { reglesDuBloc } from '../logique/lecon-ratee'
import { sansEcoute, seFaitALOreille } from '../logique/pauseEcoute'
import { ADRESSE_TEST, CAUSES, cleEcrit, cleSaisie, composerSerie, effets, estQuestion, idQuestion, testFini, type Ecrit } from '../logique/questions'
import type { Mot, PointGrammaire, Resultat, TypeBloc } from '../logique/types'
import { AideExercice } from './AideExercice'
import { NOMS_BLOCS } from './Aujourdhui'
import { VoirGrammaire } from './CarteGrammaire'
import { CarteDictee } from './CarteDictee'
import { CarteQuestion } from './CarteQuestion'
import { TestGrammaire, TestMot } from './CarteTri'
import { pluriel, useApplication, useContexteBloc, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { Ecriture } from './Ecriture'
import { FicheMot } from './FicheMot'
import { Signaler } from './Signaler'
import { Remplace, remplacer, sortir, Sortie, useTitre } from './navigation'
import { EcouteEnPause } from './PauseEcoute'
import { ToucheContinuer } from './reponse'
import { PremiersPas } from './PremiersPas'
import { Depart, ResultatTest, useDejaSolide } from './ResultatTest'
import { Produire } from './Produire'
import { Japonais } from './Texte'
import { Confettis, Fleche, Nombre } from './Transitions'
import { useGrammaire } from './useLecons'
import { heureDe } from './usePauseEcoute'
import { precharger, taire } from './voixMot'

/** Enchaîne les blocs. La clé remet tout à zéro à chaque nouveau bloc. */
export function Bloc() {
  const [numero, setNumero] = useState(0)
  return <UnBloc key={numero} encore={() => setNumero((n) => n + 1)} />
}

function UnBloc({ encore }: { encore: () => void }) {
  const complet = useContexteBloc()
  const [plan, setPlan] = useState<{ id: string; type: TypeBloc; file: Element[] } | null>(null)
  const { progression, motsParId, grammaireParId, questionsParId, synchroniserMaintenant, guide, pauseEcoute } = useApplication()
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
  const composer = (type: TypeBloc | null, c: Contexte) => (cause ? composerSerie(cause, c) : type ? composerBloc(type, c) : [])
  /** Il ne reste que de l'écoute, en pause : on attend un geste pour la reprendre. */
  const [attente, setAttente] = useState(() => {
    const avec = { ...contexte, son: true, audio: true }
    return !!pauseEcoute.fin && !composer(suivant, contexte).length && composer(suivant ?? choisirBloc(avec), avec).length > 0
  })
  /** La question affichée juste après avoir passé l'écoute. */
  const [passee, setPassee] = useState<string | null>(null)
  const commencer = () => {
    if (!suivant || attente) return
    const file = composer(suivant, contexte)
    if (!file.length) return
    debut.current = Date.now()
    setPosition(0)
    setPlan({ id: crypto.randomUUID(), type: suivant, file })
  }
  // Le contenu est figé au départ : la voix ou une synchronisation qui arrive ensuite ne change pas un bloc commencé.
  useEffect(() => { if (!plan) commencer() }, [suivant, attente])
  // Un bloc commencé avec du réseau se finit sans : tous ses mots sont chargés au départ.
  useEffect(() => { if (plan) precharger(plan.file.flatMap((e) => motsParId.get(motDe(e.cle)) ?? [])) }, [plan?.id])

  if (attente) {
    const titre = epreuve ? NOMS_EPREUVES[epreuve] : toutLeTest ? NOMS_BLOCS.test : NOMS_BLOCS.ecoute
    return <EcouteEnPause titre={titre} retour={retour} encore={encore} reprendre={() => { pauseEcoute.finir(); setAttente(false) }} />
  }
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

  /** Rien n'est noté : ces questions reviendront telles quelles. */
  const passerEcoute = () => {
    if (occupe.current) return
    taire()
    pauseEcoute.lancer()
    void synchroniserMaintenant()
    const file = plan.type === 'test'
      ? [...plan.file.slice(0, position), ...composerBloc('test', { ...contexte, son: false, audio: false })]
      : sansEcoute(plan.file, position, questionsParId)
    if (position < file.length) {
      setPlan({ ...plan, file })
      setPassee(file[position].cle)
      debut.current = Date.now()
    } else if (plan.file.slice(0, position).some((x) => !seFaitALOreille(x, questionsParId))) {
      // Tout le reste est fait : le bloc compte.
      occupe.current = true
      avancer(file).then(() => setErreur(''), () => setErreur('La fin du bloc n’a pas été enregistrée. Réessaie.')).finally(() => { occupe.current = false })
    } else {
      setPlan(null)
      setAttente(true)
    }
  }

  const arreter = () => {
    void synchroniserMaintenant()
    sortir(retour)
  }

  if (fini && plan.type === 'test' && testFini(complet)) {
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
        {toutLeTest && pauseEcoute.fin
          ? <p>Il reste l’écoute, en pause jusqu’à {heureDe(pauseEcoute.fin)}.</p>
          : <><button type="button" data-role="action-principale" className="encore" onClick={encore}><Confettis />Encore un</button>{' '}</>}
        <Sortie vers={retour}>Retour</Sortie>
        <EtatCompte />
      </>
    )
  }

  const e = plan.file[position]
  const question = estQuestion(e.cle) ? questionsParId.get(idQuestion(e.cle)) : undefined
  const niveau = (question ?? (estGrammaire(e.cle) ? grammaireParId.get(e.cle.slice(5)) : motsParId.get(motDe(e.cle))))!.niveau
  const idMot = question ? question.lien?.replace(/^mot:/, '') : motDe(e.cle)
  /** Une lecture écrite se note aussi à part : la carte ne dit pas si c'est la lecture ou le sens qui manque. */
  const trace = (lecture?: boolean) => (lecture === undefined ? [] : [{ element: cleSaisie(idMot!), resultat: lecture ? 'juste' as const : 'faux' as const }])
  const aEcrire = !!idMot && complet.lectures?.get(idMot)?.aEcrire
  const valider = (juste: boolean, lecture?: boolean) => enregistrer(juste, [...effets(plan.type, question!, juste), ...trace(lecture)])
  /** Une question sur une carte : c'est la réponse qui la note, jamais la personne. */
  const noter = (juste: boolean, lecture?: boolean) => enregistrer(juste, [{ element: e.cle, resultat: e.genre === 'tri' ? (juste ? 'connu' : 'a_apprendre') : juste ? 'su' : 'rate' }, ...trace(lecture)])
  /** Une phrase écrite se note aussi à part : aux niveaux N5 et N4, ratée, elle sera redemandée autrement un autre jour. */
  const noterEcrit = (phrase: Ecrit) => (juste: boolean) => enregistrer(juste, [
    ...(alternerRappels(niveau) ? [{ element: cleEcrit(phrase, e.cle.slice(5)), resultat: juste ? 'juste' as const : 'faux' as const }] : []),
    { element: e.cle, resultat: juste ? 'su' : 'rate' },
  ])
  /** Une question retirée laisse sa place à la suivante : la position ne suffit pas à les distinguer. */
  const vue = `${position} ${e.cle}`
  const test = { noter, continuer: () => void continuer() }
  return (
    <article data-role="carte" data-genre={e.genre} data-type={plan.type}>
      <header>
        <h1>{NOMS_BLOCS[plan.type]}</h1>
        {plan.type !== 'test' && !e.rappel && <AideExercice key={vue} element={e} question={question} />}
        <label><Nombre valeur={position + 1} /> / {plan.file.length} <progress max={plan.file.length} value={position} /></label>{' '}
        <button type="button" data-role="arreter" onClick={arreter}>Quitter</button>
      </header>
      {passee === e.cle && pauseEcoute.fin && <p role="status" className="avis-pause">Écoute en pause jusqu’à {heureDe(pauseEcoute.fin)}</p>}
      {e.genre !== 'voir' && <p className="niveau-question"><span className="masque">Niveau </span>N{niveau}</p>}
      {question
        ? question.morceaux ? <CarteDictee key={vue} question={question} valider={valider} continuer={() => void continuer()} passerEcoute={passerEcoute} />
          : <CarteQuestion key={vue} question={question} test={plan.type === 'test'} aEcrire={aEcrire} valider={valider}
            continuer={() => void continuer()} passer={() => void continuer()} passerEcoute={passerEcoute} />
        : e.genre === 'voir'
          ? estGrammaire(e.cle)
            ? <VoirGrammaire key={vue} point={grammaireParId.get(e.cle.slice(5))!} {...test} />
            : <VoirMot key={vue} mot={motsParId.get(motDe(e.cle))!} {...test} />
          : e.rappel
            ? <RappelGrammaire key={vue} contexte={complet} point={grammaireParId.get(e.cle.slice(5))!} phrase={e.rappel} {...test} noterEcrit={noterEcrit(e.rappel)} />
            : estGrammaire(e.cle)
              ? <QcmGrammaire key={vue} revision={plan.type === 'revisions' ? complet : undefined} point={grammaireParId.get(e.cle.slice(5))!} {...test} />
              : <TestMot key={vue} mot={motsParId.get(motDe(e.cle))!} oreille={estEcoute(e.cle)} indice={cartes.get(e.cle)?.difficile} aEcrire={aEcrire} passerEcoute={passerEcoute} {...test} />}
      {e.genre === 'voir' && <ToucheContinuer key={`touche ${vue}`} continuer={test.continuer} />}
      {erreur && <p role="alert">{erreur}</p>}
    </article>
  )
}

interface QuestionGrammaire {
  point: PointGrammaire
  noter: (juste: boolean) => Promise<boolean>
  continuer: () => void
}

// Si le module est indisponible hors ligne, garder le tirage ordinaire.
const RevisionGrammaire = lazy(() => import('./RevisionGrammaire').catch(() => ({
  default: ({ point, noter, continuer }: QuestionGrammaire & { contexte: Contexte }) =>
    <TestGrammaire point={point} noter={noter} continuer={continuer} />,
})))

function QcmGrammaire({ revision, ...props }: QuestionGrammaire & { revision?: Contexte }) {
  if (!revision) return <TestGrammaire {...props} />
  return <Suspense fallback={<p role="status">Chargement…</p>}>
    <RevisionGrammaire contexte={revision} {...props} />
  </Suspense>
}

/** Une situation inédite à produire. Sans elle, la phrase à trou habituelle. */
function RappelGrammaire({ point, phrase, noterEcrit, contexte, ...commandes }: QuestionGrammaire & {
  contexte: Contexte; phrase: Ecrit; noterEcrit: (juste: boolean) => Promise<boolean>
}) {
  // Le contenu ne change plus une fois chargé ou en échec : l'exercice affiché reste le même jusqu'à la fin.
  const { contenu, erreur } = useGrammaire()
  if (!contenu && !erreur) return <p role="status">Chargement…</p>
  const exercice = contenu?.regles[point.id]?.[phrase]
  return exercice
    ? <Produire exercice={exercice} regle={point.id} cle={`${phrase}:${point.id}`} {...commandes} noter={noterEcrit} />
    : <QcmGrammaire revision={contexte} point={point} {...commandes} />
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
        <li key={regle}><Remplace vers={`#/lecon/${lecon.id}`}><span lang="ja"><Ecriture appui={false}><Japonais>{grammaireParId.get(regle)!.titre}</Japonais></Ecriture></span><span>Voir la leçon <Fleche /></span></Remplace></li>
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
