import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { Contexte } from '../logique/blocs'
import { avancerAides } from '../logique/ecriture'
import { etatsLecture, prevoirSaisies } from '../logique/lecture'
import type { Niveau } from '../logique/niveaux'
import { graineTest, niveauAcquis } from '../logique/questions'
import type { FicheKanji, Mot, PointGrammaire, Question, Reglages } from '../logique/types'
import type { Progression } from '../donnees/progression'
import type { ResultatSynchro } from '../donnees/synchro'
import type { EtatGuide } from './Guide'
import type { PauseEcoute } from './usePauseEcoute'

export type EtatSynchro = ResultatSynchro | { etat: 'non_configure' } | { etat: 'en_cours' }

export interface Application {
  animations: boolean
  progression: Progression
  mots: Mot[]
  motsParId: Map<string, Mot>
  kanji: Record<string, FicheKanji>
  grammaire: PointGrammaire[]
  grammaireParId: Map<string, PointGrammaire>
  questions: Question[]
  questionsParId: Map<string, Question>
  synchro: EtatSynchro
  synchroniserMaintenant: () => Promise<void>
  /** Envoie tout, ferme la session et efface la copie de cet appareil. Faux si rien n'a pu se faire. */
  seDeconnecter: () => Promise<boolean>
  /** Voix japonaise de l'appareil, ou null. */
  voix: SpeechSynthesisVoice | null
  guide: EtatGuide
  pauseEcoute: PauseEcoute
}

export const ContexteApplication = createContext<Application | null>(null)

export function useMedia(requete: string) {
  const media = useMemo(() => matchMedia(requete), [requete])
  return useSyncExternalStore((f) => {
    media.addEventListener('change', f)
    return () => media.removeEventListener('change', f)
  }, () => media.matches)
}

export function useApplication(): Application {
  const a = useContext(ContexteApplication)
  if (!a) throw new Error('Contexte absent')
  return a
}

export const useProgression = () => {
  const { progression } = useApplication()
  return useSyncExternalStore(progression.abonner, progression.lire)
}

/** Heure actuelle, rafraîchie chaque minute et au retour sur la page. */
export function useMaintenant(): Date {
  const [t, setT] = useState(() => new Date())
  useEffect(() => {
    const f = () => setT(new Date())
    const id = setInterval(f, 60_000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [])
  return t
}

/** Voix japonaise de l'appareil, ou null : elle remplace un mot dont le son ne se charge pas. La liste arrive parfois après le chargement. */
export function useChargerVoix(): SpeechSynthesisVoice | null {
  const [voix, setVoix] = useState<SpeechSynthesisVoice | null>(null)
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const f = () => {
      const l = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja'))
      setVoix(l.find((v) => v.localService) ?? l[0] ?? null)
    }
    f()
    speechSynthesis.addEventListener?.('voiceschanged', f)
    return () => speechSynthesis.removeEventListener?.('voiceschanged', f)
  }, [])
  return voix
}

export function parler(texte: string, voix: SpeechSynthesisVoice, vitesse = 1) {
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texte)
  u.voice = voix
  u.lang = 'ja-JP'
  u.rate = vitesse
  speechSynthesis.speak(u)
}

/** Niveau visé, en nombre. */
export const niveauDe = (r: Reglages) => (Number(r.niveauVise[1]) as Niveau)

export const useVise = () => niveauDe(useProgression().reglages)

/** Niveau acquis d'après le test (voir niveauAcquis). */
export function useAcquis(): 5 | 4 | undefined {
  const { questions, mots, grammaire } = useApplication()
  const { journal, reglages } = useProgression()
  const niveauVise = niveauDe(reglages)
  return useMemo(() => niveauAcquis({ questions, journal, mots, grammaire, niveauVise }), [questions, journal, mots, grammaire, niveauVise])
}

/** Ce que l'historique dit de la lecture de chaque mot (voir lecture.ts). */
export function useLectures() {
  const { questions, mots } = useApplication()
  const { journal, reglages } = useProgression()
  const vise = niveauDe(reglages)
  return useMemo(() => etatsLecture({ journal, mots, questions, vise }), [journal, mots, questions, vise])
}

export function useContexteBloc(): Contexte {
  const { progression, mots, grammaire, questions, pauseEcoute } = useApplication()
  const ecoute = !pauseEcoute.fin
  const { cartes: notees, aides, journal, reglages } = useProgression()
  const lectures = useLectures()
  const cartes = useMemo(() => avancerAides(prevoirSaisies(notees, lectures), aides), [notees, lectures, aides])
  const maintenant = useMaintenant()
  const niveauVise = niveauDe(reglages)
  const acquis = useAcquis()
  return useMemo(
    () => ({
      maintenant, mots, grammaire, questions, cartes, journal, son: ecoute, audio: ecoute, niveauVise, acquis, lectures,
      graine: reglages.repartirDe, graineTest: graineTest(journal, progression.appareil, reglages.repartirDe),
    }),
    [progression, maintenant, mots, grammaire, questions, cartes, journal, ecoute, niveauVise, acquis, lectures, reglages.repartirDe],
  )
}

export { pluriel } from '../logique/pluriel'
