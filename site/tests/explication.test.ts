import { describe, expect, it } from 'vitest'
import { autresChoix, kanjiExpliques, lireExplication } from '../src/logique/explication'
import type { Lecon } from '../src/logique/lecons'
import type { Mot } from '../src/logique/types'
import { question } from './outils'

const mot = (ecriture: string, lecture: string): Mot => ({ id: `${ecriture}|${lecture}`, ecriture, lecture, niveau: 4, sens: ['x'], kanji: [] })
const q = question('a', { type: 'lecture_kanji', lien: 'mot:正しい|ただしい', choix: ['A', 'B', 'C', 'D'], raisons: ['r1', 'r2', 'r1'], explication: '正しい : juste\nTraduit.' })

describe('correction', () => {
  it('sépare la traduction de l’explication', () => {
    expect(lireExplication(q)).toEqual({ lignes: ['正しい : juste'], traduction: 'Traduit.' })
    expect(lireExplication({ ...q, type: 'lecture' })).toEqual({ lignes: ['正しい : juste', 'Traduit.'] })
    expect(lireExplication({ ...q, explication: 'Seule.' })).toEqual({ lignes: ['Seule.'] })
  })
  it('explique tous les mauvais choix après « Je ne sais pas »', () => {
    expect(autresChoix(q, null)).toEqual([{ choix: ['B', 'D'], raison: 'r1' }, { choix: ['C'], raison: 'r2' }])
  })
  it('ne répète pas le choix déjà expliqué', () => {
    expect(autresChoix(q, 'B')).toEqual([{ choix: ['C'], raison: 'r2' }, { choix: ['D'], raison: 'r1' }])
    expect(autresChoix({ ...q, type: 'ordre' }, null)).toEqual([])
  })
  it('explique chaque kanji avec un autre mot', () => {
    const fiche = { kanji: '正', sens: 'juste', on: ['ショウ'], kun: ['ただしい'], mots: ['正しい|ただしい', '正月|しょうがつ'] }
    const lecons: Lecon[] = [{ id: 'l', niveau: 4, titre: 't', kanji: [fiche] }]
    const mots = new Map([mot('正しい', 'ただしい'), mot('正月', 'しょうがつ')].map((m) => [m.id, m]))
    expect(kanjiExpliques(q, lecons, mots)).toEqual([{ fiche, autre: mots.get('正月|しょうがつ') }])
    expect(kanjiExpliques({ ...q, type: 'contexte' }, lecons, mots)).toEqual([])
  })
})
