import { lazy, Suspense, useLayoutEffect, useState, type ReactNode } from 'react'
import { cleGrammaire, cleLire, type Carte } from '../logique/cartes'
import { prochaineGrammaire } from '../logique/lecon-ratee'
import { cleLecon, composerCartes, etatsLecons, marquerSues, prochaineLecon, type Lecon as TLecon } from '../logique/lecons'
import { apresLecon } from '../logique/guide'
import { aParcours } from '../logique/parcours/catalogue'
import { migrerPlaceGrammaire, PARCOURS_GRAMMAIRE, repere, type Place } from '../logique/reprise'
import { estLeconGrammaire, marquerSueGrammaire, type ContenuGrammaire, type LeconGrammaire } from '../logique/lecons-grammaire'
import type { Entree, Mot, PointGrammaire, TypeBloc } from '../logique/types'
import { pluriel, useAcquis, useApplication, useProgression } from './contexte'
import { Ecriture } from './Ecriture'
import { Decouvrir, Ecrire, Flashcards, Lectures, MotsLecon, Quiz, type Position, type Reprise } from './Etapes'
import { EtapeDialogue, EtapeMots, EtapeRegles, Exercices } from './EtapesGrammaire'
import { Guide, GuideBravo } from './Guide'
import { Remplace, sortirVers, Sortie, useQuitter, useRetour, useTitre } from './navigation'
import { Placement } from './Placement'
import { Quitter } from './Quitter'
import { TouteLaRegle } from './Regle'
import { Japonais } from './Texte'
import { ADRESSES, ecrirePlace, lireToutesPlaces, useAdresse, useGrammaire, useLecons, type ContenuLecons, type Sorte } from './useLecons'

const MaJournee = lazy(() => import('./journee/MaJournee'))

/** Temps compté au plus pour une carte : au-delà, l'écran a été laissé ouvert. */
const DUREE_MAX = 60_000

/** Fautes permises au test d'une leçon pour la compter « Déjà su ». Le nombre est aussi écrit dans Presentation. */
const FAUTES_PERMISES = 1

/** Ce qu'une étape reçoit : la suite, et de quoi enregistrer quand la leçon est suivie. */
interface Pas extends Reprise {
  suite: () => void
  /** Fin de la dernière étape, avec les bonnes réponses du premier coup. */
  finir: (justes: number, total: number) => void
  position?: Position
  noter?: (element: string, typeBloc: TypeBloc, su: boolean, duree: number) => Promise<void>
}

/** Une leçon, de kanji ou de grammaire. La dernière étape sert aussi de test. */
interface Cours {
  sorte: Sorte
  id: string
  niveau: number
  titre: string
  compte: string
  typeBloc: TypeBloc
  etapes: { cle: string; nom: string }[]
  /** Étapes à refaire seules. */
  libres: string[]
  /** Ordre actuel des étapes, et comment relire une place gardée avec l'ancien. */
  parcours?: number
  migrer?: (place: Place) => Place
  apercu: ReactNode
  appris: ReactNode
  etape: (cle: string, pas: Pas) => ReactNode
  sues: (cartes: Map<string, Carte>, bloc: string) => Omit<Entree, 'id' | 'appareil' | 'date'>[]
  prochaine: (journal: Entree[], acquis?: 5 | 4) => { id: string } | null
}

const noterMot = ({ noter }: Pas) => noter && ((mot: Mot, su: boolean, duree: number) => noter(cleLire(mot.id), 'nouveaux', su, duree))

function coursKanji(lecon: TLecon, contenu: ContenuLecons, motsParId: Map<string, Mot>): Cours {
  return {
    sorte: 'kanji', id: lecon.id, niveau: lecon.niveau, titre: lecon.titre, typeBloc: 'nouveaux',
    compte: pluriel(lecon.kanji.length, 'kanji', 'kanji'),
    etapes: [{ cle: 'decouvrir', nom: 'Découvrir' }, { cle: 'ecrire', nom: 'Écrire' }, { cle: 'cartes', nom: 'Flashcards' }, { cle: 'quiz', nom: 'Mini-quiz' }],
    libres: ['ecrire', 'cartes', 'quiz'],
    apercu: (
      <ul className="fiches">
        {lecon.kanji.map((k) => (
          <li key={k.kanji}>
            <span className="grand" lang="ja">{k.kanji}</span>
            <div><p className="sens">{k.sens}</p><Lectures fiche={k} /><MotsLecon ids={k.mots} /></div>
          </li>
        ))}
      </ul>
    ),
    appris: <p className="kanji-appris" lang="ja">{lecon.kanji.map((k) => k.kanji).join(' ')}</p>,
    etape: (cle, pas) => {
      const { suite, position, place, garder } = pas, p = { lecon, contenu, suite, position, place, garder }
      if (cle === 'decouvrir') return <Decouvrir {...p} />
      if (cle === 'ecrire') return <Ecrire {...p} />
      if (cle === 'cartes') return <Flashcards composer={() => composerCartes(lecon, motsParId)} lecons={contenu.lecons} niveau={lecon.niveau} kanji={lecon.kanji} suite={suite} position={position} place={place} garder={garder} noter={noterMot(pas)} />
      return <Quiz {...p} suite={pas.finir} />
    },
    sues: (cartes, bloc) => marquerSues([lecon], cartes, bloc),
    prochaine: (journal, acquis) => prochaineLecon(contenu.lecons, journal, acquis),
  }
}

function coursGrammaire(lecon: LeconGrammaire, contenu: ContenuGrammaire, grammaireParId: Map<string, PointGrammaire>): Cours {
  const points = lecon.regles.map((id) => grammaireParId.get(id)!)
  return {
    sorte: 'grammaire', id: lecon.id, niveau: lecon.niveau, titre: lecon.titre, typeBloc: 'grammaire',
    compte: pluriel(points.length, 'règle', 'règles'),
    etapes: [{ cle: 'dialogue', nom: 'Dialogue' }, { cle: 'mots', nom: 'Mots utiles' }, { cle: 'regles', nom: 'Règles' }, { cle: 'exercices', nom: 'Exercices' }],
    libres: ['dialogue', 'mots', 'regles', 'exercices'],
    parcours: PARCOURS_GRAMMAIRE,
    migrer: migrerPlaceGrammaire,
    apercu: (
      <>
        <p>{lecon.situation}</p>
        <ul className="fiches-regles">
          {points.map((p) => <li key={p.id}><p className="titre-regle" lang="ja"><Japonais>{p.titre}</Japonais></p><p>{p.sens}</p><TouteLaRegle id={p.id} /></li>)}
        </ul>
      </>
    ),
    appris: <p className="regles-apprises" lang="ja">{points.map((p) => <span key={p.id}><Japonais>{p.titre}</Japonais></span>)}</p>,
    etape: (cle, pas) => {
      const { suite, position, place, garder, noter } = pas, p = { lecon, contenu, suite, position, place, garder }
      const noterRegle = noter && ((regle: string, su: boolean, duree: number) => noter(cleGrammaire(regle), 'grammaire', su, duree))
      if (cle === 'dialogue') return <EtapeDialogue {...p} />
      if (cle === 'regles') return <EtapeRegles {...p} noter={noterRegle} />
      if (cle === 'mots') return <EtapeMots {...p} noter={noterMot(pas)} />
      return <Exercices {...p} suite={pas.finir} noter={noterRegle} />
    },
    sues: (cartes, bloc) => marquerSueGrammaire(lecon, cartes, bloc),
    prochaine: (journal, acquis) => prochaineGrammaire(contenu.lecons, journal, acquis),
  }
}

/** #/lecon/placement/kanji/5 : voir Placement. #/lecon/n5-1 : présentation. /suivre : la leçon entière. /test : pour sauter une leçon déjà sue. /quiz : une étape seule. */
export function Lecon() {
  const [, id = ''] = useAdresse()
  if (id === 'placement') return <Placement />
  return estLeconGrammaire(id) ? <LeconDeGrammaire id={id} /> : <Ecriture mode="lu"><LeconDeKanji id={id} /></Ecriture>
}

function LeconDeKanji({ id }: { id: string }) {
  const { motsParId } = useApplication()
  const charge = useLecons()
  const lecon = charge.contenu?.lecons.find((l) => l.id === id)
  return <Page {...charge} pret={!!charge.contenu} cours={lecon && coursKanji(lecon, charge.contenu!, motsParId)} />
}

function LeconDeGrammaire({ id }: { id: string }) {
  const [, , action, debut] = useAdresse()
  const { grammaireParId } = useApplication()
  const charge = useGrammaire()
  const lecon = charge.contenu?.lecons.find((l) => l.id === id)
  if (lecon && action !== 'test' && aParcours(lecon.id)) {
    return <Suspense fallback={<p role="status">Chargement…</p>}>
      <MaJournee key={[lecon.id, action, debut].join('/')} lecon={lecon} lecons={charge.contenu!.lecons} action={action} debut={debut} />
    </Suspense>
  }
  return <Page {...charge} pret={!!charge.contenu} cours={lecon && coursGrammaire(lecon, charge.contenu!, grammaireParId)} />
}

function Page({ erreur, pret, reessayer, cours }: { erreur: boolean; pret: boolean; reessayer: () => void; cours?: Cours }) {
  const [, , action] = useAdresse()
  useTitre(cours?.titre ?? 'Leçon')
  if (erreur) return <><h1>Leçon</h1><p role="alert">La leçon n’a pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!pret) return <p role="status">Chargement…</p>
  if (!cours) return <><h1>Leçon introuvable</h1><a href="#/lecons">Toutes les leçons</a></>
  if (action === 'suivre') return <Suivre key={cours.id} cours={cours} />
  if (action === 'test') return <Tester key={cours.id} cours={cours} />
  if (cours.etapes.some((e) => e.cle === action)) return <Libre key={`${cours.id}-${action}`} cours={cours} etape={action} />
  return <Presentation key={cours.id} cours={cours} />
}

function lirePlace(cours: Cours, repartirDe?: string): Place | undefined {
  const place = lireToutesPlaces(repartirDe)[cours.id]
  return place && (cours.migrer?.(place) ?? place)
}

const nomEtape = (cours: Cours, cle: string) => cours.etapes.find((e) => e.cle === cle)!.nom

function Presentation({ cours }: { cours: Cours }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal, reglages } = useProgression()
  const etat = etatsLecons(journal).get(cours.id)
  const place = lirePlace(cours, reglages.repartirDe)
  const reprise = place && cours.etapes[place.etape]
  const [erreur, setErreur] = useState(false)
  const reactiver = async () => {
    try {
      await progression.ajouter({ bloc: crypto.randomUUID(), typeBloc: cours.typeBloc, element: cleLecon(cours.id), resultat: 'a_apprendre', duree: 0 })
      setErreur(false)
      void synchroniserMaintenant()
    } catch { setErreur(true) }
  }
  return (
    <div className="lecon">
      <Sortie direct className="retour" vers={ADRESSES[cours.sorte]}>Toutes les leçons</Sortie>
      <h1>{cours.titre}</h1>
      <p className="compteur">N{cours.niveau} · {cours.compte}{etat && <> · <strong>{etat === 'faite' ? 'Leçon faite' : 'Déjà su'}</strong></>}</p>
      <div className="commandes">
        <a data-role="action-principale" data-guide-cible="commencer" href={`#/lecon/${cours.id}/suivre`}>{reprise ? `Reprendre : ${[reprise.nom, repere(reprise.cle, place.detail)].filter(Boolean).join(', ')}` : etat ? 'Refaire la leçon' : 'Commencer la leçon'}</a>
      </div>
      {reprise && <a className="lien" href={`#/lecon/${cours.id}/suivre`} onClick={() => ecrirePlace(cours.id, null)}>Recommencer au début</a>}
      {!etat && (
        <>
          <div className="commandes"><a className="secondaire" href={`#/lecon/${cours.id}/test`}>Passer le test</a></div>
          <p>Une faute permise. Réussi, la leçon est notée «&nbsp;Déjà su&nbsp;».</p>
        </>
      )}
      {cours.apercu}
      <h2>S’entraîner librement</h2>
      <p>Sans enregistrement</p>
      <div className="commandes">
        {cours.libres.map((e) => <a key={e} className="secondaire" href={`#/lecon/${cours.id}/${e}`}>{nomEtape(cours, e)}</a>)}
      </div>
      {etat === 'sue' && <button type="button" className="lien" onClick={() => void reactiver()}>Réactiver la leçon</button>}
      {erreur && <p role="alert">Le changement n’a pas été enregistré. Réessaie.</p>}
      <Guide lieu="lecon" />
    </div>
  )
}

/** `parent` : où mène « Quitter » quand la page s'est ouverte directement ici. */
function EnCours({ cours, etape, parent = `#/lecon/${cours.id}`, demander, children }: { cours: Cours; etape: string; parent?: string; demander?: () => void; children: ReactNode }) {
  return (
    <div className="lecon" data-lecon="en-cours" data-etape={etape}>
      <header className="entete-lecon">
        <h1>{nomEtape(cours, etape)}</h1>
        <Sortie vers={parent} demander={demander}>Quitter</Sortie>
      </header>
      {children}
    </div>
  )
}

function Libre({ cours, etape }: { cours: Cours; etape: string }) {
  const [tour, setTour] = useState(0)
  const [fini, setFini] = useState('')
  if (fini) {
    return (
      <div className="lecon" data-lecon="en-cours">
        <h1>Terminé</h1>
        <p>{fini}</p>
        <div className="commandes">
          <button type="button" className="secondaire" onClick={() => { setTour(tour + 1); setFini('') }}>Encore une fois</button>
          <Sortie data-role="action-principale" vers={`#/lecon/${cours.id}`}>Retour</Sortie>
        </div>
      </div>
    )
  }
  return (
    <EnCours key={tour} cours={cours} etape={etape}>
      {cours.etape(etape, {
        suite: () => setFini(nomEtape(cours, etape)),
        finir: (j, t) => setFini(`${pluriel(j, 'bonne réponse', 'bonnes réponses')} du premier coup sur ${t}.`),
      })}
    </EnCours>
  )
}

/** La dernière étape sans la leçon : réussie, la leçon est « Déjà su ». */
function Tester({ cours }: { cours: Cours }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { cartes } = useProgression()
  const [bilan, setBilan] = useState<{ justes: number; total: number } | null>(null)
  const [erreur, setErreur] = useState(false)
  /** Avant la première réponse, quitter ne fait rien perdre. */
  const [repondu, setRepondu] = useState(false)
  const quitter = () => sortirVers(`#/lecon/${cours.id}`)
  const { ouvert, demander, rester } = useQuitter(repondu && !bilan, quitter)
  const finir = async (justes: number, total: number) => {
    setBilan({ justes, total })
    window.scrollTo(0, 0)
    if (total - justes > FAUTES_PERMISES) return
    try {
      await progression.ajouter(...cours.sues(cartes, crypto.randomUUID()))
      setErreur(false)
      void synchroniserMaintenant()
    } catch { setErreur(true) }
  }
  if (!bilan) {
    const derniere = cours.etapes.at(-1)!.cle
    return (
      <EnCours cours={cours} etape={derniere} demander={repondu ? demander : undefined}>
        {cours.etape(derniere, { suite: () => {}, finir: (j, t) => void finir(j, t), garder: (d) => { if ('rang' in d && d.rang) setRepondu(true) } })}
        {ouvert && <Quitter titre="Quitter le test ?" continuer="Continuer le test" rester={rester} quitter={quitter}><p>Tu recommenceras au début.</p></Quitter>}
      </EnCours>
    )
  }
  const reussi = bilan.total - bilan.justes <= FAUTES_PERMISES
  return (
    <div className="lecon" data-lecon="en-cours">
      <h1>{reussi ? 'Déjà su' : 'À apprendre'}</h1>
      <p>{pluriel(bilan.justes, 'bonne réponse', 'bonnes réponses')} du premier coup sur {bilan.total}.</p>
      {erreur && <p role="alert">Le résultat n’a pas été enregistré. <button type="button" className="lien" onClick={() => void finir(bilan.justes, bilan.total)}>Réessayer</button></p>}
      <div className="commandes">
        <Sortie direct className={reussi ? undefined : 'secondaire'} data-role={reussi ? 'action-principale' : undefined} vers={ADRESSES[cours.sorte]}>Toutes les leçons</Sortie>
        {!reussi && <Remplace data-role="action-principale" vers={`#/lecon/${cours.id}/suivre`}>Faire la leçon</Remplace>}
      </div>
    </div>
  )
}

function Suivre({ cours }: { cours: Cours }) {
  const { progression, synchroniserMaintenant, guide } = useApplication()
  const { journal, reglages } = useProgression()
  const acquis = useAcquis()
  const [depart] = useState(() => {
    const p = lirePlace(cours, reglages.repartirDe)
    return p && cours.etapes[p.etape] ? p : null
  })
  const [bloc] = useState(() => depart?.bloc ?? crypto.randomUUID())
  const [rang, setRang] = useState(depart?.etape ?? 0)
  /** Première leçon du guide, terminée et enregistrée. */
  const [bravo, setBravo] = useState(false)
  const [bilan, setBilan] = useState<{ justes: number; total: number } | null>(null)
  const [erreur, setErreur] = useState(false)
  const garder = (etape: number, detail?: unknown) => ecrirePlace(cours.id, { etape, date: new Date().toISOString(), bloc, detail, parcours: cours.parcours })
  // La liste propose la dernière leçon ouverte. Avant l'étape, qui garde ensuite sa propre place.
  useLayoutEffect(() => { if (depart) garder(depart.etape, depart.detail) }, [])
  // Une leçon finie ne se relance pas avec retour.
  useRetour(bilan !== null, () => sortirVers(ADRESSES[cours.sorte]))
  const suite = () => {
    garder(rang + 1)
    setRang(rang + 1)
    window.scrollTo(0, 0)
  }
  const finir = async (justes: number, total: number) => {
    try {
      await progression.ajouter({ bloc, typeBloc: cours.typeBloc, element: cleLecon(cours.id), resultat: 'termine', duree: 0 })
      ecrirePlace(cours.id, null)
      setErreur(false)
      if (apresLecon(guide.phase) !== guide.phase) {
        guide.changer(apresLecon(guide.phase))
        setBravo(true)
      }
    } catch { setErreur(true) }
    setBilan({ justes, total })
    window.scrollTo(0, 0)
    void synchroniserMaintenant()
  }
  if (bilan) {
    const prochaine = cours.prochaine(journal, acquis)
    return (
      <div className="lecon" data-lecon="en-cours">
        <h1>Leçon terminée</h1>
        {cours.appris}
        <p data-guide-cible="bravo">{pluriel(bilan.justes, 'bonne réponse', 'bonnes réponses')} du premier coup sur {bilan.total}.</p>
        {erreur && <p role="alert">La fin de la leçon n’a pas été enregistrée. <button type="button" className="lien" onClick={() => void finir(bilan.justes, bilan.total)}>Réessayer</button></p>}
        <div className="commandes">
          {prochaine && <Remplace className="secondaire" vers={`#/lecon/${prochaine.id}/suivre`}>Leçon suivante</Remplace>}
          <Sortie direct data-role="action-principale" vers={ADRESSES[cours.sorte]}>Toutes les leçons</Sortie>
        </div>
        {bravo && <GuideBravo />}
      </div>
    )
  }
  const { cle, nom } = cours.etapes[rang]
  return (
    <EnCours key={cle} cours={cours} etape={cle} parent={ADRESSES[cours.sorte]}>
      {cours.etape(cle, {
        suite, finir: (j, t) => void finir(j, t), position: { rang, total: cours.etapes.length, nom },
        place: rang === depart?.etape ? depart.detail : undefined, garder: (detail) => garder(rang, detail),
        noter: (element, typeBloc, su, duree) => progression.ajouter({ bloc, typeBloc, element, resultat: su ? 'su' : 'rate', duree: Math.min(duree, DUREE_MAX) }),
      })}
    </EnCours>
  )
}
