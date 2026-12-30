import { useEffect, useState } from 'react'
import { estKana, type Ecriture } from '../logique/kana'
import type { Lecon } from '../logique/lecons'
import type { TexteFr } from '../logique/explication'
import type { ContenuGrammaire } from '../logique/lecons-grammaire'
import { lirePlaces, type Place } from '../logique/reprise'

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
/** Tous les kanji des mots, même ceux qui n'ont pas de leçon. */
export const useTraits = creerChargement<Traits>(async () => Object.assign({}, ...await Promise.all([charger<Traits>('traits'), charger<Traits>('traits-mots')])))
export const useTraitsKana = creerChargement<Traits>(() => charger('kana'))
/** Un MP3 par son, en base64 : un seul fichier, donc tout marche hors ligne. */
const useSonsJournee = creerChargement<Record<string, string>>(() => charger('sons-journee'))
type Banque = Record<string, [string, string]>
const banques = new Map<string, Promise<Banque>>()
function banque(nom: string) {
  if (!banques.has(nom)) banques.set(nom, charger<Banque>('sons-parcours/' + nom.replace(/\.json$/, '')).catch(e => {
    banques.delete(nom)
    throw e
  }))
  return banques.get(nom)!
}

const chargeurs = new Map([['g5-1', useSonsJournee]])
/** Une banque partagée et une banque par leçon, chargées à sa première ouverture. */
export function useSonsParcours(id: string) {
  if (!chargeurs.has(id)) chargeurs.set(id, creerChargement<Record<string, string>>(async () => {
    const index = await charger<Record<string, string[]>>('sons-parcours')
    const parties = await Promise.all(index[id].map(banque))
    return Object.fromEntries(parties.flatMap(b => Object.entries(b).map(([mot, [, son]]) => [mot, son])))
  }))
  const useBanques = chargeurs.get(id)!
  return useBanques()
}
export const useSonsKana = creerChargement<Record<string, string>>(() => charger('sons-kana'))
export const useGrammaire = creerChargement<ContenuGrammaire>(() => charger('lecons-grammaire'))

export type Sorte = 'kanji' | 'grammaire'
/** Les deux listes de leçons. */
export const ADRESSES: Record<Sorte, string> = { kanji: '#/lecons', grammaire: '#/lecons/grammaire' }
export const ADRESSE_KANA = '#/lecons/kana'

/** Où chaque leçon commencée a été laissée, sur cet appareil. */
const CLE_PLACES = 'jlpt-places'
/** Avant, une seule leçon de chaque sorte, à l'étape près. */
const ANCIENNES_CLES = ['jlpt-lecon', 'jlpt-lecon-grammaire']

/** `depuis` : dernière remise à zéro du compte. */
export function lireToutesPlaces(depuis?: string): Record<string, Place> {
  try {
    const places = lirePlaces(localStorage.getItem(CLE_PLACES))
    const anciennes = ANCIENNES_CLES.flatMap((cle) => { const t = localStorage.getItem(cle); return t === null ? [] : [t] })
    if (anciennes.length) {
      for (const t of anciennes) {
        try {
          const r = JSON.parse(t)
          if (typeof r?.id === 'string') places[r.id] ??= { etape: r.etape, date: new Date().toISOString(), bloc: crypto.randomUUID() }
        } catch { /* Illisible : cette leçon recommencera au début. */ }
      }
      localStorage.setItem(CLE_PLACES, JSON.stringify(places))
      ANCIENNES_CLES.forEach((cle) => localStorage.removeItem(cle))
    }
    return lirePlaces(JSON.stringify(places), depuis)
  } catch { return {} }
}
export function ecrirePlace(id: string, place: Place | null) {
  try {
    const { [id]: _, ...autres } = lireToutesPlaces()
    localStorage.setItem(CLE_PLACES, JSON.stringify(place ? { ...autres, [id]: place } : autres))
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

/** Pour ne pas proposer à un compte les leçons commencées ou les kana ratés par un autre. */
export const oublierReprises = () => {
  try { [CLE_PLACES, ...ANCIENNES_CLES, CLE_KANA].forEach((cle) => localStorage.removeItem(cle)) } catch { /* Rien à oublier. */ }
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
