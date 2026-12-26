import type { Entree } from './types'

const HEURE_DEBUT = 4
const deux = (n: number) => String(n).padStart(2, '0')

/** Jour d'étude au format AAAA-MM-JJ. Une journée commence à 4 h, heure locale. */
export function jourDe(date: Date): string {
  const d = new Date(date)
  if (d.getHours() < HEURE_DEBUT) d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`
}

/** Décale un jour AAAA-MM-JJ, sans dépendre des changements d'heure. */
export function decaler(jour: string, n: number): string {
  const d = new Date(`${jour}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 4 h du matin, le lendemain du jour d'étude de cette date. */
export function debutDuLendemain(date: Date): Date {
  const [a, m, j] = decaler(jourDe(date), 1).split('-').map(Number)
  return new Date(a, m - 1, j, HEURE_DEBUT)
}

export function joursAvant(examen: string, maintenant: Date): number {
  return Math.round((Date.parse(`${examen}T00:00:00Z`) - Date.parse(`${jourDe(maintenant)}T00:00:00Z`)) / 86_400_000)
}

/** Les deux prochaines sessions du JLPT. L'habitude est le premier dimanche de juillet et de décembre. */
export function prochainesSessions(maintenant: Date): [string, string] {
  const premierDimanche = (annee: number, mois: number) => {
    const premier = new Date(Date.UTC(annee, mois, 1))
    return decaler(premier.toISOString().slice(0, 10), (7 - premier.getUTCDay()) % 7)
  }
  const annee = maintenant.getFullYear()
  const [a, b] = [annee, annee + 1].flatMap((n) => [premierDimanche(n, 6), premierDimanche(n, 11)]).filter((d) => d >= jourDe(maintenant))
  return [a, b]
}

/** Nombre de blocs terminés par jour d'étude. */
export function blocsParJour(journal: Entree[]): Map<string, number> {
  const res = new Map<string, number>()
  const vus = new Set<string>()
  for (const e of journal) {
    if (e.resultat !== 'termine' || vus.has(e.bloc)) continue
    vus.add(e.bloc)
    const j = jourDe(new Date(e.date))
    res.set(j, (res.get(j) ?? 0) + 1)
  }
  return res
}

export interface LigneFeuille { jour: string; blocs: number }

/** Les jours du mois en cours, jusqu'à aujourd'hui. */
export function feuilleDuMois(journal: Entree[], maintenant: Date): LigneFeuille[] {
  const parJour = blocsParJour(journal)
  const aujourdhui = jourDe(maintenant)
  const res: LigneFeuille[] = []
  for (let j = `${aujourdhui.slice(0, 7)}-01`; j <= aujourdhui; j = decaler(j, 1)) res.push({ jour: j, blocs: parJour.get(j) ?? 0 })
  return res
}

/** Jours avec au moins un bloc terminé, sur les 7 derniers jours, aujourd'hui compris. */
export function joursActifs(journal: Entree[], maintenant: Date): number {
  const parJour = blocsParJour(journal)
  const fin = jourDe(maintenant)
  return Array.from({ length: 7 }, (_, i) => decaler(fin, -i)).filter((j) => parJour.has(j)).length
}
