import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { lireEntree, lireReglages } from '../logique/entree'
import type { Entree } from '../logique/types'
import type { Distant } from './synchro'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Absent tant que Supabase n'est pas configuré : le site marche alors sur l'appareil seulement. */
export const client: SupabaseClient | null = url && cle ? createClient(url, cle) : null

export function creerDistant(c: SupabaseClient): Distant {
  return {
    async utilisateur() {
      const { data, error } = await c.auth.getSession()
      if (error) throw error
      return data.session?.user.id ?? null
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
