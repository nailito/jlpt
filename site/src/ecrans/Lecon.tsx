import { useState } from 'react'
import { ETAPES, cleLecon, etatsLecons, marquerSues, prochaineLecon, type Etape, type Lecon as TLecon } from '../logique/lecons'
import { cleLire } from '../logique/cartes'
import { niveauAcquis } from '../logique/niveaux'
import { pluriel, useApplication, useProgression } from './contexte'
import { Decouvrir, Ecrire, Flashcards, Lectures, MotsLecon, Quiz } from './Etapes'
import { ecrireReprise, lireReprise, useAdresse, useLecons, type ContenuLecons } from './useLecons'

const NOMS: Record<Etape, string> = { decouvrir: 'Découvrir', ecrire: 'Écrire', cartes: 'Flashcards', quiz: 'Mini-quiz' }
/** Temps compté au plus pour une carte : au-delà, l'écran a été laissé ouvert. */
const DUREE_MAX = 60_000

/** #/lecon/n5-1 : présentation. #/lecon/n5-1/suivre : la leçon entière. #/lecon/n5-1/quiz : une étape seule. */
export function Lecon() {
  const { contenu, erreur, reessayer } = useLecons()
  const [, id, action] = useAdresse()
  if (erreur) return <><h1>Leçon</h1><p role="alert">La leçon n’a pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!contenu) return <p role="status">Chargement…</p>
  const lecon = contenu.lecons.find((l) => l.id === id)
  if (!lecon) return <><h1>Leçon introuvable</h1><a href="#/lecons">Toutes les leçons</a></>
  if (action === 'suivre') return <Suivre key={lecon.id} lecon={lecon} contenu={contenu} />
  const seule = ETAPES.find((e) => e === action)
  if (seule) return <Libre key={`${lecon.id}-${seule}`} lecon={lecon} contenu={contenu} etape={seule} />
  return <Presentation key={lecon.id} lecon={lecon} />
}

function Presentation({ lecon }: { lecon: TLecon }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal, cartes } = useProgression()
  const etat = etatsLecons(journal).get(lecon.id)
  const reprise = lireReprise()
  const commencee = reprise?.id === lecon.id && !etat
  const [erreur, setErreur] = useState(false)
  const enregistrer = async (sue: boolean) => {
    const bloc = crypto.randomUUID()
    try {
      await progression.ajouter(...(sue ? marquerSues([lecon], cartes, bloc) : [{ bloc, typeBloc: 'nouveaux' as const, element: cleLecon(lecon.id), resultat: 'a_apprendre' as const, duree: 0 }]))
      setErreur(false)
      void synchroniserMaintenant()
    } catch { setErreur(true) }
  }
  return (
    <div className="lecon">
      <a className="retour" href="#/lecons">Toutes les leçons</a>
      <h1>{lecon.titre}</h1>
      <p className="compteur">N{lecon.niveau} · {pluriel(lecon.kanji.length, 'kanji', 'kanji')}{etat && <> · <strong>{etat === 'faite' ? 'Leçon faite' : 'Déjà su'}</strong></>}</p>
      <div className="commandes">
        <a data-role="action-principale" href={`#/lecon/${lecon.id}/suivre`}>{commencee ? `Reprendre : ${NOMS[ETAPES[reprise.etape]] ?? ''}` : etat ? 'Refaire la leçon' : 'Commencer la leçon'}</a>
      </div>
      <ul className="fiches">
        {lecon.kanji.map((k) => (
          <li key={k.kanji}>
            <span className="grand" lang="ja">{k.kanji}</span>
            <div><p className="sens">{k.sens}</p><Lectures fiche={k} /><MotsLecon ids={k.mots} /></div>
          </li>
        ))}
      </ul>
      <h2>S’entraîner librement</h2>
      <p>Une étape seule, autant de fois que tu veux. Rien n’est enregistré.</p>
      <div className="commandes">
        {(['ecrire', 'cartes', 'quiz'] as const).map((e) => <a key={e} className="secondaire" href={`#/lecon/${lecon.id}/${e}`}>{NOMS[e]}</a>)}
      </div>
      {!etat && <button type="button" className="lien" onClick={() => void enregistrer(true)}>Je connais déjà cette leçon</button>}
      {etat === 'sue' && <button type="button" className="lien" onClick={() => void enregistrer(false)}>Finalement, je veux la faire</button>}
      {erreur && <p role="alert">Le changement n’a pas été enregistré. Réessaie.</p>}
    </div>
  )
}

function Entete({ lecon, etape, rang }: { lecon: TLecon; etape: Etape; rang?: number }) {
  return (
    <header className="entete-lecon">
      <h1>{NOMS[etape]}</h1>
      {rang !== undefined && <span>Étape {rang + 1} sur {ETAPES.length}</span>}
      <a href={`#/lecon/${lecon.id}`}>Arrêter</a>
      {rang !== undefined && <progress max={ETAPES.length} value={rang} aria-label="Avancement de la leçon" />}
    </header>
  )
}

function Libre({ lecon, contenu, etape }: { lecon: TLecon; contenu: ContenuLecons; etape: Etape }) {
  const [tour, setTour] = useState(0)
  const [fini, setFini] = useState('')
  if (fini) {
    return (
      <div className="lecon" data-lecon="en-cours">
        <h1>Terminé</h1>
        <p>{fini}</p>
        <div className="commandes">
          <button type="button" className="secondaire" onClick={() => { setTour(tour + 1); setFini('') }}>Encore une fois</button>
          <a data-role="action-principale" href={`#/lecon/${lecon.id}`}>Retour à la leçon</a>
        </div>
      </div>
    )
  }
  const p = { lecon, contenu, suite: () => setFini(NOMS[etape]) }
  return (
    <div className="lecon" data-lecon="en-cours" key={tour}>
      <Entete lecon={lecon} etape={etape} />
      {etape === 'decouvrir' && <Decouvrir {...p} />}
      {etape === 'ecrire' && <Ecrire {...p} />}
      {etape === 'cartes' && <Flashcards {...p} />}
      {etape === 'quiz' && <Quiz {...p} suite={(j, t) => setFini(`${pluriel(j, 'bonne réponse', 'bonnes réponses')} du premier coup sur ${t}.`)} />}
    </div>
  )
}

function Suivre({ lecon, contenu }: { lecon: TLecon; contenu: ContenuLecons }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal, reglages } = useProgression()
  const [bloc] = useState(() => crypto.randomUUID())
  const [rang, setRang] = useState(() => {
    const r = lireReprise()
    return r?.id === lecon.id && ETAPES[r.etape] ? r.etape : 0
  })
  const [bilan, setBilan] = useState<{ justes: number; total: number } | null>(null)
  const [erreur, setErreur] = useState(false)
  const suite = () => {
    ecrireReprise({ id: lecon.id, etape: rang + 1 })
    setRang(rang + 1)
    window.scrollTo(0, 0)
  }
  const finir = async (justes: number, total: number) => {
    try {
      await progression.ajouter({ bloc, typeBloc: 'nouveaux', element: cleLecon(lecon.id), resultat: 'termine', duree: 0 })
      ecrireReprise(null)
      setErreur(false)
    } catch { setErreur(true) }
    setBilan({ justes, total })
    window.scrollTo(0, 0)
    void synchroniserMaintenant()
  }
  if (bilan) {
    const prochaine = prochaineLecon(contenu.lecons, journal, niveauAcquis(reglages))
    return (
      <div className="lecon" data-lecon="en-cours">
        <h1>Leçon terminée</h1>
        <p className="kanji-appris" lang="ja">{lecon.kanji.map((k) => k.kanji).join(' ')}</p>
        <p>{pluriel(bilan.justes, 'bonne réponse', 'bonnes réponses')} du premier coup sur {bilan.total}.</p>
        <p>Les mots de cette leçon reviendront demain dans tes révisions de vocabulaire.</p>
        {erreur && <p role="alert">La fin de la leçon n’a pas été enregistrée. <button type="button" className="lien" onClick={() => void finir(bilan.justes, bilan.total)}>Réessayer</button></p>}
        <div className="commandes">
          {prochaine && <a className="secondaire" href={`#/lecon/${prochaine.id}`}>Leçon suivante</a>}
          <a data-role="action-principale" href="#/lecons">Terminer</a>
        </div>
      </div>
    )
  }
  const etape = ETAPES[rang]
  const noter = (mot: { id: string }, su: boolean, duree: number) =>
    progression.ajouter({ bloc, typeBloc: 'nouveaux', element: cleLire(mot.id), resultat: su ? 'su' : 'rate', duree: Math.min(duree, DUREE_MAX) })
  const p = { lecon, contenu, suite }
  return (
    <div className="lecon" data-lecon="en-cours" key={etape}>
      <Entete lecon={lecon} etape={etape} rang={rang} />
      {etape === 'decouvrir' && <Decouvrir {...p} />}
      {etape === 'ecrire' && <Ecrire {...p} />}
      {etape === 'cartes' && <Flashcards {...p} noter={noter} />}
      {etape === 'quiz' && <Quiz {...p} suite={(j, t) => void finir(j, t)} />}
    </div>
  )
}
