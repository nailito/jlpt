import type { Place } from '../reprise'
import { parcoursPour, seancesDe } from './moteur'

const versions: Record<string, number> = { 'g5-1': 3, 'g4-1': 4, 'g4-21': 4, 'g5-17': 6, 'g5-18': 6, 'g5-19': 6 }
export const versionParcours = (id: string) => versions[id] ?? 5

/** Les séances inchangées de la v5 gardent leurs réponses, même si les nouvelles
 * pages de conjugaison ont décalé le dialogue et les exercices de fin. */
export function placesDuParcours(id: string, places: Record<string, Place>) {
  if (versionParcours(id) !== 6) return places
  const seances = seancesDe(id)
  const resultat = { ...places }
  for (const cle of [id, ...seances.map(s => s.cle)]) {
    const place = places[cle]
    if (place?.parcours !== 5) continue
    const detail = place.detail as { page?: number; reponses?: Record<string, unknown> } | undefined
    const page = detail?.page
    if (!page || !Number.isInteger(page) || page > 10 || page < (id === 'g5-17' ? 5 : 8)) continue
    const debut = page >= 8 ? 8 : 5
    const seance = seances.find(s => s.numero === (debut === 8 ? 3 : 2))!
    const decalage = seance.debut - debut
    const reponses: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(detail.reponses ?? {})) {
      const match = /^(\d+)(\.\d+[rcv]?)$/.exec(k)
      if (!match || +match[1] < debut || +match[1] > page) continue
      reponses[(+match[1] + decalage) + match[2]] = v
    }
    resultat[cle] = { ...place, parcours: 6, etape: page + decalage - 1, detail: { ...detail, page: page + decalage, reponses } }
  }
  return resultat
}

/** Les pilotes v4 avaient une seule sauvegarde. La page seule ne suffit pas
 * pour valider une séance car les nouvelles séances sont accessibles dans le désordre. */
export function seancesAnterieures(id: string, place?: Place) {
  if (versionParcours(id) !== 4 || place?.parcours !== 4) return []
  const p = parcoursPour(id)
  const { page, reponses } = p.reprendre(place.detail)
  return seancesDe(id).filter(s => {
    if (s.fin >= page) return false
    const exercices = p.exercices.filter(x => x.page >= s.debut && x.page <= s.fin)
    return exercices.length && exercices.every(x => Object.hasOwn(reponses, x.id))
  }).map(s => s.cle)
}
