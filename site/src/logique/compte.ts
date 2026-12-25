/** Supabase veut une adresse. « .invalid » n'appartient à personne : aucun message ne peut y être envoyé ni lu par un tiers. */
const DOMAINE = '@jlpt.invalid'

export function adresseDe(identifiant: string): string {
  const i = identifiant.trim().toLowerCase()
  return i.includes('@') ? i : i + DOMAINE
}

export function pseudoDe(adresse: string): string {
  return adresse.endsWith(DOMAINE) ? adresse.slice(0, -DOMAINE.length) : adresse
}
