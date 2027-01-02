import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { leconRatee } from '../logique/lecon-ratee'
import { etatsLecons, prochaineLecon, type Lecon } from '../logique/lecons'
import type { LeconGrammaire } from '../logique/lecons-grammaire'
import type { Niveau } from '../logique/niveaux'
import { adressePlacement, leconsAPlacer, placementUtile } from '../logique/placement'
import { resultatTest } from '../logique/questions'
import { apresLecon } from '../logique/guide'
import { nombreSeances } from '../logique/parcours/catalogue'
import { niveauDe, pluriel, useAcquis, useApplication, useProgression } from './contexte'
import { Guide } from './Guide'
import { Kana } from './Kana'
import { Remplace, useVue } from './navigation'
import { Japonais } from './Texte'
import { Fleche } from './Transitions'
import { ADRESSE_KANA, ADRESSES, lireToutesPlaces, useAdresse, useGrammaire, useLecons, type Sorte } from './useLecons'
import './lecons-liste.css'

const Conjugaisons = lazy(() => import('./Conjugaisons'))
const Consolidations = lazy(() => import('./Consolidations'))

/** #/lecons : kanji et mots. #/lecons/grammaire : grammaire. #/lecons/kana : révision libre des kana. */
export function Lecons() {
  const [, sorte] = useAdresse()
  const actuelle = sorte === 'grammaire' || sorte === 'kana' ? sorte : 'kanji'
  const onglet = (nom: typeof actuelle, adresse: string, texte: string) => <Remplace vers={adresse} aria-current={actuelle === nom ? 'page' : undefined}>{texte}</Remplace>
  /** Situations à compléter, ouvertes depuis la grammaire sans changer d'adresse. */
  const [situations, setSituations] = useState<5 | 4 | null>(null)
  /** Le niveau quitté : la liste y revient, sur le lien qui a servi. */
  const [quitte, setQuitte] = useState<5 | 4 | null>(null)
  // Une autre sorte de leçon les ferme pour de bon.
  useEffect(() => { if (actuelle !== 'grammaire') { setSituations(null); setQuitte(null) } }, [actuelle])
  if (actuelle === 'grammaire' && situations) {
    return (
      <div className="lecons">
        <Suspense fallback={<p role="status">Chargement…</p>}>
          <Consolidations key={situations} niveau={situations} fermer={(n) => { setQuitte(n); setSituations(null) }} />
        </Suspense>
      </div>
    )
  }
  const haut = (
    <div className="haut-lecons">
      <div className="ligne">
        <h1>Leçons</h1>
        <a href="#/examen" className="lien-examen">Examen blanc <Fleche /></a>
      </div>
      <nav className="sortes" aria-label="Sorte de leçon">
        {onglet('kanji', ADRESSES.kanji, 'Kanji et mots')}
        {onglet('grammaire', ADRESSES.grammaire, 'Grammaire')}
        {onglet('kana', ADRESSE_KANA, 'Kana')}
      </nav>
    </div>
  )
  return (
    <div className="lecons">
      {actuelle === 'kana' ? <Kana haut={haut} /> : <>{haut}{actuelle === 'grammaire' ? <DeGrammaire quitte={quitte} ouvrir={setSituations} /> : <DeKanji />}</>}
    </div>
  )
}

function DeKanji() {
  const { contenu, ...charge } = useLecons()
  const kanji = (l: Lecon) => l.kanji.map((k) => k.kanji)
  return (
    <Liste<Lecon> {...charge} sorte="kanji" lecons={contenu?.lecons}
      grand={(l) => <span className="kanji" lang="ja" style={{ '--nombre': l.kanji.length } as CSSProperties}>{kanji(l).join('')}</span>}
      petit={(l) => <span className="kanji" lang="ja">{kanji(l).join('')}</span>} />
  )
}

interface Situations { quitte: 5 | 4 | null; ouvrir: (niveau: 5 | 4) => void }

function DeGrammaire(situations: Situations) {
  const { grammaireParId } = useApplication()
  const { journal } = useProgression()
  const { contenu, ...charge } = useGrammaire()
  const ratee = useMemo(() => (contenu ? leconRatee(contenu.lecons, journal) : null), [contenu, journal])
  const regles = (l: LeconGrammaire) => <span className="regles" lang="ja">{l.regles.map((id) => <Regle key={id} titre={grammaireParId.get(id)!.titre} />)}</span>
  return <Liste<LeconGrammaire> {...charge} sorte="grammaire" lecons={contenu?.lecons} grand={regles} petit={regles} situations={situations}
    ratee={ratee && { lecon: ratee.lecon, raison: (faite) => (
      <>Tu as fait {faite ? 'deux erreurs' : 'une erreur'} sur {ratee.regles.map((id, i) => <Fragment key={id}>{i > 0 && ' et '}<span lang="ja"><Japonais>{grammaireParId.get(id)!.titre}</Japonais></span></Fragment>)}</>
    ) }} />
}

/** Une règle par ligne, coupée seulement après une virgule. */
function Regle({ titre }: { titre: string }) {
  return <span>{titre.split(/(?<=、)/).map((m, i) => <Fragment key={i}>{i > 0 && <wbr />}<span><Japonais>{m}</Japonais></span></Fragment>)}</span>
}

function Coche({ texte }: { texte: string }) {
  return (
    <>
      <svg className="coche" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
      <span className="masque">{texte}</span>
    </>
  )
}

/** Sans leçon à proposer, le guide continue à l'accueil. */
function SansLecon() {
  const { guide: { phase, changer } } = useApplication()
  useEffect(() => { if (apresLecon(phase) !== phase) changer(apresLecon(phase)) }, [phase, changer])
  return null
}

interface Commune { id: string; niveau: Niveau; titre: string }
interface Proprietes<T> { sorte: Sorte; lecons?: T[]; erreur: boolean; reessayer: () => void; grand: (l: T) => ReactNode; petit: (l: T) => ReactNode; ratee?: { lecon: T; raison: (faite: boolean) => ReactNode } | null; situations?: Situations }

function Liste<T extends Commune>({ sorte, lecons, erreur, reessayer, grand, petit, ratee, situations }: Proprietes<T>) {
  const { questions } = useApplication()
  const { journal, reglages } = useProgression()
  const acquis = useAcquis()
  const [choisi, setChoisi] = useVue<Niveau | null>('niveau', null)
  const quitte = situations?.quitte
  const [conjuguer, ouvrirVerbes] = useState(false)
  const lienVerbes = useRef<HTMLButtonElement>(null)
  const lienSituations = useRef<HTMLButtonElement>(null)
  const pret = !!lecons
  useEffect(() => {
    if (!quitte || !pret) return
    setChoisi(quitte)
    lienSituations.current?.focus()
  }, [quitte, pret, setChoisi])
  if (erreur) return <><p role="alert">Les leçons n’ont pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!lecons) return <p role="status">Chargement…</p>
  const etats = etatsLecons(journal)
  const places = lireToutesPlaces(reglages.repartirDe)
  const [commencee] = lecons.filter((l) => places[l.id] && !etats.has(l.id)).sort((a, b) => (places[a.id].date < places[b.id].date ? 1 : -1))
  // Une erreur passe avant tout : la leçon commencée reste proposée juste en dessous.
  const prochaine: T | null = ratee?.lecon ?? commencee ?? prochaineLecon(lecons, journal, acquis)
  const enPlace = !!prochaine && !!places[prochaine.id]
  const duNiveau = (n: Niveau) => lecons.filter((l) => l.niveau === n)
  const niveau = choisi ?? prochaine?.niveau ?? 5
  if (conjuguer) return <Suspense fallback={<p role="status">Chargement…</p>}>
    <Conjugaisons fermer={() => {
      ouvrirVerbes(false)
      requestAnimationFrame(() => lienVerbes.current?.focus())
    }} />
  </Suspense>
  const aPlacer = leconsAPlacer(lecons, journal, niveau).length
  return (
    <>
      {prochaine ? (
        <a className="prochaine" href={`#/lecon/${prochaine.id}/suivre`} data-sorte={sorte} data-guide-cible="prochaine">
          {ratee && <span className="raison-lecon">{ratee.raison(etats.has(ratee.lecon.id))}</span>}
          {grand(prochaine)}
          <span className="pied">
            <span>
              <strong>{prochaine.titre}</strong>
              <span>N{prochaine.niveau}, leçon {duNiveau(prochaine.niveau).indexOf(prochaine) + 1} sur {duNiveau(prochaine.niveau).length}</span>
            </span>
            <span className="aller">{enPlace ? 'Reprendre' : etats.has(prochaine.id) ? 'Refaire' : 'Commencer'}</span>
          </span>
        </a>
      ) : <><p>Toutes les leçons sont faites. Bravo !</p><SansLecon /></>}
      {commencee && commencee !== prochaine && (
        <a className="placement" href={`#/lecon/${commencee.id}/suivre`}>
          <span><strong>Reprendre ta leçon commencée</strong><span>{commencee.titre}</span></span>
          <Fleche />
        </a>
      )}
      {prochaine && <Guide lieu="lecons" />}
      <div className="niveaux" role="group" aria-label="Niveau">
        {([5, 4, 3] as const).map((n) => {
          const total = duNiveau(n).length, faites = duNiveau(n).filter((l) => etats.has(l.id)).length
          return (
            <button key={n} type="button" aria-pressed={n === niveau} data-niveau={n} onClick={() => setChoisi(n)}>
              <span className="ligne-niveau">
                <b>N{n}</b>
                {faites === total ? <Coche texte="Terminé" /> : <span>{faites}&nbsp;/&nbsp;{total}<span className="masque"> leçons</span></span>}
              </span>
              <span className="fil" aria-hidden="true"><i style={{ width: `${(100 * faites) / total}%` }} /></span>
            </button>
          )
        })}
      </div>
      {aPlacer > 0 && placementUtile(sorte, niveau, resultatTest(questions, journal, niveauDe(reglages))) && (
        <a className="placement" href={adressePlacement(sorte, niveau)}>
          <span><strong>Sauter ce que tu sais</strong><span>{pluriel(aPlacer, 'leçon', 'leçons')} à vérifier, 1 ou 2 questions chacune</span></span>
          <Fleche />
        </a>
      )}
      {situations && <button type="button" className="placement" ref={lienVerbes} onClick={() => ouvrirVerbes(true)}>
        <span><strong>Conjugaisons</strong><span>6 verbes à conjuguer, puis 3 phrases à compléter</span></span>
        <Fleche />
      </button>}
      {situations && niveau !== 3 && (
        <button type="button" className="placement" ref={lienSituations} onClick={() => situations.ouvrir(niveau)}>
          <span><strong>En situation</strong><span>4 questions de grammaire N{niveau} à partir de situations concrètes</span></span>
          <Fleche />
        </button>
      )}
      <ol className="liste-lecons" data-sorte={sorte} aria-label={`Leçons N${niveau}`}>
        {duNiveau(niveau).map((l) => {
          const etat = etats.get(l.id)
          const nb = nombreSeances(l.id)
          const faites = Array.from({ length: nb }, (_, i) => etats.has(l.id + '/' + (i + 1))).filter(Boolean).length
          return (
            <li key={l.id} data-etat={etat}>
              <a href={`#/lecon/${l.id}`} data-prochaine={l === prochaine || undefined}>
                {petit(l)}
                <span className="titre-lecon">{etat && <Coche texte={etat === 'faite' ? 'Faite' : 'Déjà su'} />}<span>{l.titre}{nb > 0 && !etat && <small className="compte-seances">{faites ? faites + ' / ' : ''}{nb} séances</small>}</span></span>
              </a>
            </li>
          )
        })}
      </ol>
    </>
  )
}
