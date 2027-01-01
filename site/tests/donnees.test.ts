import 'fake-indexeddb/auto'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Base } from '../src/donnees/base'
import { Progression } from '../src/donnees/progression'
import { quitter, synchroniser, type Distant } from '../src/donnees/synchro'
import { cleEcoute, cleLire, creerCalcul, type Rejouer } from '../src/logique/cartes'
import type { Entree, Reglages } from '../src/logique/types'
import { entree, JOUR, T0, uuid } from './outils'

let rejouer: Rejouer
let n = 0
beforeAll(async () => { rejouer = await creerCalcul() })
const ouvrir = (nom = `t${++n}`) => Progression.ouvrir(new Base(nom), rejouer)
const M = 'mot:犬|いぬ'
const rep = (p: Progression, resultat: Entree['resultat'], element = M) => p.ajouter({ bloc: uuid(), typeBloc: 'revisions', element, resultat, duree: 1234.5 })

class Serveur {
  lignes: { numero: number; user: string; e: Entree }[] = []
  reglages = new Map<string, Reglages>()
  coupures = 0
  page = 3
  pour(user: string | null): Distant {
    return {
      utilisateur: async () => user,
      envoyer: async (u, entrees) => {
        for (const e of entrees) if (!this.lignes.some((l) => l.user === u && l.e.id === e.id)) this.lignes.push({ numero: this.lignes.length + 1, user: u, e })
        // Le serveur a tout reçu, mais la réponse se perd.
        if (this.coupures-- > 0) throw new Error('Réseau coupé')
      },
      recevoir: async (apres) => {
        const l = this.lignes.filter((x) => x.user === user && x.numero > apres).slice(0, this.page)
        return { entrees: l.map((x) => x.e), curseur: l.length ? l[l.length - 1].numero : apres }
      },
      lireReglages: async () => this.reglages.get(user!) ?? null,
      ecrireReglages: async (u, r) => { this.reglages.set(u, r) },
    }
  }
}

describe('sur l’appareil', () => {
  it('garde chaque réponse, même si le bloc est abandonné', async () => {
    const p = await ouvrir('garde')
    await rep(p, 'su'); await rep(p, 'rate')
    const q = await ouvrir('garde')
    expect(q.etat.journal).toHaveLength(2)
    expect(q.etat.cartes).toEqual(p.etat.cartes)
    expect(q.etat.aEnvoyer).toBe(2)
    expect(q.appareil).toBe(p.appareil)
  })
  it('retient un mot regardé jusqu’à sa prochaine réponse', async () => {
    const p = await ouvrir('regarde'), mot = '犬|いぬ'
    await rep(p, 'su')
    await new Promise((r) => setTimeout(r, 5))
    await p.regarder(mot)
    const q = await ouvrir('regarde')
    expect([...q.etat.aides.keys()]).toEqual([mot])
    expect(q.etat.journal).toHaveLength(1)
    await new Promise((r) => setTimeout(r, 5))
    await rep(q, 'su')
    expect(q.etat.aides.size).toBe(0)
    expect((await ouvrir('regarde')).etat.aides.size).toBe(0)
    await q.regarder(mot)
    await q.remettreAZero()
    expect((await ouvrir('regarde')).etat.aides.size).toBe(0)
  })
  it('exporte puis importe à l’identique, sans doublon', async () => {
    const p = await ouvrir()
    await rep(p, 'su'); await rep(p, 'difficile', 'mot:猫|ねこ'); await p.changerReglages({ objectif: 3 })
    const q = await ouvrir()
    expect(await q.importer(p.exporter())).toBe(2)
    expect(await q.importer(p.exporter())).toBe(0)
    expect(q.etat.cartes).toEqual(p.etat.cartes)
    expect(q.etat.reglages.objectif).toBe(3)
  })
  it('enregistre une faute et la carte qu’elle marque ensemble, ou rien', async () => {
    const p = await ouvrir()
    const bloc = { bloc: uuid(), typeBloc: 'questions' as const, duree: 10 }
    await p.ajouter({ ...bloc, element: 'q:a', resultat: 'faux' }, { ...bloc, element: M, resultat: 'rate' })
    expect([...p.etat.cartes.keys()]).toEqual([M])
    expect([p.etat.journal.length, p.etat.aEnvoyer]).toEqual([2, 2])
    await expect(p.ajouter({ ...bloc, element: 'q:a', resultat: 'faux' }, { ...bloc, element: M, resultat: 'juste' })).rejects.toThrow('invalide')
    expect(await p.base.journal.count()).toBe(2)
  })
  it('refuse un fichier abîmé sans rien changer', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    const avant = p.etat
    const bon = JSON.parse(p.exporter())
    const mauvais = ['{', 'null', '[]', '{}', JSON.stringify({ ...bon, version: 9 }),
      JSON.stringify({ ...bon, journal: [entree(M, 'su', T0), { ...entree(M, 'su', T0), date: 'hier' }] }),
      JSON.stringify({ ...bon, journal: [entree(M, 'su', T0), { ...entree(M, 'su', T0), resultat: 'x' }] }),
      JSON.stringify({ ...bon, reglages: { objectif: -1 } })]
    for (const m of mauvais) await expect(p.importer(m)).rejects.toThrow('Rien n’a été modifié')
    expect(p.etat).toBe(avant)
    expect(await p.base.journal.count()).toBe(1)
  })
  it('crée la carte à l’oreille quand le mot tient 7 jours', async () => {
    const p = await ouvrir()
    await p.fusionner([entree(M, 'su', T0), entree(M, 'su', T0 + 5 * JOUR)], 0)
    expect(p.etat.cartes.get(cleLire('犬|いぬ'))!.intervalle).toBeGreaterThanOrEqual(7)
    expect(p.etat.cartes.get(cleEcoute('犬|いぬ'))!.etat).toBe('a_ecouter')
  })
})

describe('synchronisation', () => {
  let s: Serveur
  beforeEach(() => { s = new Serveur() })

  it('réunit deux appareils qui ont travaillé hors ligne', async () => {
    const mac = await ouvrir(), tel = await ouvrir()
    await rep(mac, 'su'); await rep(tel, 'rate'); await rep(mac, 'su'); await rep(tel, 'su', 'mot:猫|ねこ')
    for (const p of [mac, tel, mac]) expect((await synchroniser(p, s.pour('moi'))).etat).toBe('ok')
    expect(mac.etat.journal).toHaveLength(4)
    expect(mac.etat.cartes).toEqual(tel.etat.cartes)
    expect([mac.etat.aEnvoyer, tel.etat.aEnvoyer]).toEqual([0, 0])
  })
  it('reprend après une coupure sans compter deux fois', async () => {
    const p = await ouvrir()
    await rep(p, 'su'); await rep(p, 'su')
    s.coupures = 1
    expect(await synchroniser(p, s.pour('moi'))).toEqual({ etat: 'erreur', message: 'Réseau coupé' })
    expect(p.etat.aEnvoyer).toBe(2)
    expect((await synchroniser(p, s.pour('moi'))).etat).toBe('ok')
    expect([s.lignes.length, p.etat.journal.length, p.etat.aEnvoyer]).toEqual([2, 2, 0])
  })
  it('reçoit tout quand il y a plusieurs pages', async () => {
    const a = await ouvrir(), b = await ouvrir()
    for (let i = 0; i < 10; i++) await rep(a, 'su', `mot:${i}|a`)
    await synchroniser(a, s.pour('moi'))
    expect(await synchroniser(b, s.pour('moi'))).toEqual({ etat: 'ok', recues: 10, envoyees: 0 })
    expect(await synchroniser(b, s.pour('moi'))).toEqual({ etat: 'ok', recues: 0, envoyees: 0 })
  })
  it('refuse de mélanger deux comptes', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    await synchroniser(p, s.pour('moi'))
    await rep(p, 'su')
    expect(await synchroniser(p, s.pour('autre'))).toEqual({ etat: 'autre_compte' })
    expect(s.lignes.filter((l) => l.user === 'autre')).toEqual([])
    expect(p.etat.journal).toHaveLength(2)
    await p.effacer()
    expect((await synchroniser(p, s.pour('autre'))).etat).toBe('ok')
    expect(p.etat.journal).toEqual([])
  })
  it('change de compte sans rien demander quand tout est déjà envoyé, même après l’admin', async () => {
    const p = await ouvrir(), ailleurs = await ouvrir()
    await rep(ailleurs, 'su', 'mot:猫|ねこ')
    await synchroniser(ailleurs, s.pour('perso'))
    await rep(p, 'su'); await rep(p, 'su')
    await synchroniser(p, s.pour('ancien'))
    // La session de l'ancien compte s'est perdue sans « Se déconnecter » : sa copie est restée.
    await synchroniser(p, s.pour(null))
    expect(await synchroniser(p, { ...s.pour('admin'), admin: async () => true })).toEqual({ etat: 'admin' })
    expect(await synchroniser(p, s.pour('perso'))).toEqual({ etat: 'ok', recues: 1, envoyees: 0 })
    expect(p.etat.journal.map((e) => e.element)).toEqual(['mot:猫|ねこ'])
    expect([s.lignes.filter((l) => l.user === 'ancien').length, s.lignes.filter((l) => l.user === 'perso').length]).toEqual([2, 1])
  })
  it('retient qu’un autre compte est connecté, jusqu’à ce qu’il parte ou que l’appareil soit effacé', async () => {
    const p = await ouvrir()
    const bloque = () => p.base.lireMeta<boolean>('autreCompte')
    await rep(p, 'su')
    await synchroniser(p, s.pour('moi'))
    expect(await bloque()).toBeFalsy()
    await rep(p, 'su')
    await synchroniser(p, s.pour('autre'))
    expect(await bloque()).toBe(true)
    await synchroniser(p, s.pour(null))
    expect(await bloque()).toBeFalsy()
    await synchroniser(p, s.pour('autre'))
    await synchroniser(p, s.pour('moi'))
    expect(await bloque()).toBeFalsy()
    await rep(p, 'su')
    await synchroniser(p, s.pour('autre'))
    await p.effacer()
    expect(await bloque()).toBeFalsy()
  })
  it('ne fait rien sans connexion au compte', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    expect(await synchroniser(p, s.pour(null))).toEqual({ etat: 'deconnecte' })
    expect(p.etat.aEnvoyer).toBe(1)
  })
  it('garde le réglage le plus récent', async () => {
    const a = await ouvrir(), b = await ouvrir()
    await a.changerReglages({ objectif: 4 })
    await synchroniser(a, s.pour('moi')); await synchroniser(b, s.pour('moi'))
    expect(b.etat.reglages.objectif).toBe(4)
    await new Promise((r) => setTimeout(r, 5))
    await b.changerReglages({ objectif: 1 })
    await synchroniser(b, s.pour('moi')); await synchroniser(a, s.pour('moi'))
    expect(a.etat.reglages.objectif).toBe(1)
  })
  it('partage un réglage facultatif entre appareils, et son retrait aussi', async () => {
    const a = await ouvrir(), b = await ouvrir()
    await a.changerReglages({ niveauVise: 'N3', retracer: false })
    await synchroniser(a, s.pour('moi')); await synchroniser(b, s.pour('moi'))
    expect(b.etat.reglages.retracer).toBe(false)
    await new Promise((r) => setTimeout(r, 5))
    await b.changerReglages({ retracer: undefined })
    await synchroniser(b, s.pour('moi')); await synchroniser(a, s.pour('moi'))
    expect(a.etat.reglages).not.toHaveProperty('retracer')
  })
  it('retrouve un réglage que l’ancienne version avait ignoré', async () => {
    const a = await ouvrir(), b = await ouvrir()
    await a.changerReglages({ retracer: false })
    await synchroniser(a, s.pour('moi')); await synchroniser(b, s.pour('moi'))
    expect(b.etat.reglages.retracer).toBe(false)
    const { retracer: _, ...ancien } = b.etat.reglages
    await b.base.ecrireMeta('versionJournal', 4)
    await b.poserReglages(ancien)
    await synchroniser(b, s.pour('moi'))
    expect(b.etat.reglages).toEqual(a.etat.reglages)
    expect(s.reglages.get('moi')!.retracer).toBe(false)
  })
  it('relit tout après une mise à jour du site, pour retrouver ce que l’ancienne version ignorait', async () => {
    const a = await ouvrir(), b = await ouvrir()
    s.page = 1000
    for (let i = 0; i < 300; i++) await rep(a, 'su', `mot:${i}|a`)
    await synchroniser(a, s.pour('moi'))
    // L'ancienne version avançait son curseur sans garder les réponses inconnues.
    await b.base.ecrireMeta('curseur', 300)
    expect(await synchroniser(b, s.pour('moi'))).toEqual({ etat: 'ok', recues: 300, envoyees: 0 })
    expect(await b.base.lireMeta('curseur')).toBe(300)
  })
  it('un appareil neuf n’écrase pas les réglages du compte', async () => {
    const a = await ouvrir()
    await synchroniser(a, s.pour('moi'))
    expect(s.reglages.size).toBe(0)
  })
})

it('met les signalements à part : rien ne change dans les réponses, et l’export les garde', async () => {
  const p = await ouvrir('signalements')
  await rep(p, 'su')
  const { journal, cartes } = p.etat
  await rep(p, 'signale', 'q:a')
  for (const x of [p, await ouvrir('signalements')]) expect([x.etat.journal, x.etat.cartes, x.etat.signalements.length, x.etat.aEnvoyer]).toEqual([journal, cartes, 1, 2])
  expect(JSON.parse(p.exporter()).journal).toHaveLength(2)
})

describe('remise à zéro', () => {
  const attendre = () => new Promise((r) => setTimeout(r, 5))
  const zero = async (p: Progression) => { await attendre(); await p.remettreAZero(); await attendre() }
  let s: Serveur
  beforeEach(() => { s = new Serveur() })

  it('retire les réponses, garde les réglages et laisse recommencer', async () => {
    const p = await ouvrir('zero')
    await p.changerReglages({ objectif: 5 })
    await rep(p, 'su'); await rep(p, 'signale', 'q:a')
    await zero(p)
    expect([p.etat.journal, p.etat.cartes.size, p.etat.aEnvoyer, p.etat.reglages.objectif]).toEqual([[], 0, 0, 5])
    await rep(p, 'su')
    for (const x of [p, await ouvrir('zero')]) expect([x.etat.journal.length, x.etat.cartes.size]).toEqual([1, 1])
  })
  it('vaut pour tous les appareils du compte, même neufs, sans que rien ne revienne', async () => {
    const a = await ouvrir(), b = await ouvrir(), neuf = await ouvrir()
    await rep(a, 'su'); await rep(b, 'rate')
    await synchroniser(a, s.pour('moi')); await synchroniser(b, s.pour('moi'))
    await zero(a)
    await rep(a, 'su', 'mot:猫|ねこ')
    for (const p of [a, b, neuf, a]) expect((await synchroniser(p, s.pour('moi'))).etat).toBe('ok')
    for (const p of [a, b, neuf]) expect(p.etat.journal.map((e) => e.element)).toEqual(['mot:猫|ねこ'])
  })
  it('écarte les vieilles réponses d’un appareil resté hors ligne, et survit à ses réglages plus récents', async () => {
    const a = await ouvrir(), b = await ouvrir()
    await synchroniser(a, s.pour('moi')); await rep(b, 'su')
    await zero(a)
    await synchroniser(a, s.pour('moi'))
    await b.changerReglages({ objectif: 7 }); await rep(b, 'su', 'mot:猫|ねこ')
    for (const p of [b, a, b]) await synchroniser(p, s.pour('moi'))
    for (const p of [a, b]) {
      expect(p.etat.journal.map((e) => e.element)).toEqual(['mot:猫|ねこ'])
      expect(p.etat.reglages.objectif).toBe(7)
    }
    expect(s.reglages.get('moi')!.repartirDe).toBe(a.etat.reglages.repartirDe)
  })
  it('compte les nouvelles réponses même si une horloge était en avance', async () => {
    const p = await ouvrir()
    await p.fusionner([entree(M, 'su', Date.now() + 3 * JOUR)], 1)
    await p.remettreAZero()
    expect(p.etat.journal).toEqual([])
    await rep(p, 'su')
    await p.recharger()
    expect([p.etat.journal.length, await p.base.journal.count()]).toEqual([1, 1])
  })
  it('remet la date dans le compte si une ancienne version du site l’a retirée', async () => {
    const p = await ouvrir()
    await rep(p, 'su'); await synchroniser(p, s.pour('moi'))
    await zero(p); await synchroniser(p, s.pour('moi'))
    const { repartirDe, ...sans } = s.reglages.get('moi')!
    s.reglages.set('moi', { ...sans, objectif: 9, modifieLe: new Date(Date.now() + 1000).toISOString() })
    await synchroniser(p, s.pour('moi'))
    expect(s.reglages.get('moi')).toMatchObject({ objectif: 9, repartirDe })
    expect(p.etat.journal).toEqual([])
  })
  it('se voit dans un autre onglet, et un ancien fichier importé ne la défait pas', async () => {
    const p = await ouvrir('onglets'), autre = await ouvrir('onglets')
    await rep(p, 'su'); await autre.recharger()
    const fichier = p.exporter()
    await zero(p)
    await autre.recharger()
    expect(autre.etat.journal).toEqual([])
    await autre.changerReglages({ objectif: 3 })
    expect(await p.importer(fichier)).toBe(0)
    expect([p.etat.journal, await p.base.journal.count()]).toEqual([[], 0])
  })
})

describe('se déconnecter', () => {
  let s: Serveur
  beforeEach(() => { s = new Serveur() })
  /** Une session qui se ferme vraiment, comme dans le navigateur. */
  const session = (user: string) => {
    let ouverte: string | null = user
    const distant: Distant = { ...s.pour(user), utilisateur: async () => ouverte }
    return { distant, fermer: async () => { ouverte = null }, ouverte: () => ouverte !== null }
  }

  it('envoie tout, efface la copie, puis laisse la place à un autre compte', async () => {
    const p = await ouvrir()
    await rep(p, 'su'); await p.changerReglages({ objectif: 4 })
    const { distant, fermer } = session('moi')
    expect(await quitter(p, distant, fermer)).toEqual({ etat: 'deconnecte' })
    expect(s.lignes).toHaveLength(1)
    expect(await p.base.journal.count()).toBe(0)
    expect(p.etat.journal).toEqual([])

    expect((await synchroniser(p, s.pour('autre'))).etat).toBe('ok')
    expect(p.etat.journal).toEqual([])
    expect(p.etat.reglages.objectif).not.toBe(4)
    await rep(p, 'rate')
    const autre = session('autre')
    await quitter(p, autre.distant, autre.fermer)

    await synchroniser(p, s.pour('moi'))
    expect(p.etat.journal.map((e) => e.resultat)).toEqual(['su'])
    expect(p.etat.reglages.objectif).toBe(4)
  })
  it('sans réseau, garde tout et laisse le compte ouvert', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    s.coupures = 1
    const { distant, fermer, ouverte } = session('moi')
    expect((await quitter(p, distant, fermer)).etat).toBe('erreur')
    expect(ouverte()).toBe(true)
    expect(await p.base.journal.count()).toBe(1)
  })
  it('n’efface rien si la session ne se ferme pas', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    expect((await quitter(p, s.pour('moi'), async () => {})).etat).toBe('erreur')
    expect(p.etat.journal).toHaveLength(1)
  })
  it('garde une réponse arrivée après l’envoi', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    const { distant, fermer } = session('moi')
    await quitter(p, distant, async () => { await rep(p, 'rate'); await fermer() })
    expect(p.etat.journal).toHaveLength(2)
    expect(p.etat.aEnvoyer).toBe(1)
  })
  it('laisse partir un autre compte sans toucher aux réponses pas encore envoyées, même hors ligne', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    await synchroniser(p, s.pour('moi'))
    await rep(p, 'su')
    const a = session('autre')
    expect((await quitter(p, a.distant, a.fermer)).etat).toBe('deconnecte')
    expect(p.etat.journal).toHaveLength(2)

    await synchroniser(p, s.pour('autre'))
    const b = session('autre')
    let vus = 0
    // Session expirée et pas de réseau : le premier appel échoue.
    const horsLigne: Distant = { ...b.distant, utilisateur: async () => { if (!vus++) throw new Error('Réseau coupé'); return b.distant.utilisateur() } }
    expect((await quitter(p, horsLigne, b.fermer)).etat).toBe('deconnecte')
    expect(p.etat.journal).toHaveLength(2)
    expect(await p.base.lireMeta('autreCompte')).toBeFalsy()
  })
  it('après une première connexion ratée, l’appareil vide n’appartient à personne', async () => {
    const p = await ouvrir()
    const { distant, fermer } = session('moi')
    const panne: Distant = { ...distant, lireReglages: async () => { throw new Error('Réseau coupé') } }
    expect((await quitter(p, panne, fermer)).etat).toBe('deconnecte')
    expect((await synchroniser(p, s.pour('autre'))).etat).toBe('ok')
  })
  it('le compte admin ne prend pas l’appareil et n’y efface rien', async () => {
    const p = await ouvrir()
    await rep(p, 'su')
    const { distant, fermer } = session('admin')
    const gerant: Distant = { ...distant, admin: async () => true }
    expect(await synchroniser(p, gerant)).toEqual({ etat: 'admin' })
    expect(await p.base.lireMeta('proprietaire')).toBeUndefined()
    expect(s.lignes).toHaveLength(0)
    expect((await quitter(p, gerant, fermer)).etat).toBe('deconnecte')
    expect(p.etat.journal).toHaveLength(1)
  })
  it('un autre onglet oublie aussi les réponses effacées', async () => {
    const p = await ouvrir('onglets'), q = await ouvrir('onglets')
    await rep(p, 'su'); await q.recharger()
    expect(q.etat.journal).toHaveLength(1)
    const { distant, fermer } = session('moi')
    await quitter(p, distant, fermer)
    await q.recharger()
    expect(q.etat.journal).toEqual([])
    expect(q.etat.cartes.size).toBe(0)
    expect(q.appareil).toBe(p.appareil)
  })
})
