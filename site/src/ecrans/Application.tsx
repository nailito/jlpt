import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Progression } from '../donnees/progression'
import { client, creerDistant } from '../donnees/supabase'
import { synchroniser } from '../donnees/synchro'
import type { FicheKanji, Mot, PointGrammaire, Question } from '../logique/types'
import { Aujourdhui } from './Aujourdhui'
import { Bloc } from './Bloc'
import { ContexteApplication, useChargerVoix, type EtatSynchro } from './contexte'
import { Erreurs } from './Erreurs'
import { Examen } from './Examen'
import { Progres } from './Progres'
import { Reglages } from './Reglages'

const distant = client && creerDistant(client)
const PAGES = ['aujourdhui', 'progres', 'reglages', 'bloc', 'examen', 'erreurs'] as const
type Page = (typeof PAGES)[number]
const pageActuelle = (): Page => PAGES.find((p) => location.hash.split('/')[1] === p) ?? 'aujourdhui'

interface Proprietes { progression: Progression; mots: Mot[]; kanji: Record<string, FicheKanji>; grammaire: PointGrammaire[]; questions: Question[] }

function memoriser(cle: string, valeur: string) {
  try {
    localStorage.setItem(cle, valeur)
  } catch { /* La préférence reste active pour cette session. */ }
}

function BoutonTheme({ nuit, changer }: { nuit: boolean; changer: () => void }) {
  const action = nuit ? 'Passer en mode clair' : 'Passer en mode nuit'
  return (
    <button className="theme" type="button" onClick={changer} aria-label={action} title={action}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {nuit ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M21 13A9.1 9.1 0 1 1 11 3a7.4 7.4 0 0 0 10 10Z" />
        )}
      </svg>
    </button>
  )
}

export function Application({ progression, mots, kanji, grammaire, questions }: Proprietes) {
  const [page, setPage] = useState(pageActuelle)
  const [nuit, setNuit] = useState(() => document.documentElement.dataset.theme === 'nuit')
  const [synchro, setSynchro] = useState<EtatSynchro>({ etat: distant ? 'en_cours' : 'non_configure' })
  const [sansSon, setSansSon] = useState(() => {
    try { return localStorage.getItem('sansSon') === 'oui' } catch { return false }
  })
  const voix = useChargerVoix()
  const file = useRef<Promise<void>>(Promise.resolve())

  function changerTheme() {
    const theme = nuit ? 'clair' : 'nuit'
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', nuit ? '#ffffff' : '#0c2337')
    setNuit(!nuit)
    memoriser('jlpt-theme', theme)
  }

  // Une seule synchronisation à la fois, dans l'ordre des demandes.
  const synchroniserMaintenant = useCallback(() => {
    if (!distant) return Promise.resolve()
    file.current = file.current.then(async () => {
      setSynchro({ etat: 'en_cours' })
      setSynchro(await synchroniser(progression, distant))
    })
    return file.current
  }, [progression])

  useEffect(() => {
    const surHash = () => {
      setPage(pageActuelle())
      window.scrollTo(0, 0)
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

  const changerSansSon = useCallback((v: boolean) => {
    memoriser('sansSon', v ? 'oui' : 'non')
    setSansSon(v)
  }, [])

  const valeur = useMemo(
    () => ({
      progression, mots, motsParId: new Map(mots.map((m) => [m.id, m])), kanji,
      grammaire, grammaireParId: new Map(grammaire.map((g) => [g.id, g])), questions, questionsParId: new Map(questions.map((q) => [q.id, q])),
      synchro, synchroniserMaintenant, voix, sansSon, changerSansSon,
    }),
    [progression, mots, kanji, grammaire, questions, synchro, synchroniserMaintenant, voix, sansSon, changerSansSon],
  )
  const lien = (p: Page, texte: string) => <a href={`#/${p}`} aria-current={page === p ? 'page' : undefined}>{texte}</a>

  return (
    <ContexteApplication.Provider value={valeur}>
      <picture className="paysage" aria-hidden="true">
        {!nuit && <source media="(max-width: 650px)" srcSet={`${import.meta.env.BASE_URL}fuji-baie-mobile.png`} />}
        <img src={`${import.meta.env.BASE_URL}${nuit ? 'miyajima-lanternes-torii.png' : 'fuji-baie.png'}`} alt="" />
      </picture>
      {page !== 'bloc' && (
        <header className="entete" data-role="parties">
          <a className="logo" href="#/aujourdhui" aria-label="JLPT, aujourd’hui">
            <svg viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 3v26H5C14 21 19 13 22 3Z" fill="currentColor" />
              <path d="M26 10q3 10 13 18H26Z" strokeWidth="1.7" />
              <path d="M4 32h36l-6 5H10Z" fill="currentColor" />
              <path d="M2 40q5-2 10 0t10 0 10 0 10 0" strokeWidth="1.6" />
            </svg>
            JLPT
          </a>
          <nav data-role="entrainement" aria-label="Navigation principale">
            {lien('aujourdhui', 'Aujourd’hui')}
            {lien('progres', 'Progrès')}
            {lien('examen', 'Examen blanc')}
            <BoutonTheme nuit={nuit} changer={changerTheme} />
            <a href="#/reglages" aria-label="Réglages" aria-current={page === 'reglages' ? 'page' : undefined}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 2h4l.7 2.5 2 .9 2.4-1.1 2.6 3.5-1.8 2.1v3.7l1.8 2.1-2.6 3.6-2.5-1.1-1.9.9L14 22h-4l-.7-2.9-2-.9-2.4 1.1-2.6-3.6 1.8-2.1V9.9L2.3 7.8l2.6-3.5 2.4 1.1 2-.9Z" />
                <circle cx="12" cy="12" r="3.3" />
              </svg>
            </a>
          </nav>
        </header>
      )}
      <main data-page={page}>
        {page === 'aujourdhui' && <Aujourdhui />}
        {page === 'bloc' && <Bloc />}
        {page === 'progres' && <Progres />}
        {page === 'reglages' && <Reglages />}
        {page === 'examen' && <Examen />}
        {page === 'erreurs' && <Erreurs />}
      </main>
    </ContexteApplication.Provider>
  )
}
