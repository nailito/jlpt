import { useEffect, useState } from 'react'
import { estKana, type Ecriture } from '../logique/kana'
import type { Lecon } from '../logique/lecons'
import type { TexteFr } from '../logique/explication'
import type { ContenuGrammaire } from '../logique/lecons-grammaire'

export interface ContenuLecons { lecons: Lecon[]; traits: Record<string, string[]> }

async function charger<T>(nom: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}contenu/${nom}.json`)
  if (!r.ok) throw new Error(`${nom} : ${r.status}`)
  return r.json()
}

/** Chargé au premier besoin, puis gardé en mémoire : le reste du site n'en a pas besoin. */
function creerChargement<T>(lire: () => Promise<T>) {
  let memoire: Promise<T> | null = null
  return function useContenu(): { contenu: T | null; erreur: boolean; reessayer: () => void } {
    const [etat, setEtat] = useState<{ contenu: T | null; erreur: boolean }>({ contenu: null, erreur: false })
    const [essai, setEssai] = useState(0)
    useEffect(() => {
      let actif = true
      memoire ??= lire()
      memoire.then((contenu) => actif && setEtat({ contenu, erreur: false }), () => { memoire = null; if (actif) setEtat({ contenu: null, erreur: true }) })
      return () => { actif = false }
    }, [essai])
    return { ...etat, reessayer: () => setEssai((n) => n + 1) }
  }
}

type Traits = ContenuLecons['traits']
export const useLecons = creerChargement<ContenuLecons>(async () => {
  const [lecons, traits] = await Promise.all([charger<Lecon[]>('lecons'), charger<Traits>('traits')])
  return { lecons, traits }
})
/** Les leçons sans les tracés : une correction n'a besoin que du sens et des lectures. */
export const useFichesKanji = creerChargement<Lecon[]>(() => charger('lecons'))
/** Le français des textes à lire et des dialogues, pour les corrections. */
export const useTextesFr = creerChargement<Record<string, TexteFr>>(() => charger('textes-fr'))
export const useTraits = creerChargement<Traits>(() => charger('traits'))
export const useTraitsKana = creerChargement<Traits>(() => charger('kana'))
/** Un MP3 par son, en base64 : un seul fichier, donc tout marche hors ligne. */
export const useSonsKana = creerChargement<Record<string, string>>(() => charger('sons-kana'))
export const useGrammaire = creerChargement<ContenuGrammaire>(() => charger('lecons-grammaire'))

/** Étape où une leçon a été laissée, sur cet appareil. Une place par sorte de leçon. */
const CLES = { kanji: 'jlpt-lecon', grammaire: 'jlpt-lecon-grammaire' }
export type Sorte = keyof typeof CLES
/** Les deux listes de leçons. */
export const ADRESSES: Record<Sorte, string> = { kanji: '#/lecons', grammaire: '#/lecons/grammaire' }
export const ADRESSE_KANA = '#/lecons/kana'

export function lireReprise(sorte: Sorte): { id: string; etape: number } | null {
  try {
    const r = JSON.parse(localStorage.getItem(CLES[sorte]) ?? 'null')
    return typeof r?.id === 'string' && Number.isInteger(r.etape) ? r : null
  } catch { return null }
}
export function ecrireReprise(sorte: Sorte, r: { id: string; etape: number } | null) {
  try {
    if (r) localStorage.setItem(CLES[sorte], JSON.stringify(r))
    else localStorage.removeItem(CLES[sorte])
  } catch { /* La leçon recommencera au début. */ }
}

/** Kana ratés, le plus récent d'abord. Gardés sur cet appareil, hors du journal : cette révision ne compte nulle part. */
export interface EtatKana { ecriture: Ecriture; erreurs: string[] }
const CLE_KANA = 'jlpt-kana'
export function lireKana(): EtatKana {
  let r: Partial<EtatKana> | null = null
  try { r = JSON.parse(localStorage.getItem(CLE_KANA) ?? 'null') } catch { /* On repart sans erreur. */ }
  return { ecriture: r?.ecriture === 'hiragana' ? 'hiragana' : 'katakana', erreurs: Array.isArray(r?.erreurs) ? r.erreurs.filter(estKana) : [] }
}
export function ecrireKana(e: EtatKana) {
  try { localStorage.setItem(CLE_KANA, JSON.stringify(e)) } catch { /* Les erreurs durent le temps de la visite. */ }
}

/** Pour ne pas proposer à un compte la leçon commencée ou les kana ratés par un autre. */
export const oublierReprises = () => {
  (Object.keys(CLES) as Sorte[]).forEach((s) => ecrireReprise(s, null))
  try { localStorage.removeItem(CLE_KANA) } catch { /* Rien à oublier. */ }
}

/** Adresse complète après le #, tenue à jour. */
export function useAdresse(): string[] {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const f = () => setHash(location.hash)
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return hash.split('/').slice(1)
}
