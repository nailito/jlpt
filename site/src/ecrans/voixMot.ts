import { useEffect } from 'react'
import { nomVoix } from '../logique/voix'
import type { Mot } from '../logique/types'
import { parler, useApplication } from './contexte'

/** Sons déjà lus en entier : ils partent sans attendre, même hors ligne. */
const prets = new Map<string, string>()
const enCours = new Set<string>()
const adresse = (id: string) => `${import.meta.env.BASE_URL}contenu/voix/${nomVoix(id)}.mp3`

export function precharger(mots: Mot[]) {
  for (const { id } of mots) {
    if (prets.has(id) || enCours.has(id)) continue
    enCours.add(id)
    fetch(adresse(id))
      .then(async (r) => { if (r.ok) prets.set(id, URL.createObjectURL(await r.blob())) })
      .catch(() => { /* Hors ligne : on réessaiera au prochain besoin. */ })
      .finally(() => enCours.delete(id))
  }
}

/** Un seul lecteur : l'iPhone ne laisse jouer que celui qu'on a déjà touché. */
let lecteur: HTMLAudioElement | null = null
function direMot(mot: Mot, secours: SpeechSynthesisVoice | null) {
  if (secours) speechSynthesis.cancel()
  lecteur ??= new Audio()
  // Son introuvable, par exemple hors ligne : la voix de l'appareil le remplace.
  lecteur.onerror = () => { if (secours) parler(mot.lecture, secours) }
  lecteur.src = prets.get(mot.id) ?? adresse(mot.id)
  lecteur.play().catch(() => { /* Refusé ou interrompu : le bouton reste là. */ })
}

/** Coupe le mot en cours. */
export function taire() {
  lecteur?.pause()
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}

/** Dit ce mot, et charge le son dès l'affichage. */
export function useVoixMot(mot: Mot): () => void {
  const { voix } = useApplication()
  useEffect(() => precharger([mot]), [mot])
  return () => direMot(mot, voix)
}
