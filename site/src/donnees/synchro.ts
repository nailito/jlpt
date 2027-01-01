import { estNeuf } from '../logique/acces'
import { reunirReglages } from '../logique/entree'
import type { Entree, Reglages } from '../logique/types'
import type { Progression } from './progression'

/** Ce que la synchronisation attend du serveur. */
export interface Distant {
  /** Identifiant du compte connecté, ou null. */
  utilisateur(): Promise<string | null>
  /** Le compte connecté gère les autres. Absent : non. */
  admin?(): Promise<boolean>
  /** Ajoute des réponses. Une réponse déjà présente est ignorée. */
  envoyer(utilisateur: string, entrees: Entree[]): Promise<void>
  /** Réponses dont le numéro est supérieur à `apres`, dans l'ordre. Liste vide quand il n'y en a plus. */
  recevoir(apres: number): Promise<{ entrees: Entree[]; curseur: number }>
  lireReglages(): Promise<Reglages | null>
  ecrireReglages(utilisateur: string, r: Reglages): Promise<void>
}

export type ResultatSynchro =
  | { etat: 'ok'; recues: number; envoyees: number }
  | { etat: 'deconnecte' }
  | { etat: 'autre_compte' }
  | { etat: 'admin' }
  | { etat: 'erreur'; message: string }

const PAQUET = 500
/** On relit un peu en arrière : deux appareils peuvent écrire au même moment. */
const MARGE = 200
/** À augmenter quand le journal ou les réglages acceptent du nouveau : l'appareil relit alors ce que son ancienne version avait ignoré. */
export const VERSION_JOURNAL = 7

export async function synchroniser(p: Progression, distant: Distant): Promise<ResultatSynchro> {
  try {
    const moi = await distant.utilisateur()
    if (!moi) {
      await p.base.ecrireMeta('autreCompte', false)
      return { etat: 'deconnecte' }
    }
    // Il n'a pas de progression : l'appareil et ce qu'il contient ne deviennent pas les siens.
    if (await distant.admin?.()) return { etat: 'admin' }
    let proprietaire = await p.base.lireMeta<string>('proprietaire')
    if (proprietaire && proprietaire !== moi) {
      // La session précédente a pu se perdre sans « Se déconnecter ». Tout est dans l'autre compte : sa copie laisse la place.
      await p.effacer(true)
      proprietaire = await p.base.lireMeta<string>('proprietaire')
    }
    // Il reste des réponses que l'autre compte n'a pas reçues : la personne décide.
    const autre = !!proprietaire && proprietaire !== moi
    // Gardé sur l'appareil : hors ligne, rien d'autre ne dirait qui est connecté.
    await p.base.ecrireMeta('autreCompte', autre)
    if (autre) return { etat: 'autre_compte' }
    if (!proprietaire) await p.base.ecrireMeta('proprietaire', moi)

    // Avant les réponses : une remise à zéro faite ailleurs dit lesquelles comptent encore.
    const aRelire = (await p.base.lireMeta<number>('versionJournal')) !== VERSION_JOURNAL
    const la = await distant.lireReglages()
    if (la) {
      const ici = p.etat.reglages
      // À date égale, ce sont les mêmes réglages : ceux du serveur sont complets, l'ancienne version a pu en retirer.
      const reunis = aRelire && la.modifieLe === ici.modifieLe ? reunirReglages(la, ici) : reunirReglages(ici, la)
      if (reunis !== p.etat.reglages) await p.poserReglages(reunis)
    }

    let envoyees = 0
    for (;;) {
      const lot = await p.base.journal.where('envoye').equals(0).limit(PAQUET).toArray()
      if (!lot.length) break
      await distant.envoyer(moi, lot.map(({ envoye: _, ...e }) => e))
      await p.base.journal.where('id').anyOf(lot.map((e) => e.id)).modify({ envoye: 1 })
      envoyees += lot.length
    }

    let recues = 0
    if (aRelire) await p.base.ecrireMeta('curseur', 0)
    let curseur = (await p.base.lireMeta<number>('curseur')) ?? 0
    let apres = Math.max(0, curseur - MARGE)
    for (;;) {
      const r = await distant.recevoir(apres)
      if (r.curseur <= apres) break
      recues += await p.fusionner(r.entrees, 1)
      apres = r.curseur
      if (apres > curseur) await p.base.ecrireMeta('curseur', (curseur = apres))
    }
    await p.base.ecrireMeta('versionJournal', VERSION_JOURNAL)

    const ici = p.etat.reglages
    if (Date.parse(ici.modifieLe) > 0 && (!la || ici.modifieLe > la.modifieLe || ici.repartirDe !== la.repartirDe)) await distant.ecrireReglages(moi, ici)

    await p.recompter()
    return { etat: 'ok', recues, envoyees }
  } catch (e) {
    await p.recompter().catch(() => {})
    return { etat: 'erreur', message: String((e as { message?: unknown } | null)?.message ?? 'Erreur inconnue') }
  }
}

/**
 * Se déconnecter : tout envoyer, fermer la session, puis effacer la copie de cet appareil.
 * Si l'envoi échoue, rien n'est effacé et la session reste ouverte.
 */
export async function quitter(p: Progression, distant: Distant, fermer: () => Promise<unknown>): Promise<ResultatSynchro> {
  const r = await synchroniser(p, distant)
  try {
    // La progression présente est celle de quelqu'un d'autre : on la laisse. Hors ligne, seul l'appareil le sait.
    const autre = await p.base.lireMeta<boolean>('autreCompte')
    const vide = estNeuf(p.etat)
    if (r.etat === 'erreur' && !autre && !vide) return r
    await fermer()
    if (await distant.utilisateur()) return { etat: 'erreur', message: 'La session ne s’est pas fermée' }
    if (autre) await p.base.ecrireMeta('autreCompte', false)
    else if (r.etat === 'ok' || vide) await p.effacer(true)
    return { etat: 'deconnecte' }
  } catch (e) {
    return { etat: 'erreur', message: String((e as { message?: unknown } | null)?.message ?? 'Erreur inconnue') }
  }
}
