import { useState, type ReactNode } from 'react'
import { cleGrammaire, cleLire, type Carte } from '../logique/cartes'
import { cleLecon, composerCartes, etatsLecons, marquerSues, prochaineLecon, type Lecon as TLecon } from '../logique/lecons'
import { apresLecon } from '../logique/guide'
import { estLeconGrammaire, marquerSueGrammaire, type ContenuGrammaire, type LeconGrammaire } from '../logique/lecons-grammaire'
import type { Entree, Mot, PointGrammaire, TypeBloc } from '../logique/types'
import { pluriel, useAcquis, useApplication, useProgression } from './contexte'
import { Decouvrir, Ecrire, Flashcards, Lectures, MotsLecon, Quiz, type Position } from './Etapes'
import { EtapeDialogue, EtapeMots, EtapeRegles, Exercices } from './EtapesGrammaire'
import { Guide, GuideBravo } from './Guide'
import { TouteLaRegle } from './Regle'
import { Japonais } from './Texte'
import { ADRESSES, ecrireReprise, lireReprise, useAdresse, useGrammaire, useLecons, type ContenuLecons, type Sorte } from './useLecons'

/** Temps compté au plus pour une carte : au-delà, l'écran a été laissé ouvert. */
const DUREE_MAX = 60_000

/** Fautes permises au test d'une leçon pour la compter « Déjà su ». */
const FAUTES_PERMISES = 1

/** Ce qu'une étape reçoit : la suite, et de quoi enregistrer quand la leçon est suivie. */
interface Pas {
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
      const p = { lecon, contenu, suite: pas.suite, position: pas.position }
      if (cle === 'decouvrir') return <Decouvrir {...p} />
      if (cle === 'ecrire') return <Ecrire {...p} />
      if (cle === 'cartes') return <Flashcards composer={() => composerCartes(lecon, motsParId)} lecons={contenu.lecons} suite={pas.suite} position={pas.position} noter={noterMot(pas)} />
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
    etapes: [{ cle: 'dialogue', nom: 'Dialogue' }, { cle: 'regles', nom: 'Règles' }, { cle: 'mots', nom: 'Mots utiles' }, { cle: 'exercices', nom: 'Exercices' }],
    libres: ['dialogue', 'mots', 'exercices'],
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
      const p = { lecon, contenu, suite: pas.suite, position: pas.position }
      const { noter } = pas
      if (cle === 'dialogue') return <EtapeDialogue {...p} />
      if (cle === 'regles') return <EtapeRegles {...p} />
      if (cle === 'mots') return <EtapeMots {...p} noter={noterMot(pas)} />
      return <Exercices {...p} suite={pas.finir} noter={noter && ((regle, su, duree) => noter(cleGrammaire(regle), 'grammaire', su, duree))} />
    },
    sues: (cartes, bloc) => marquerSueGrammaire(lecon, cartes, bloc),
    prochaine: (journal, acquis) => prochaineLecon(contenu.lecons, journal, acquis),
  }
}

/** #/lecon/n5-1 : présentation. /suivre : la leçon entière. /test : pour sauter une leçon déjà sue. /quiz : une étape seule. */
export function Lecon() {
  const [, id = ''] = useAdresse()
  return estLeconGrammaire(id) ? <LeconDeGrammaire id={id} /> : <LeconDeKanji id={id} />
}

function LeconDeKanji({ id }: { id: string }) {
  const { motsParId } = useApplication()
  const charge = useLecons()
  const lecon = charge.contenu?.lecons.find((l) => l.id === id)
  return <Page {...charge} pret={!!charge.contenu} cours={lecon && coursKanji(lecon, charge.contenu!, motsParId)} />
}

function LeconDeGrammaire({ id }: { id: string }) {
  const { grammaireParId } = useApplication()
  const charge = useGrammaire()
  const lecon = charge.contenu?.lecons.find((l) => l.id === id)
  return <Page {...charge} pret={!!charge.contenu} cours={lecon && coursGrammaire(lecon, charge.contenu!, grammaireParId)} />
}

function Page({ erreur, pret, reessayer, cours }: { erreur: boolean; pret: boolean; reessayer: () => void; cours?: Cours }) {
  const [, , action] = useAdresse()
  if (erreur) return <><h1>Leçon</h1><p role="alert">La leçon n’a pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!pret) return <p role="status">Chargement…</p>
  if (!cours) return <><h1>Leçon introuvable</h1><a href="#/lecons">Toutes les leçons</a></>
  if (action === 'suivre') return <Suivre key={cours.id} cours={cours} />
  if (action === 'test') return <Tester key={cours.id} cours={cours} />
  if (cours.etapes.some((e) => e.cle === action)) return <Libre key={`${cours.id}-${action}`} cours={cours} etape={action} />
  return <Presentation key={cours.id} cours={cours} />
}

const nomEtape = (cours: Cours, cle: string) => cours.etapes.find((e) => e.cle === cle)!.nom

function Presentation({ cours }: { cours: Cours }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal } = useProgression()
  const etat = etatsLecons(journal).get(cours.id)
  const reprise = lireReprise(cours.sorte)
  const commencee = reprise?.id === cours.id && !etat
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
      <a className="retour" href={ADRESSES[cours.sorte]}>Toutes les leçons</a>
      <h1>{cours.titre}</h1>
      <p className="compteur">N{cours.niveau} · {cours.compte}{etat && <> · <strong>{etat === 'faite' ? 'Leçon faite' : 'Déjà su'}</strong></>}</p>
      <div className="commandes">
        <a data-role="action-principale" data-guide-cible="commencer" href={`#/lecon/${cours.id}/suivre`}>{commencee ? `Reprendre : ${cours.etapes[reprise.etape]?.nom ?? ''}` : etat ? 'Refaire la leçon' : 'Commencer la leçon'}</a>
      </div>
      {cours.apercu}
      <h2>S’entraîner librement</h2>
      <p>Sans enregistrement</p>
      <div className="commandes">
        {cours.libres.map((e) => <a key={e} className="secondaire" href={`#/lecon/${cours.id}/${e}`}>{nomEtape(cours, e)}</a>)}
      </div>
      {!etat && <a className="lien" href={`#/lecon/${cours.id}/test`}>Passer le test de la leçon</a>}
      {etat === 'sue' && <button type="button" className="lien" onClick={() => void reactiver()}>Réactiver la leçon</button>}
      {erreur && <p role="alert">Le changement n’a pas été enregistré. Réessaie.</p>}
      <Guide lieu="lecon" />
    </div>
  )
}

function EnCours({ cours, etape, children }: { cours: Cours; etape: string; children: ReactNode }) {
  return (
    <div className="lecon" data-lecon="en-cours" data-etape={etape}>
      <header className="entete-lecon">
        <h1>{nomEtape(cours, etape)}</h1>
        <a href={`#/lecon/${cours.id}`}>Arrêter</a>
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
          <a data-role="action-principale" href={`#/lecon/${cours.id}`}>Retour à la leçon</a>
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
    return <EnCours cours={cours} etape={derniere}>{cours.etape(derniere, { suite: () => {}, finir: (j, t) => void finir(j, t) })}</EnCours>
  }
  const reussi = bilan.total - bilan.justes <= FAUTES_PERMISES
  return (
    <div className="lecon" data-lecon="en-cours">
      <h1>{reussi ? 'Déjà su' : 'À apprendre'}</h1>
      <p>{pluriel(bilan.justes, 'bonne réponse', 'bonnes réponses')} du premier coup sur {bilan.total}.</p>
      {erreur && <p role="alert">Le résultat n’a pas été enregistré. <button type="button" className="lien" onClick={() => void finir(bilan.justes, bilan.total)}>Réessayer</button></p>}
      <div className="commandes">
        <a className={reussi ? undefined : 'secondaire'} data-role={reussi ? 'action-principale' : undefined} href={ADRESSES[cours.sorte]}>Toutes les leçons</a>
        {!reussi && <a data-role="action-principale" href={`#/lecon/${cours.id}/suivre`}>Faire la leçon</a>}
      </div>
    </div>
  )
}

function Suivre({ cours }: { cours: Cours }) {
  const { progression, synchroniserMaintenant, guide } = useApplication()
  const { journal } = useProgression()
  const acquis = useAcquis()
  const [bloc] = useState(() => crypto.randomUUID())
  const [rang, setRang] = useState(() => {
    const r = lireReprise(cours.sorte)
    return r?.id === cours.id && cours.etapes[r.etape] ? r.etape : 0
  })
  /** Première leçon du guide, terminée et enregistrée. */
  const [bravo, setBravo] = useState(false)
  const [bilan, setBilan] = useState<{ justes: number; total: number } | null>(null)
  const [erreur, setErreur] = useState(false)
  const suite = () => {
    ecrireReprise(cours.sorte, { id: cours.id, etape: rang + 1 })
    setRang(rang + 1)
    window.scrollTo(0, 0)
  }
  const finir = async (justes: number, total: number) => {
    try {
      await progression.ajouter({ bloc, typeBloc: cours.typeBloc, element: cleLecon(cours.id), resultat: 'termine', duree: 0 })
      ecrireReprise(cours.sorte, null)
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
          {prochaine && <a className="secondaire" href={`#/lecon/${prochaine.id}`}>Leçon suivante</a>}
          <a data-role="action-principale" href={ADRESSES[cours.sorte]}>Terminer</a>
        </div>
        {bravo && <GuideBravo />}
      </div>
    )
  }
  const { cle, nom } = cours.etapes[rang]
  return (
    <EnCours key={cle} cours={cours} etape={cle}>
      {cours.etape(cle, {
        suite, finir: (j, t) => void finir(j, t), position: { rang, total: cours.etapes.length, nom },
        noter: (element, typeBloc, su, duree) => progression.ajouter({ bloc, typeBloc, element, resultat: su ? 'su' : 'rate', duree: Math.min(duree, DUREE_MAX) }),
      })}
    </EnCours>
  )
}
