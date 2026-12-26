import { DefaultScheduler, Rating } from 'ts-fsrs'
import { debutDuLendemain } from './jours'
import type { Entree, Note } from './types'

const JOUR = 86_400_000
const SUFFIXE_ECOUTE = '#ecoute'
/** Échecs avant qu'une carte soit signalée comme difficile. */
export const SEUIL_DIFFICILE = 6
/** Intervalle, en jours, qui fait apparaître la carte à l'oreille. */
export const SEUIL_ECOUTE = 7
/** Intervalle, en jours, à partir duquel un mot compte comme acquis. */
export const SEUIL_ACQUIS = 21

export const cleLire = (idMot: string) => `mot:${idMot}`
export const cleEcoute = (idMot: string) => `mot:${idMot}${SUFFIXE_ECOUTE}`
export const estEcoute = (cle: string) => cle.endsWith(SUFFIXE_ECOUTE)
/** Clé d'un point de grammaire. */
export const cleGrammaire = (id: string) => `gram:${id}`
export const estGrammaire = (cle: string) => cle.startsWith('gram:')
/** Clé sans la forme à l'oreille : ce que la carte fait apprendre. */
export const baseDe = (cle: string) => (estEcoute(cle) ? cle.slice(0, -SUFFIXE_ECOUTE.length) : cle)
export const motDe = (cle: string) => cle.slice(4, estEcoute(cle) ? -SUFFIXE_ECOUTE.length : undefined)

/**
 * a_apprendre : trié, jamais vu en leçon
 * connu : déclaré connu, une vérification est prévue
 * verifie : connu et confirmé, ne revient plus
 * apprise : vu en leçon, première révision le lendemain
 * a_ecouter : carte à l'oreille jamais révisée
 * en_revision : suivie par ts-fsrs
 */
export type Etat = 'a_apprendre' | 'connu' | 'verifie' | 'apprise' | 'a_ecouter' | 'en_revision'

export interface Carte {
  cle: string
  etat: Etat
  /** Date de la prochaine révision en millisecondes, null si aucune. */
  due: number | null
  /** Intervalle prévu, en jours. */
  intervalle: number
  rates: number
  difficile: boolean
  /** Moment où la carte à l'oreille devient disponible. */
  ecouteDepuis: number | null
  /** Révisions faites au moins un jour après la précédente, pour mesurer la mémoire réelle. */
  controles: number
  controlesReussis: number
}

const GRADES = { rate: Rating.Again, difficile: Rating.Hard, su: Rating.Good } as const
const estNote = (r: string): r is Note => r in GRADES

/** Nombre stable tiré d'un texte : le même mot donne la même date sur tous les appareils. */
export function empreinte(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822519)
  return (h ^ (h >>> 13)) >>> 0
}

/** Ordre mélangé mais identique sur tous les appareils. Une autre graine donne un autre ordre. */
export const melangeFixe = (graine = '') => (a: string, b: string) => empreinte(graine + a) - empreinte(graine + b)

export const comparer = (a: Entree, b: Entree) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export type Rejouer = (cle: string, entrees: Entree[]) => Carte | null

/** Prépare la fonction qui déduit l'état d'une carte de son journal. Le résultat ne dépend pas de l'ordre d'arrivée. */
export async function creerCalcul(): Promise<Rejouer> {
  const planif = await DefaultScheduler({
    desiredRetention: 0.9, enableFuzz: true, learningSteps: ['1m', '10m'], relearningSteps: ['10m'], maximumInterval: 365,
  })
  type Fsrs = ReturnType<typeof planif.newCard>

  return (cle, entrees) => {
    let fsrs: Fsrs | null = null
    let derniere = 0
    let carte: Carte | null = null
    const vus = new Set<string>()
    const nouvelle = (etat: Etat, due: number | null, intervalle = 0): Carte => ({
      cle, etat, due, intervalle, rates: carte?.rates ?? 0, difficile: carte?.difficile ?? false,
      ecouteDepuis: carte?.ecouteDepuis ?? null, controles: carte?.controles ?? 0, controlesReussis: carte?.controlesReussis ?? 0,
    })

    for (const e of [...entrees].sort(comparer)) {
      if (vus.has(e.id)) continue
      vus.add(e.id)
      const t = Date.parse(e.date)

      if (e.resultat === 'connu' || e.resultat === 'a_apprendre') {
        // Un tri ne défait jamais une carte déjà travaillée.
        if (carte && carte.etat !== 'connu' && carte.etat !== 'a_apprendre') continue
        carte = e.resultat === 'connu' ? nouvelle('connu', t + (3 + (empreinte(cle) % 19)) * JOUR) : nouvelle('a_apprendre', null)
        continue
      }
      if (!estNote(e.resultat)) continue

      if (e.typeBloc === 'nouveaux' || e.typeBloc === 'grammaire') {
        // Réponse donnée quelques secondes après la leçon : elle ne prouve rien sur la mémoire.
        if (!fsrs && carte?.etat !== 'verifie') carte = nouvelle('apprise', debutDuLendemain(new Date(t)).getTime())
        continue
      }
      if (!fsrs && e.resultat === 'su' && (carte?.etat === 'connu' || carte?.etat === 'verifie')) {
        carte = nouvelle('verifie', null)
        continue
      }

      const maintenant = new Date(t)
      const apres: Fsrs = planif.review({ card: fsrs ?? planif.newCard({ now: maintenant, cardId: cle }), grade: GRADES[e.resultat], now: maintenant }).card
      const due = apres.dueAt.getTime()
      const controle = fsrs !== null && t - derniere >= JOUR
      fsrs = apres
      derniere = t
      carte = nouvelle('en_revision', due, (due - t) / JOUR)
      if (e.resultat === 'rate') carte.rates++
      carte.difficile = carte.rates >= SEUIL_DIFFICILE
      if (controle) {
        carte.controles++
        if (e.resultat !== 'rate') carte.controlesReussis++
      }
      if (!estEcoute(cle) && !estGrammaire(cle) && carte.ecouteDepuis === null && carte.intervalle >= SEUIL_ECOUTE) carte.ecouteDepuis = t
    }
    return carte
  }
}

/** État initial de la carte à l'oreille : disponible le lendemain, pour ne pas enchaîner les deux formes. */
export function carteEcouteInitiale(idMot: string, depuis: number): Carte {
  return {
    cle: cleEcoute(idMot), etat: 'a_ecouter', due: debutDuLendemain(new Date(depuis)).getTime(), intervalle: 0,
    rates: 0, difficile: false, ecouteDepuis: null, controles: 0, controlesReussis: 0,
  }
}

export const estAcquise = (c: Carte | undefined) => !!c && (c.etat === 'verifie' || (c.etat === 'en_revision' && c.intervalle >= SEUIL_ACQUIS))
