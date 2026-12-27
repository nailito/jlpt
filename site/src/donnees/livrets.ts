import { ouvrirPaquet, type NomLivret, type Paquet } from '../logique/livrets'
import type { Base } from './base'

const adresse = (nom: NomLivret) => `${import.meta.env.BASE_URL}livrets/${nom}.livret`

/** Ouvre un livret. Il est téléchargé une fois, puis marche hors ligne. */
export async function lireLivret(base: Base, nom: NomLivret): Promise<Paquet> {
  const ici = await base.livrets.get(nom)
  // Un livret remplacé sur le site n'a plus la même taille. Sans réponse rapide, celui de l'appareil sert.
  const taille = ici && await fetch(adresse(nom), { method: 'HEAD', signal: AbortSignal.timeout(3000) }).then((r) => r.ok && Number(r.headers.get('Content-Length')), () => 0)
  if (ici && (!taille || taille === ici.fichier.size)) return ouvrirPaquet(ici.fichier)
  try {
    const r = await fetch(adresse(nom))
    if (!r.ok) throw new Error()
    const fichier = await r.blob()
    const p = await ouvrirPaquet(fichier)
    // Sans place libre, il sert quand même cette fois-ci.
    await base.livrets.put({ nom, fichier }).catch(() => {})
    return p
  } catch {
    if (ici) return ouvrirPaquet(ici.fichier)
    throw new Error('Le livret ne se charge pas. Vérifie ta connexion.')
  }
}
