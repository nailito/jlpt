import { useEffect, useState } from 'react'
import type { Lecon } from '../logique/lecons'

export interface ContenuLecons { lecons: Lecon[]; traits: Record<string, string[]> }

/** Chargé à la première visite, puis gardé en mémoire : le reste du site n'en a pas besoin. */
let contenu: Promise<ContenuLecons> | null = null

async function charger<T>(nom: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}contenu/${nom}.json`)
  if (!r.ok) throw new Error(`${nom} : ${r.status}`)
  return r.json()
}

export function useLecons(): { contenu: ContenuLecons | null; erreur: boolean; reessayer: () => void } {
  const [etat, setEtat] = useState<{ contenu: ContenuLecons | null; erreur: boolean }>({ contenu: null, erreur: false })
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    let actif = true
    contenu ??= Promise.all([charger<Lecon[]>('lecons'), charger<Record<string, string[]>>('traits')]).then(([lecons, traits]) => ({ lecons, traits }))
    contenu.then((c) => actif && setEtat({ contenu: c, erreur: false }), () => { contenu = null; if (actif) setEtat({ contenu: null, erreur: true }) })
    return () => { actif = false }
  }, [essai])
  return { ...etat, reessayer: () => setEssai((n) => n + 1) }
}

/** Étape où une leçon a été laissée, sur cet appareil. */
const CLE = 'jlpt-lecon'
export function lireReprise(): { id: string; etape: number } | null {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? 'null')
    return typeof r?.id === 'string' && Number.isInteger(r.etape) ? r : null
  } catch { return null }
}
export function ecrireReprise(r: { id: string; etape: number } | null) {
  try {
    if (r) localStorage.setItem(CLE, JSON.stringify(r))
    else localStorage.removeItem(CLE)
  } catch { /* La leçon recommencera au début. */ }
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
