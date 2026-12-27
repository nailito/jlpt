import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Carte } from '../logique/cartes'
import { cleLecon, composerQuiz, etatsLecons, marquerSues, prochaineLecon, type Lecon, type QuestionLecon } from '../logique/lecons'
import { composerExercices, marquerSueGrammaire, type Exercice, type LeconGrammaire } from '../logique/lecons-grammaire'
import type { Niveau } from '../logique/niveaux'
import { adressePlacement, leconsAPlacer, placementUtile, placerGrammaire, placerKanji } from '../logique/placement'
import { resultatTest } from '../logique/questions'
import type { Entree } from '../logique/types'
import { pluriel, useAcquis, useApplication, useProgression, useVise } from './contexte'
import { Avancement, QuestionQuiz } from './Etapes'
import { UnExercice } from './EtapesGrammaire'
import { Remplace, Sortie, useTitre } from './navigation'
import { ADRESSES, useAdresse, useGrammaire, useLecons, type Sorte } from './useLecons'

const TITRE = 'Ce qu’il te manque'

/** #/lecon/placement/kanji/5, à la fin d'un bon test de niveau ou depuis les Leçons : une ou deux questions par leçon, pour ne garder que celles à faire. */
export function Placement() {
  const [, , sorte, n] = useAdresse()
  const niveau = ([5, 4, 3] as const).find((x) => String(x) === n) ?? 5
  useTitre(TITRE)
  return sorte === 'grammaire' ? <DeGrammaire key={`g${niveau}`} niveau={niveau} /> : <DeKanji key={`k${niveau}`} niveau={niveau} />
}

function DeKanji({ niveau }: { niveau: Niveau }) {
  const { motsParId, questions } = useApplication()
  const { journal } = useProgression()
  const vise = useVise()
  const { contenu, erreur, reessayer } = useLecons()
  const grammaire = useGrammaire().contenu
  const ensuite = !!grammaire && placementUtile('grammaire', niveau, resultatTest(questions, journal, vise)) && leconsAPlacer(grammaire.lecons, journal, niveau).length > 0
  if (!contenu) return <Attente erreur={erreur} reessayer={reessayer} />
  return (
    <Placer<Lecon, QuestionLecon> sorte="kanji" niveau={niveau} lecons={contenu.lecons} ensuite={ensuite ? adressePlacement('grammaire', niveau) : undefined}
      composer={(l) => placerKanji(composerQuiz(l, contenu.lecons, motsParId, vise))}
      sues={(l, cartes, bloc) => marquerSues([l], cartes, bloc)}
      vue={(q, { noter, continuer }) => <QuestionQuiz rapide question={q} niveau={niveau} repondu={(juste) => void noter(juste)} continuer={continuer} />} />
  )
}

function DeGrammaire({ niveau }: { niveau: Niveau }) {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const { contenu, erreur, reessayer } = useGrammaire()
  if (!contenu) return <Attente erreur={erreur} reessayer={reessayer} />
  return (
    <Placer<LeconGrammaire, Exercice> sorte="grammaire" niveau={niveau} lecons={contenu.lecons}
      composer={(l) => placerGrammaire(composerExercices(l, questions, journal))}
      sues={marquerSueGrammaire}
      vue={(e, commandes) => <UnExercice exercice={e} contenu={contenu} {...commandes} />} />
  )
}

function Attente({ erreur, reessayer }: { erreur: boolean; reessayer: () => void }) {
  if (!erreur) return <p role="status">Chargement…</p>
  return <><h1>{TITRE}</h1><p role="alert">Les leçons n’ont pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
}

type Ajout = Omit<Entree, 'id' | 'appareil' | 'date'>
interface Commandes { noter: (juste: boolean) => Promise<boolean>; continuer: () => void }
interface Proprietes<L, Q> {
  sorte: Sorte
  niveau: Niveau
  lecons: L[]
  /** Après les kanji, la grammaire. */
  ensuite?: string
  composer: (l: L) => Q[]
  /** Ce qu'une leçon déjà sue ajoute au journal. */
  sues: (l: L, cartes: Map<string, Carte>, bloc: string) => Ajout[]
  vue: (q: Q, commandes: Commandes) => ReactNode
}

function Placer<L extends { id: string; niveau: Niveau }, Q>({ sorte, niveau, lecons, ensuite, composer, sues, vue }: Proprietes<L, Q>) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal, cartes } = useProgression()
  const acquis = useAcquis()
  const [file] = useState(() => leconsAPlacer(lecons, journal, niveau).map((lecon) => ({ lecon, questions: composer(lecon) })).filter((x) => x.questions.length > 0))
  const [bloc] = useState(() => crypto.randomUUID())
  const [{ rang, numero }, setPlace] = useState({ rang: 0, numero: 0 })
  const [erreur, setErreur] = useState(false)
  /** La leçon affichée a son résultat : la suite est la leçon suivante. */
  const decidee = useRef(false)
  /** Pas encore dans le journal. Un échec sera réessayé à la réponse suivante. */
  const attente = useRef<Ajout[]>([])
  const adresse = ADRESSES[sorte]

  // Chaque leçon est enregistrée dès sa réponse : quitter ne perd rien.
  useEffect(() => () => void synchroniserMaintenant(), [])

  const enregistrer = async (...ajouts: Ajout[]) => {
    const lot = [...attente.current, ...ajouts]
    attente.current = []
    try {
      if (lot.length) await progression.ajouter(...lot)
      setErreur(false)
    } catch {
      attente.current = [...lot, ...attente.current]
      setErreur(true)
    }
  }
  const alerte = erreur && <p role="alert">Le résultat n’a pas été enregistré. <button type="button" className="lien" onClick={() => void enregistrer()}>Réessayer</button></p>

  if (rang >= file.length) {
    const prochaine = prochaineLecon(lecons, journal, acquis)
    const etats = etatsLecons(journal), duNiveau = lecons.filter((l) => l.niveau === niveau)
    const reste = duNiveau.filter((l) => !etats.has(l.id)).length
    return (
      <div className="lecon" data-lecon="en-cours">
        <h1>{file.length ? 'C’est vérifié' : 'Rien à vérifier'}</h1>
        <p>{reste === 0 ? `Plus aucune leçon de ${sorte} N${niveau} à faire.` : `${pluriel(reste, 'leçon', 'leçons')} de ${sorte} à faire sur les ${duNiveau.length} du N${niveau}.`}</p>
        {alerte}
        <div className="commandes">
          <Sortie direct className="secondaire" vers={adresse}>Toutes les leçons</Sortie>
          {ensuite ? <Remplace data-role="action-principale" vers={ensuite}>Continuer avec la grammaire</Remplace>
            : prochaine && <Remplace data-role="action-principale" vers={`#/lecon/${prochaine.id}/suivre`}>{reste > 0 ? 'Première leçon à faire' : 'Leçon suivante'}</Remplace>}
        </div>
      </div>
    )
  }

  const { lecon, questions } = file[rang]
  const noter = async (juste: boolean) => {
    decidee.current = !juste || numero + 1 >= questions.length
    if (!decidee.current) return true
    await enregistrer(...(juste ? sues(lecon, cartes, bloc)
      : [{ bloc, typeBloc: sorte === 'kanji' ? 'nouveaux' as const : 'grammaire' as const, element: cleLecon(lecon.id), resultat: 'a_apprendre' as const, duree: 0 }]))
    return true
  }
  const continuer = () => {
    setPlace(decidee.current ? { rang: rang + 1, numero: 0 } : { rang, numero: numero + 1 })
    decidee.current = false
    window.scrollTo(0, 0)
  }
  return (
    <div className="lecon" data-lecon="en-cours" data-etape={sorte === 'kanji' ? 'quiz' : 'exercices'}>
      <header className="entete-lecon">
        <h1>{TITRE}</h1>
        <Sortie vers={adresse}>Quitter</Sortie>
      </header>
      <Avancement rang={rang} total={file.length} nom="Leçon" fait={rang + numero / questions.length} />
      <Fragment key={`${rang}-${numero}`}>{vue(questions[numero], { noter, continuer })}</Fragment>
      {alerte}
    </div>
  )
}
