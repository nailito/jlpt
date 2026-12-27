import { useCallback, useEffect, useLayoutEffect, useRef, useState, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { adresseDe, entreeSuivante, lireEtat, pasPrecedent, pasVers, type EtatNavigation } from '../logique/navigation'
import { titreOnglet } from '../logique/titres'

/** L'entrée affichée. Gardée ici : quand le navigateur prévient d'un retour, il est déjà sur la suivante. */
let courante: { etat: EtatNavigation; adresse: string }
/** Écrans et fenêtres qui interceptent retour, le dernier ouvert à la fin. */
const gardes: { current: () => void }[] = []
/** Un déplacement demandé par le site est en route : ce n'est pas la personne qui appuie sur retour. */
let enRoute = false
/** À faire une fois ce déplacement arrivé. */
let ensuite: (() => void) | null = null

const nouvelleCle = () => Math.random().toString(36).slice(2)

const CLE_HAUTEURS = 'jlpt-hauteurs'
let hauteurs: Record<string, number> = {}
function garderHauteur() {
  hauteurs[courante.etat.cle] = window.scrollY
  try { sessionStorage.setItem(CLE_HAUTEURS, JSON.stringify(hauteurs)) } catch { /* Retrouvée tant que la page reste ouverte. */ }
}

/** À lancer avant le premier affichage : ses écoutes doivent passer avant celles des écrans. */
export function demarrerNavigation() {
  history.scrollRestoration = 'manual'
  try { hauteurs = JSON.parse(sessionStorage.getItem(CLE_HAUTEURS) ?? '{}') ?? {} } catch { /* On repart du haut. */ }
  const etat = lireEtat(history.state) ?? { cle: nouvelleCle(), rang: 0, pile: [] }
  history.replaceState(etat, '')
  courante = { etat, adresse: adresseDe(location.hash) }
  addEventListener('popstate', surDeplacement)
  addEventListener('hashchange', surLien)
}

/** Un lien crée une entrée sans état : elle est complétée ici. */
function surLien() {
  if (lireEtat(history.state)) return
  garderHauteur()
  const etat = entreeSuivante(courante.etat, courante.adresse, nouvelleCle())
  history.replaceState(etat, '')
  courante = { etat, adresse: adresseDe(location.hash) }
}

function surDeplacement() {
  const etat = lireEtat(history.state)
  if (!etat) return
  const avant = courante, demande = enRoute, suite = ensuite
  garderHauteur()
  courante = { etat, adresse: adresseDe(location.hash) }
  enRoute = false
  ensuite = null
  if (suite) return suite()
  if (demande || !avant.etat.garde || etat.garde || etat.cle !== avant.etat.cle) return
  // Une garde vient d'être retirée par retour.
  const garde = gardes.at(-1)
  if (!garde) return history.back() // Sa fenêtre était déjà fermée : retour doit quand même servir.
  garde.current()
  // L'écran a eu le temps de se fermer. S'il est resté, ou s'il en reste un dessous, on le garde encore.
  setTimeout(() => { if (gardes.length) poserGarde() })
}

function poserGarde() {
  if (enRoute || courante.etat.garde) return
  const etat: EtatNavigation = { ...courante.etat, garde: true, rang: courante.etat.rang + 1 }
  history.pushState(etat, '')
  courante = { ...courante, etat }
}

function aller(pas: number) {
  enRoute = true
  history.go(pas)
}

/** Met une adresse à la place de l'écran actuel : retour ne le rouvrira pas. */
export function remplacer(adresse: string) {
  if (courante.etat.garde) {
    ensuite = () => remplacer(adresse)
    aller(-1)
    return
  }
  const etat: EtatNavigation = { cle: nouvelleCle(), rang: courante.etat.rang, pile: courante.etat.pile }
  history.replaceState(etat, '', adresse)
  courante = { etat, adresse: adresseDe(adresse) }
  dispatchEvent(new HashChangeEvent('hashchange'))
}

const allerOuRemplacer = (pas: number | null, adresse: string) => { if (pas === null) remplacer(adresse); else aller(pas) }
/** Comme retour. Si le site s'est ouvert sur cet écran, mène à son écran parent. */
export const sortir = (parent: string) => allerOuRemplacer(pasPrecedent(courante.etat), parent)
/** Remonte jusqu'à une adresse déjà visitée, sinon la met à la place de l'écran actuel. */
export const sortirVers = (adresse: string) => allerOuRemplacer(pasVers(courante.etat, adresse), adresse)

/** Remet l'écran à la hauteur où on l'a laissé, ou en haut s'il vient de s'ouvrir. */
export function placerDefilement() {
  const { cle } = courante.etat, voulue = hauteurs[cle] ?? 0
  window.scrollTo(0, voulue)
  if (!voulue) return
  // Une liste peut finir de se charger juste après.
  const limite = performance.now() + 1000
  const essayer = () => {
    if (courante.etat.cle !== cle) return
    const possible = document.documentElement.scrollHeight - window.innerHeight >= voulue
    if (possible || performance.now() > limite) window.scrollTo(0, voulue)
    else requestAnimationFrame(essayer)
  }
  requestAnimationFrame(essayer)
}

/** Tant que `actif`, retour appelle `surRetour` au lieu de changer d'écran. */
export function useRetour(actif: boolean, surRetour: () => void) {
  const garde = useRef(surRetour)
  garde.current = surRetour
  useLayoutEffect(() => {
    if (!actif) return
    gardes.push(garde)
    poserGarde()
    return () => { gardes.splice(gardes.indexOf(garde), 1) }
  }, [actif])
}

/** Demande avant de quitter. Un deuxième retour, pendant la question, quitte vraiment : on n'est jamais bloqué. */
export function useQuitter(actif: boolean, quitter: () => void) {
  const [ouvert, setOuvert] = useState(false)
  useRetour(actif, () => { if (ouvert) quitter(); else setOuvert(true) })
  return { ouvert, demander: () => setOuvert(true), rester: () => setOuvert(false) }
}

/** Un choix d'affichage retrouvé en revenant sur l'écran, et oublié quand on l'ouvre à nouveau. */
export function useVue<T>(nom: string, initial: T): [T, (v: T) => void] {
  const [valeur, setValeur] = useState<T>(() => (nom in (courante.etat.vue ?? {}) ? courante.etat.vue![nom] as T : initial))
  const changer = useCallback((v: T) => {
    setValeur(v)
    const etat = { ...courante.etat, vue: { ...courante.etat.vue, [nom]: v } }
    history.replaceState(etat, '')
    courante = { ...courante, etat }
  }, [nom])
  return [valeur, changer]
}

/** Le titre de l'onglet. `undefined` : un autre composant s'en charge. */
export function useTitre(nom: string | null | undefined) {
  useEffect(() => { if (nom !== undefined) document.title = titreOnglet(nom) }, [nom])
}

type ProprietesLien = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> & { vers: string }

/** Ouvrir dans un nouvel onglet reste possible. */
const lien = (action: () => void) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  action()
}
/** Bouton de sortie : fait comme retour, ou remonte toujours à `vers` avec `direct`. `demander` : question à poser d'abord. */
export const Sortie = ({ vers, direct, demander, ...p }: ProprietesLien & { direct?: boolean; demander?: () => void }) =>
  <a {...p} href={vers} onClick={lien(demander ?? (() => (direct ? sortirVers : sortir)(vers)))} />
/** Lien qui n'ajoute pas d'étape au retour. */
export const Remplace = ({ vers, ...p }: ProprietesLien) => <a {...p} href={vers} onClick={lien(() => remplacer(vers))} />
