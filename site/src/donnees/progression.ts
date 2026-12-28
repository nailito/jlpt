import { baseDe, carteEcouteInitiale, cleEcoute, cleLire, estGrammaire, motDe, type Carte, type Rejouer } from '../logique/cartes'
import { lireEntree, lireReglages, reunirReglages } from '../logique/entree'
import type { ExamenEnCours } from '../logique/examen'
import { estLecon } from '../logique/lecons'
import { estExamen, estQuestion } from '../logique/questions'
import { REGLAGES_DEPART, type Entree, type Reglages } from '../logique/types'
import type { Base } from './base'

const FORMAT = 'jlpt-progression'

const compte = (e: Entree, r: Reglages) => !r.repartirDe || e.date > r.repartirDe

type Reponse = Omit<Entree, 'id' | 'appareil' | 'date'>

export interface Etat {
  /** Les réponses. */
  journal: Entree[]
  /** À part : signaler une question ne change rien aux exercices ni aux résultats. */
  signalements: Entree[]
  cartes: Map<string, Carte>
  reglages: Reglages
  aEnvoyer: number
  /** Mots dont la lecture a été regardée depuis leur dernière réponse, avec la date. Reste sur cet appareil. */
  aides: Map<string, string>
}

/** Tient la progression en mémoire, l'enregistre sur l'appareil et prévient les écrans. */
export class Progression {
  private parElement = new Map<string, Entree[]>()
  private ids = new Set<string>()
  private abonnes = new Set<() => void>()
  etat: Etat = { journal: [], signalements: [], cartes: new Map(), reglages: REGLAGES_DEPART, aEnvoyer: 0, aides: new Map() }

  private constructor(readonly base: Base, private rejouer: Rejouer, public appareil: string) {}

  static async ouvrir(base: Base, rejouer: Rejouer): Promise<Progression> {
    let appareil = await base.lireMeta<string>('appareil')
    if (!appareil) {
      appareil = crypto.randomUUID()
      await base.ecrireMeta('appareil', appareil)
    }
    const p = new Progression(base, rejouer, appareil)
    await p.recharger()
    return p
  }

  abonner = (f: () => void) => {
    this.abonnes.add(f)
    return () => { this.abonnes.delete(f) }
  }
  lire = () => this.etat

  private toutes = () => [...this.etat.journal, ...this.etat.signalements]

  private publier(plus: Partial<Etat>) {
    this.etat = { ...this.etat, ...plus }
    this.abonnes.forEach((f) => f())
  }

  private oublier(appareil: string) {
    this.appareil = appareil
    this.parElement.clear()
    this.ids.clear()
    this.etat = { journal: [], signalements: [], cartes: new Map(), reglages: REGLAGES_DEPART, aEnvoyer: 0, aides: new Map() }
  }

  /** Relit l'appareil : utile quand un autre onglet a ajouté des réponses, ou tout effacé. */
  async recharger(): Promise<void> {
    const appareil = await this.base.lireMeta<string>('appareil')
    if (appareil && appareil !== this.appareil) this.oublier(appareil)
    const reglages = lireReglages(await this.base.lireMeta('reglages')) ?? REGLAGES_DEPART
    if (reglages.repartirDe) await this.base.journal.filter((e) => !compte(e, reglages)).delete()
    const lignes: Entree[] = (await this.base.journal.toArray()).map(({ envoye: _, ...e }) => e)
    if (reglages.repartirDe !== this.etat.reglages.repartirDe) {
      // Remise à zéro : la mémoire repart des seules réponses qui comptent encore.
      lignes.push(...this.toutes().filter((e) => compte(e, reglages)))
      this.parElement.clear()
      this.ids.clear()
      this.etat = { ...this.etat, journal: [], signalements: [], cartes: new Map(), reglages }
    }
    this.publier({ reglages, aides: new Map(Object.entries(await this.base.lireMeta<Record<string, string>>('aides') ?? {}).filter(([, date]) => !reglages.repartirDe || date > reglages.repartirDe)) })
    this.integrer(lignes)
    this.oublierAides(this.etat.aides.keys())
    await this.recompter()
  }

  /** Ajoute des entrées en mémoire et recalcule seulement les cartes concernées. */
  private integrer(entrees: Entree[]) {
    const ajoutees = entrees.filter((e) => !this.ids.has(e.id) && this.ids.add(e.id))
    if (!ajoutees.length) return
    const signalements = ajoutees.filter((e) => e.resultat === 'signale'), neuves = ajoutees.filter((e) => e.resultat !== 'signale')
    const touches = new Set<string>()
    for (const e of neuves) {
      // Une question, une leçon ou un examen n'a pas de carte : ses résultats se lisent dans le journal.
      if (!e.element || estQuestion(e.element) || estLecon(e.element) || estExamen(e.element)) continue
      const l = this.parElement.get(e.element)
      if (l) l.push(e)
      else this.parElement.set(e.element, [e])
      touches.add(baseDe(e.element))
    }
    const cartes = new Map(this.etat.cartes)
    for (const base of touches) {
      const lire = this.rejouer(base, this.parElement.get(base) ?? [])
      if (lire) cartes.set(lire.cle, lire)
      if (estGrammaire(base)) continue
      const mot = motDe(base)
      const ecoute = this.rejouer(cleEcoute(mot), this.parElement.get(cleEcoute(mot)) ?? [])
        ?? (lire?.ecouteDepuis != null ? carteEcouteInitiale(mot, lire.ecouteDepuis) : null)
      if (ecoute) cartes.set(ecoute.cle, ecoute)
    }
    this.oublierAides([...touches].filter((b) => !estGrammaire(b)).map(motDe))
    this.publier({
      cartes,
      ...(neuves.length > 0 && { journal: [...this.etat.journal, ...neuves] }),
      ...(signalements.length > 0 && { signalements: [...this.etat.signalements, ...signalements] }),
    })
  }

  /** Une réponse donnée après l'appui efface l'aide. */
  private oublierAides(mots: Iterable<string>) {
    const finies = [...mots].filter((m) => this.parElement.get(cleLire(m))?.some((e) => e.date > (this.etat.aides.get(m) ?? '9')))
    if (finies.length) this.publier({ aides: new Map([...this.etat.aides].filter(([m]) => !finies.includes(m))) })
  }

  /** La lecture d'un mot affiché en kanji seul a été regardée : il sera redemandé plus tôt. */
  async regarder(mot: string): Promise<void> {
    this.publier({ aides: new Map(this.etat.aides).set(mot, new Date().toISOString()) })
    await this.base.ecrireMeta('aides', Object.fromEntries(this.etat.aides))
  }

  /** Enregistre une réponse et ses effets. Ils sont sur l'appareil quand la promesse se termine. */
  async ajouter(...reponses: Reponse[]): Promise<void> {
    await this.inscrire(reponses, async () => true)
  }

  /** Examen blanc commencé sur cet appareil, ou null. Une remise à zéro du compte l'annule. */
  async lireExamen(): Promise<ExamenEnCours | null> {
    const x = await this.base.lireMeta<ExamenEnCours>('examen')
    return x && x.graine === this.etat.reglages.repartirDe ? x : null
  }

  async ecrireExamen(x: ExamenEnCours | null): Promise<void> {
    if (x) await this.base.ecrireMeta('examen', x)
    else await this.base.meta.delete('examen')
  }

  /** Enregistre une copie et la suite de l'examen ensemble. Faux si un autre onglet l'a déjà rendue. */
  async rendreCopie(copie: Reponse[], suite: ExamenEnCours): Promise<boolean> {
    return this.inscrire(copie, async () => {
      const la = await this.base.lireMeta<ExamenEnCours>('examen')
      if (la?.id !== suite.id || la.rendues.length >= suite.rendues.length) return false
      await this.base.ecrireMeta('examen', suite)
      return true
    })
  }

  private async inscrire(reponses: Reponse[], permis: () => Promise<boolean>): Promise<boolean> {
    // Une horloge en retard sur celle de la remise à zéro ne doit pas faire ignorer une nouvelle réponse.
    const date = new Date(Math.max(Date.now(), Date.parse(this.etat.reglages.repartirDe ?? '1970-01-01') + 1)).toISOString()
    const entrees = reponses.map((e) => lireEntree({ ...e, id: crypto.randomUUID(), appareil: this.appareil, date, duree: Math.round(e.duree) }))
    if (entrees.some((e) => e === null)) throw new Error('Réponse invalide')
    // Tout ou rien : une faute et la carte qu'elle marque ne peuvent pas être séparées.
    const fait = await this.base.transaction('rw', this.base.journal, this.base.meta, async () => {
      if (!await permis()) return false
      await this.base.journal.bulkAdd((entrees as Entree[]).map((e) => ({ ...e, envoye: 0 as const })))
      return true
    })
    if (!fait) return false
    this.integrer(entrees as Entree[])
    this.publier({ aEnvoyer: this.etat.aEnvoyer + entrees.length })
    return true
  }

  /** Réunit des entrées venues d'ailleurs, sans jamais remplacer celles qui existent. */
  async fusionner(entrees: Entree[], envoye: 0 | 1): Promise<number> {
    const neuves = await this.base.transaction('rw', this.base.journal, async () => {
      const uniques = [...new Map(entrees.filter((e) => compte(e, this.etat.reglages)).map((e) => [e.id, e])).values()]
      const la = await this.base.journal.bulkGet(uniques.map((e) => e.id))
      const n = uniques.filter((_, i) => !la[i])
      await this.base.journal.bulkAdd(n.map((e) => ({ ...e, envoye })))
      if (envoye === 1) await this.base.journal.where('id').anyOf(uniques.filter((_, i) => la[i]?.envoye === 0).map((e) => e.id)).modify({ envoye: 1 })
      return n
    })
    this.integrer(neuves)
    await this.recompter()
    return neuves.length
  }

  async recompter(): Promise<void> {
    this.publier({ aEnvoyer: await this.base.journal.where('envoye').equals(0).count() })
  }

  async changerReglages(r: Partial<Omit<Reglages, 'modifieLe' | 'repartirDe'>>): Promise<void> {
    await this.poserReglages({ ...this.etat.reglages, ...r, modifieLe: new Date().toISOString() })
  }

  async poserReglages(r: Reglages): Promise<void> {
    const propre = lireReglages(r)
    if (!propre) throw new Error('Réglage invalide')
    // Un autre onglet a pu remettre à zéro entre-temps.
    const final = await this.base.transaction('rw', this.base.meta, async () => {
      const la = lireReglages(await this.base.lireMeta('reglages'))
      const f = la ? { ...propre, repartirDe: reunirReglages(la, propre).repartirDe } : propre
      await this.base.ecrireMeta('reglages', f)
      return f
    })
    if (final.repartirDe !== this.etat.reglages.repartirDe) await this.recharger()
    else this.publier({ reglages: final })
  }

  /**
   * Oublie toutes les réponses données jusqu'ici et garde les réglages. La date voyage avec les réglages :
   * chaque appareil du compte retire les anciennes réponses à sa prochaine synchronisation.
   */
  async remettreAZero(): Promise<void> {
    const maintenant = new Date().toISOString()
    // Une réponse peut porter une date un peu en avance, si l'horloge d'un autre appareil l'était.
    const repartirDe = this.toutes().reduce((d, e) => (e.date > d ? e.date : d), maintenant)
    await this.poserReglages({ ...this.etat.reglages, modifieLe: maintenant, repartirDe })
  }

  exporter(): string {
    return JSON.stringify({ format: FORMAT, version: 1, exporteLe: new Date().toISOString(), reglages: this.etat.reglages, journal: this.toutes() })
  }

  /** Vérifie tout le fichier avant de toucher à quoi que ce soit. */
  async importer(texte: string): Promise<number> {
    let d: unknown
    try { d = JSON.parse(texte) } catch { throw new Error('Ce fichier n’est pas lisible. Rien n’a été modifié.') }
    const f = d as { format?: unknown; version?: unknown; journal?: unknown; reglages?: unknown } | null
    if (f?.format !== FORMAT || f.version !== 1 || !Array.isArray(f.journal)) throw new Error('Ce fichier ne vient pas de ce site. Rien n’a été modifié.')
    const journal = f.journal.map(lireEntree)
    const reglages = lireReglages(f.reglages)
    if (!reglages || journal.some((e) => e === null)) throw new Error('Ce fichier est abîmé. Rien n’a été modifié.')
    const n = await this.fusionner(journal as Entree[], 0)
    if (reglages.modifieLe > this.etat.reglages.modifieLe) await this.poserReglages(reglages)
    return n
  }

  /** Efface la progression de cet appareil. Ce qui est dans le compte n'est pas touché. `siEnvoye` : ne fait rien s'il reste une réponse à envoyer. */
  async effacer(siEnvoye = false): Promise<void> {
    // Un nouveau nom d'appareil donne un autre tirage du test de niveau.
    const appareil = crypto.randomUUID()
    const fait = await this.base.transaction('rw', this.base.journal, this.base.meta, this.base.livrets, async () => {
      if (siEnvoye && await this.base.journal.where('envoye').equals(0).count()) return false
      await this.base.journal.clear()
      await this.base.livrets.clear()
      await this.base.ecrireMeta('appareil', appareil)
      await this.base.meta.where('cle').anyOf('reglages', 'aides', 'examen', 'proprietaire', 'autreCompte', 'curseur', 'versionJournal').delete()
      return true
    })
    if (fait) this.oublier(appareil)
    await this.recharger()
  }
}

