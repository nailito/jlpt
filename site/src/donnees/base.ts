import Dexie, { type EntityTable } from 'dexie'
import type { Entree } from '../logique/types'

export interface EntreeLocale extends Entree { envoye: 0 | 1 }
interface Meta { cle: string; valeur: unknown }
interface LivretLocal { nom: string; fichier: Blob }

/** Données de cet appareil. La progression se déduit du journal. */
export class Base extends Dexie {
  journal!: EntityTable<EntreeLocale, 'id'>
  meta!: EntityTable<Meta, 'cle'>
  livrets!: EntityTable<LivretLocal, 'nom'>

  constructor(nom = 'jlpt') {
    super(nom)
    this.version(1).stores({ journal: 'id, envoye', meta: 'cle' })
    this.version(2).stores({ livrets: 'nom' })
  }

  async lireMeta<T>(cle: string): Promise<T | undefined> {
    return (await this.meta.get(cle))?.valeur as T | undefined
  }

  async ecrireMeta(cle: string, valeur: unknown): Promise<void> {
    await this.meta.put({ cle, valeur })
  }
}
