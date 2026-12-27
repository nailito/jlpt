import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { adresseDe, messageAuth, pseudoDe } from '../logique/compte'
import { lireEntree, lireReglages } from '../logique/entree'
import type { Entree } from '../logique/types'
import type { Distant } from './synchro'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Absent tant que Supabase n'est pas configuré : le site marche alors sur l'appareil seulement. */
export const client: SupabaseClient | null = url && cle ? createClient(url, cle) : null

/** Renvoie le message à montrer, ou null si la personne est connectée. */
export async function connecter(c: SupabaseClient, pseudo: string, motDePasse: string): Promise<string | null> {
  const { error } = await c.auth.signInWithPassword({ email: adresseDe(pseudo), password: motDePasse })
  return error && messageAuth(error)
}

export async function creerCompte(c: SupabaseClient, pseudo: string, motDePasse: string, invitation: string): Promise<string | null> {
  const { data, error } = await c.auth.signUp({ email: adresseDe(pseudo), password: motDePasse, options: { data: { invitation } } })
  // Sans session, Supabase attend une confirmation par e-mail que personne ne peut recevoir.
  return error || !data.session ? messageAuth(error ?? { message: '' }) : null
}

/** Supabase déconnecte les autres appareils du compte. */
export async function changerMotDePasse(c: SupabaseClient, motDePasse: string): Promise<string | null> {
  const { error } = await c.auth.updateUser({ password: motDePasse })
  return error && messageAuth(error)
}

export function creerDistant(c: SupabaseClient): Distant {
  return {
    async utilisateur() {
      const { data, error } = await c.auth.getSession()
      if (error) throw error
      return data.session?.user.id ?? null
    },
    async admin() {
      const { data, error } = await c.auth.getSession()
      if (error) throw error
      return data.session?.user.app_metadata?.admin === true
    },
    async envoyer(utilisateur, entrees) {
      const { error } = await c.from('journal').upsert(
        entrees.map((e) => ({
          user_id: utilisateur, id: e.id, appareil: e.appareil, date: e.date, bloc: e.bloc,
          type_bloc: e.typeBloc, element: e.element, resultat: e.resultat, duree: e.duree,
        })),
        { onConflict: 'user_id,id', ignoreDuplicates: true },
      )
      if (error) throw error
    },
    async recevoir(apres) {
      const { data, error } = await c.from('journal')
        .select('numero,id,appareil,date,bloc,type_bloc,element,resultat,duree')
        .gt('numero', apres).order('numero').limit(1000)
      if (error) throw error
      const entrees = data.map((l) => lireEntree({ ...l, typeBloc: l.type_bloc })).filter((e): e is Entree => e !== null)
      return { entrees, curseur: data.length ? Number(data[data.length - 1].numero) : apres }
    },
    async lireReglages() {
      const { data, error } = await c.from('reglages').select('donnees').maybeSingle()
      if (error) throw error
      return data ? lireReglages(data.donnees) : null
    },
    async ecrireReglages(utilisateur, r) {
      const { error } = await c.from('reglages').upsert({ user_id: utilisateur, donnees: r }, { onConflict: 'user_id' })
      if (error) throw error
    },
  }
}

export interface CompteGere {
  id: string
  pseudo: string
  creeLe: string
  niveau: string | null
  reponses: number
  derniere: string | null
}

/** Gestion des comptes. La base vérifie elle-même le droit à chaque appel : voir supabase/schema.sql. */
export function creerGestion(c: SupabaseClient) {
  /** Lève une erreur dont le message peut être montré tel quel. */
  const appeler = async (fonction: string, p?: Record<string, string>) => {
    const { data, error } = await c.rpc(fonction, p)
    if (error) throw new Error(messageAuth(error))
    return data
  }
  return {
    async comptes(): Promise<CompteGere[]> {
      const lignes = await appeler('admin_comptes') as { id: string; adresse: string; cree_le: string; niveau: string | null; reponses: number; derniere: string | null }[]
      return lignes.map((l) => ({ id: l.id, pseudo: pseudoDe(l.adresse ?? ''), creeLe: l.cree_le, niveau: l.niveau, reponses: l.reponses, derniere: l.derniere }))
    },
    invitation: async () => (await appeler('admin_invitation') as string | null) ?? '',
    renommer: (compte: string, pseudo: string) => appeler('admin_renommer', { compte, pseudo }),
    changerMotDePasse: (compte: string, motDePasse: string) => appeler('admin_mot_de_passe', { compte, mot_de_passe: motDePasse }),
    supprimer: (compte: string) => appeler('admin_supprimer', { compte }),
    changerInvitation: (nouveau: string) => appeler('admin_changer_invitation', { nouveau }),
  }
}
