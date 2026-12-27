/** Supabase veut une adresse. « .invalid » n'appartient à personne : aucun message ne peut y être envoyé ni lu par un tiers. */
const DOMAINE = '@jlpt.invalid'

export function adresseDe(identifiant: string): string {
  const i = identifiant.trim().toLowerCase()
  return i.includes('@') ? i : i + DOMAINE
}

export function pseudoDe(adresse: string): string {
  return adresse.endsWith(DOMAINE) ? adresse.slice(0, -DOMAINE.length) : adresse
}

/** Les mêmes règles sont dans supabase/schema.sql. */
export const pseudoValable = (pseudo: string) => /^[a-z0-9_-]{3,20}$/.test(pseudo.trim().toLowerCase())
export const LONGUEUR_MOT_DE_PASSE = 8

export const REGLE_PSEUDO = 'Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.'
const REGLE_MOT_DE_PASSE = `Le mot de passe doit avoir au moins ${LONGUEUR_MOT_DE_PASSE} caractères.`
const MESSAGES: Record<string, string> = {
  AuthRetryableFetchError: 'Pas de réseau. Réessaie une fois connecté.',
  user_already_exists: 'Ce pseudo est déjà pris.',
  code_invalide: 'Ce code d’invitation n’est pas le bon.',
  pseudo_invalide: REGLE_PSEUDO,
  weak_password: REGLE_MOT_DE_PASSE,
  over_request_rate_limit: 'Trop d’essais. Réessaie dans quelques minutes.',
  invalid_credentials: 'Pseudo ou mot de passe incorrect.',
  same_password: 'C’est déjà ton mot de passe.',
  reauthentication_needed: 'Déconnecte-toi, reconnecte-toi, puis réessaie.',
  pseudo_pris: 'Ce pseudo est déjà pris.',
  code_trop_court: 'Le code doit avoir au moins 8 caractères.',
  compte_introuvable: 'Ce compte n’existe plus.',
  compte_protege: 'Ce compte ne se modifie pas ici.',
  acces_refuse: 'Ce compte n’a pas le droit de gérer les autres.',
  signup_disabled: 'La création de compte est fermée pour l’instant.',
}

/** Une erreur de Supabase, ou un refus de verifier_invitation qui arrive dans `message`. */
export const messageAuth = (e: { name?: string; code?: string; message: string }) =>
  MESSAGES[e.code ?? ''] ?? MESSAGES[e.message] ?? MESSAGES[e.name ?? ''] ?? 'Ça n’a pas marché. Réessaie.'

export const refusMotDePasse = (motDePasse: string) => (motDePasse.length < LONGUEUR_MOT_DE_PASSE ? REGLE_MOT_DE_PASSE : null)

/** Ce qui empêche de créer le compte, avant tout envoi. */
export const refusCreation = (pseudo: string, motDePasse: string) =>
  !pseudoValable(pseudo) ? REGLE_PSEUDO : refusMotDePasse(motDePasse)
