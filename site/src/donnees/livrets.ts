import type { SupabaseClient } from '@supabase/supabase-js'
import { NOMS_LIVRETS, ouvrirPaquet, type NomLivret, type Paquet } from '../logique/livrets'
import type { Base } from './base'

/** Espace privé : chaque compte ne voit que son dossier (supabase/livrets.sql). */
const ESPACE = 'livrets'

async function dossier(c: SupabaseClient | null): Promise<string | null> {
  const { data } = c ? await c.auth.getSession() : { data: { session: null } }
  return data.session?.user.id ?? null
}

/** Livrets de cet appareil et du compte. Hors ligne : ceux de l'appareil. */
export async function listerLivrets(base: Base, c: SupabaseClient | null): Promise<{ nom: NomLivret; compte: boolean }[]> {
  const ici = new Set<string>(await base.livrets.toCollection().primaryKeys())
  const moi = await dossier(c).catch(() => null)
  const { data } = moi ? await c!.storage.from(ESPACE).list(moi) : { data: null }
  const la = new Set((data ?? []).map((f) => f.name.replace('.livret', '')))
  return NOMS_LIVRETS.filter((n) => ici.has(n) || la.has(n)).map((nom) => ({ nom, compte: la.has(nom) }))
}

/** Vérifie le fichier, l'envoie dans le compte et le garde sur l'appareil. */
export async function ajouterLivret(base: Base, c: SupabaseClient | null, fichier: Blob): Promise<NomLivret> {
  const { nom } = await ouvrirPaquet(fichier)
  const moi = await dossier(c)
  if (!moi) throw new Error('Connecte-toi d’abord : les livrets se rangent dans ton compte.')
  const { error } = await c!.storage.from(ESPACE).upload(`${moi}/${nom}.livret`, fichier, { upsert: true, contentType: 'application/octet-stream' })
  if (error) throw new Error(/bucket not found|row-level security/i.test(error.message) ? 'L’espace privé n’existe pas encore dans Supabase.' : 'L’envoi n’a pas marché. Réessaie.')
  await base.livrets.put({ nom, fichier })
  return nom
}

/** Ouvre un livret. S'il n'est que dans le compte, il est téléchargé une fois, puis marche hors ligne. */
export async function lireLivret(base: Base, c: SupabaseClient | null, nom: NomLivret): Promise<Paquet> {
  const ici = await base.livrets.get(nom)
  if (ici) return ouvrirPaquet(ici.fichier)
  const moi = await dossier(c)
  const { data, error } = moi ? await c!.storage.from(ESPACE).download(`${moi}/${nom}.livret`) : { data: null, error: null }
  if (error || !data) throw new Error('Le livret ne se charge pas. Vérifie ta connexion.')
  const p = await ouvrirPaquet(data)
  // Sans place libre, il sert quand même cette fois-ci.
  await base.livrets.put({ nom, fichier: data }).catch(() => {})
  return p
}
