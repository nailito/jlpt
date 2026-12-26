import type { Entree, Reglages } from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TYPES = ['revisions', 'nouveaux', 'tri', 'grammaire', 'questions', 'lecture', 'ecoute', 'test']
const RESULTATS = ['rate', 'difficile', 'su', 'connu', 'a_apprendre', 'juste', 'faux', 'signale', 'termine']

function dateValide(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))
}

/** Une question reçoit « juste » ou « faux », une carte reçoit une note. */
function elementValide(element: string, resultat: string): boolean {
  if (resultat === 'termine') return true
  // Une leçon est finie, déclarée déjà sue, ou remise à faire.
  if (/^lecon:.+/.test(element)) return resultat === 'connu' || resultat === 'a_apprendre'
  if (/^q:.+/.test(element)) return ['juste', 'faux', 'signale'].includes(resultat)
  return /^(mot|gram):.+/.test(element) && resultat !== 'juste' && resultat !== 'faux'
}

/** Renvoie une entrée propre, ou null si une valeur est anormale. */
export function lireEntree(v: unknown): Entree | null {
  if (typeof v !== 'object' || v === null) return null
  const e = v as Record<string, unknown>
  const ok =
    typeof e.id === 'string' && UUID.test(e.id) &&
    typeof e.bloc === 'string' && UUID.test(e.bloc) &&
    typeof e.appareil === 'string' && e.appareil.length <= 64 &&
    dateValide(e.date) &&
    TYPES.includes(e.typeBloc as string) &&
    RESULTATS.includes(e.resultat as string) &&
    typeof e.element === 'string' && e.element.length <= 200 &&
    elementValide(e.element, e.resultat as string) &&
    Number.isInteger(e.duree) && (e.duree as number) >= 0 && (e.duree as number) <= 3_600_000
  if (!ok) return null
  return {
    id: (e.id as string).toLowerCase(), appareil: e.appareil as string, date: new Date(e.date as string).toISOString(),
    bloc: (e.bloc as string).toLowerCase(), typeBloc: e.typeBloc as Entree['typeBloc'], element: e.element as string,
    resultat: e.resultat as Entree['resultat'], duree: e.duree as number,
  }
}

export function lireReglages(v: unknown): Reglages | null {
  if (typeof v !== 'object' || v === null) return null
  const r = v as Record<string, unknown>
  const ok =
    (r.niveauVise === 'N4' || r.niveauVise === 'N3') &&
    (r.acquis === undefined || r.acquis === 'N5' || r.acquis === 'N4') &&
    Number.isInteger(r.objectif) && (r.objectif as number) >= 1 && (r.objectif as number) <= 20 &&
    typeof r.dateExamen === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.dateExamen) && !Number.isNaN(Date.parse(r.dateExamen)) &&
    (r.retracer === undefined || typeof r.retracer === 'boolean') &&
    dateValide(r.modifieLe) && (r.repartirDe === undefined || dateValide(r.repartirDe))
  if (!ok) return null
  return {
    niveauVise: r.niveauVise as Reglages['niveauVise'], objectif: r.objectif as number, dateExamen: r.dateExamen as string, modifieLe: r.modifieLe as string,
    // Le niveau visé ne peut pas être déjà acquis.
    ...(r.acquis !== undefined && { acquis: r.niveauVise === 'N4' ? 'N5' : (r.acquis as Reglages['acquis']) }),
    ...(r.retracer === true && { retracer: true as const }),
    ...(r.repartirDe !== undefined && { repartirDe: new Date(r.repartirDe as string).toISOString() }),
  }
}

/** Les réglages les plus récents l'emportent, mais une remise à zéro n'est jamais perdue. */
export function reunirReglages(a: Reglages, b: Reglages): Reglages {
  const recent = b.modifieLe > a.modifieLe ? b : a
  const repartirDe = [a.repartirDe, b.repartirDe].filter((d) => d !== undefined).sort().pop()
  return repartirDe === recent.repartirDe ? recent : { ...recent, repartirDe }
}
