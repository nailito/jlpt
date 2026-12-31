import type { Place } from '../reprise'
import { parcoursPour, seancesDe } from './moteur'

export const versionParcours = (id: string) => id === 'g5-1' ? 3 : id === 'g4-1' || id === 'g4-21' ? 4 : 5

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
