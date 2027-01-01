import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Progression } from '../donnees/progression'
import { client, creerDistant } from '../donnees/supabase'
import { quitter, synchroniser } from '../donnees/synchro'
import { accesInitial, choisirAcces, estNeuf } from '../logique/acces'
import { ADRESSE_TEST } from '../logique/questions'
import { titreDe } from '../logique/titres'
import type { FicheKanji, Mot, PointGrammaire, Question } from '../logique/types'
import { Admin } from './Admin'
import { Aujourdhui } from './Aujourdhui'
import { Bloc } from './Bloc'
import { Blocage } from './Blocage'
import { Connexion } from './Connexion'
import { ContexteApplication, useChargerVoix, useMedia, type EtatSynchro } from './contexte'
import { Ecriture, EcritureDuSite } from './Ecriture'
import { Erreurs } from './Erreurs'
import { Examen } from './Examen'
import { AttenteTest, useEtatGuide } from './Guide'
import { Lecon } from './Lecon'
import { Lecons } from './Lecons'
import { placerDefilement, useTitre } from './navigation'
import { Onboarding } from './Onboarding'
import { DUREE_PASSAGE, Paysage } from './Paysage'
import { Progres } from './Progres'
import { Reglages } from './Reglages'
import { oublierReprises } from './useLecons'
import { usePauseEcoute } from './usePauseEcoute'

const distant = client && creerDistant(client)
const PAGES = ['aujourdhui', 'progres', 'reglages', 'bloc', 'erreurs', 'lecons', 'lecon', 'examen'] as const
type Page = (typeof PAGES)[number]
const ONGLETS: Page[] = ['aujourdhui', 'lecons', 'progres', 'reglages']
/** Les pages ouvertes depuis une rubrique gardent son onglet allumé. */
const RUBRIQUES: Partial<Record<Page, Page>> = { lecon: 'lecons', erreurs: 'progres', examen: 'lecons' }
const pageActuelle = (): Page => PAGES.find((p) => location.hash.split('/')[1] === p) ?? 'aujourdhui'

interface Proprietes {
  progression: Progression
  /** Cet appareil appartient déjà à un compte. */
  lie: boolean
  /** Un autre compte s'y est connecté depuis. */
  bloque: boolean
  mots: Mot[]
  kanji: Record<string, FicheKanji>
  grammaire: PointGrammaire[]
  questions: Question[]
}

function memoriser(cle: string, valeur: string) {
  try {
    localStorage.setItem(cle, valeur)
  } catch { /* La préférence reste active pour cette session. */ }
}

/** Le reste de la page suit le ciel avec un petit retard : un texte clair sur un ciel encore clair ne se lirait pas. */
const RETARD_PAGE = 200
function poserTheme(nuit: boolean) {
  document.documentElement.dataset.theme = nuit ? 'nuit' : 'clair'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', nuit ? '#0c2337' : '#ffffff')
}

function BoutonTheme({ nuit, changer }: { nuit: boolean; changer: () => void }) {
  const action = nuit ? 'Passer en mode clair' : 'Passer en mode nuit'
  return (
    <button className="theme" type="button" onClick={changer} aria-label={action} title={action}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className="soleil">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </g>
        <g className="lune">
          <path d="M21 13A9.1 9.1 0 1 1 11 3a7.4 7.4 0 0 0 10 10Z" />
        </g>
      </svg>
    </button>
  )
}

export function Application({ progression, lie, bloque, mots, kanji, grammaire, questions }: Proprietes) {
  const [page, setPage] = useState(pageActuelle)
  const [nuit, setNuit] = useState(() => document.documentElement.dataset.theme === 'nuit')
  const [animationSouhaitee, setAnimationSouhaitee] = useState(() => {
    try { return localStorage.getItem('jlpt-animations') === '1' } catch { return false }
  })
  const mouvementReduit = useMedia('(prefers-reduced-motion: reduce)')
  const animations = animationSouhaitee && !mouvementReduit
  /** Le passage du jour à la nuit se joue en entier, sur l'accueil seulement. */
  const [passage, setPassage] = useState(false)
  const minuteurs = useRef<ReturnType<typeof setTimeout>[]>([])
  const [synchro, setSynchro] = useState<EtatSynchro>({ etat: distant ? 'en_cours' : 'non_configure' })
  const [acces, setAcces] = useState(() => accesInitial(!!distant, lie, estNeuf(progression.etat), bloque))
  const voix = useChargerVoix()
  const guide = useEtatGuide(progression)
  const pauseEcoute = usePauseEcoute()
  const file = useRef<Promise<void>>(Promise.resolve())

  function changerAnimations(actives: boolean) {
    setAnimationSouhaitee(actives)
    memoriser('jlpt-animations', actives ? '1' : '0')
  }

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-animations', animations)
    if (!animations && passage) {
      minuteurs.current.forEach(clearTimeout)
      poserTheme(nuit)
      setPassage(false)
    }
  }, [animations, passage, nuit])

  function changerTheme() {
    const voulu = !nuit, complet = page === 'aujourdhui' && animations
    minuteurs.current.forEach(clearTimeout)
    setNuit(voulu)
    setPassage(complet)
    if (complet) minuteurs.current = [setTimeout(poserTheme, RETARD_PAGE, voulu), setTimeout(setPassage, DUREE_PASSAGE, false)]
    else poserTheme(voulu)
    memoriser('jlpt-theme', voulu ? 'nuit' : 'clair')
  }

  // Une seule synchronisation à la fois, dans l'ordre des demandes.
  const synchroniserMaintenant = useCallback(() => {
    if (!distant) return Promise.resolve()
    file.current = file.current.then(async () => {
      setSynchro({ etat: 'en_cours' })
      const copie = progression.appareil
      const resultat = await synchroniser(progression, distant)
      if (progression.appareil !== copie) oublierReprises()
      setSynchro(resultat)
      setAcces((precedent) => choisirAcces(precedent, resultat.etat, estNeuf(progression.etat)))
    })
    return file.current
  }, [progression])

  const seDeconnecter = useCallback(async () => {
    let parti = false
    file.current = file.current.then(async () => {
      if (!client || !distant) return
      setSynchro({ etat: 'en_cours' })
      // « local » : se déconnecter ici ne déconnecte pas les autres appareils.
      const resultat = await quitter(progression, distant, () => client!.auth.signOut({ scope: 'local' }))
      parti = resultat.etat === 'deconnecte'
      if (parti) {
        if (estNeuf(progression.etat)) oublierReprises()
        location.hash = '#/aujourdhui'
      }
      setSynchro(resultat)
      setAcces((precedent) => choisirAcces(precedent, resultat.etat, estNeuf(progression.etat)))
    })
    await file.current
    return parti
  }, [progression])

  useEffect(() => {
    const surHash = () => {
      setPage(pageActuelle())
      placerDefilement()
    }
    const surRetour = () => {
      if (document.visibilityState === 'visible') void progression.recharger().then(synchroniserMaintenant)
    }
    const surReseau = () => void synchroniserMaintenant()
    void synchroniserMaintenant()
    addEventListener('hashchange', surHash)
    addEventListener('online', surReseau)
    document.addEventListener('visibilitychange', surRetour)
    return () => {
      removeEventListener('hashchange', surHash)
      removeEventListener('online', surReseau)
      document.removeEventListener('visibilitychange', surRetour)
    }
  }, [progression, synchroniserMaintenant])

  const valeur = useMemo(
    () => ({
      progression, mots, motsParId: new Map(mots.map((m) => [m.id, m])), kanji,
      grammaire, grammaireParId: new Map(grammaire.map((g) => [g.id, g])), questions, questionsParId: new Map(questions.map((q) => [q.id, q])),
      synchro, synchroniserMaintenant, seDeconnecter, voix, animations, guide, pauseEcoute,
    }),
    [progression, mots, kanji, grammaire, questions, synchro, synchroniserMaintenant, seDeconnecter, voix, animations, guide, pauseEcoute],
  )
  const ouvert = acces === 'site'
  useTitre(ouvert ? titreDe(page) : acces === 'admin' ? 'Comptes' : null)
  const terminer = (adresse: string) => {
    // Avec le test, le guide attend sa fin.
    guide.changer(adresse === ADRESSE_TEST ? 'test' : 'bienvenue')
    location.hash = adresse
    setPage(pageActuelle())
    setAcces('site')
  }
  const rubrique = RUBRIQUES[page] ?? page
  const lien = (p: Page, contenu: ReactNode, nom?: string) => (
    <a href={`#/${p}`} data-guide-cible={p === 'lecons' ? 'lecons' : undefined} aria-label={nom} aria-current={page === p ? 'page' : rubrique === p ? 'true' : undefined}>{contenu}</a>
  )

  return (
    <ContexteApplication.Provider value={valeur}>
      <Paysage nuit={nuit} fixe={!animations} anime={ouvert && page === 'aujourdhui'} passage={passage} />
      {ouvert && page !== 'bloc' && (
        <header className="entete" data-role="parties">
          <nav data-role="entrainement" aria-label="Navigation principale" data-actif={rubrique} style={{ '--actif': ONGLETS.indexOf(rubrique) } as CSSProperties}>
            {lien('aujourdhui', 'Accueil')}
            {lien('lecons', 'Leçons')}
            {lien('progres', 'Progrès')}
            {lien('reglages', (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 2h4l.7 2.5 2 .9 2.4-1.1 2.6 3.5-1.8 2.1v3.7l1.8 2.1-2.6 3.6-2.5-1.1-1.9.9L14 22h-4l-.7-2.9-2-.9-2.4 1.1-2.6-3.6 1.8-2.1V9.9L2.3 7.8l2.6-3.5 2.4 1.1 2-.9Z" />
                <circle cx="12" cy="12" r="3.3" />
              </svg>
            ), 'Réglages')}
            <BoutonTheme nuit={nuit} changer={changerTheme} />
          </nav>
        </header>
      )}
      {acces === 'admin' && <main data-page="admin"><Admin /></main>}
      {!ouvert && acces !== 'admin' && (
        <main data-page={acces} className="acces">
          {acces === 'attente' && <p role="status">Chargement…</p>}
          {acces === 'connexion' && <Connexion />}
          {acces === 'onboarding' && <Onboarding terminer={terminer} />}
          {(acces === 'autre_compte' || acces === 'panne') && <Blocage raison={acces} />}
        </main>
      )}
      {ouvert && page !== 'bloc' && guide.phase === 'test' && <AttenteTest />}
      {ouvert && <EcritureDuSite><main data-page={page}>
        {page === 'aujourdhui' && <Aujourdhui />}
        {page === 'bloc' && <Bloc />}
        {page === 'progres' && <Progres />}
        {page === 'reglages' && <Reglages animationSouhaitee={animationSouhaitee} mouvementReduit={mouvementReduit} changerAnimations={changerAnimations} />}
        {page === 'erreurs' && <Erreurs />}
        {page === 'lecons' && <Ecriture appui={false}><Lecons /></Ecriture>}
        {page === 'lecon' && <Lecon />}
        {page === 'examen' && <Ecriture mode="examen"><Examen /></Ecriture>}
      </main></EcritureDuSite>}
    </ContexteApplication.Provider>
  )
}
