import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { phrasesGrammaire } from '../scripts/phrases-grammaire.ts'
import type { Mot } from '../src/logique/types'

interface Cartographie {
  empreinte: string
  revisions: Record<string, string[]>
  lecons: Record<string, { dialogue: string[][]; exemples: string[][] }>
  ecrits: Record<string, { rappel: string[]; produire: string[] }>
}

const index: Cartographie = JSON.parse(readFileSync('src/donnees/lexique-grammaire.json', 'utf8'))
const mots: Mot[] = JSON.parse(readFileSync('public/contenu/mots.json', 'utf8'))
const ids = new Set(mots.map(m => m.id))
const sources = phrasesGrammaire()

function verifier(liste: string[], nom: string) {
  expect(new Set(liste).size, nom).toBe(liste.length)
  for (const id of liste) expect(ids.has(id), nom + ' · ' + id).toBe(true)
}

describe('Vocabulaire de grammaire', () => {
  it('correspond aux phrases et au dictionnaire actuels', () => {
    const catalogue = mots.map(m => [m.id, m.ecriture, m.lecture, m.niveau, !!m.affixe])
    const cle = JSON.stringify([sources, catalogue])
    expect(index.empreinte, 'Relancer contenu/cartographier.py (voir README)').toBe(createHash('sha256').update(cle).digest('hex'))
  })
  it('associe les bons identifiants aux questions et aux exercices écrits', () => {
    expect(Object.keys(index.revisions).sort()).toEqual(Object.keys(sources.revisions).sort())
    expect(Object.keys(index.ecrits).sort()).toEqual(Object.keys(sources.ecrits).sort())
    for (const [id, liste] of Object.entries(index.revisions)) verifier(liste, id)
    for (const [id, exercices] of Object.entries(index.ecrits)) {
      verifier(exercices.rappel, id)
      verifier(exercices.produire, id)
    }
  })
  it('conserve une liste par réplique et par exemple, même vide', () => {
    expect(Object.keys(index.lecons).sort()).toEqual(Object.keys(sources.lecons).sort())
    for (const [id, lecon] of Object.entries(index.lecons)) {
      for (const partie of ['dialogue', 'exemples'] as const) {
        expect(lecon[partie], id).toHaveLength(sources.lecons[id][partie].length)
        lecon[partie].forEach((liste, i) => verifier(liste, id + ' ' + partie + ' ' + i))
      }
    }
  })
  it('reconnaît 連絡 malgré le préfixe de politesse et ne le propage pas aux autres phrases', () => {
    const contact = '連絡|れんらく'
    expect(index.revisions['forme:keigo-humble:3']).toContain(contact)
    for (const i of [0, 1, 2]) expect(index.revisions['forme:keigo-humble:' + i]).not.toContain(contact)
  })
})

describe('Lectures et formes rencontrées dans les révisions', () => {
  it('conserve les lectures indiquées pour une même graphie', () => {
    const demain = index.revisions['forme:masu:0']
    expect(demain).toContain('明日|あした')
    expect(demain).not.toContain('明日|あす')
    const ouvert = index.revisions['forme:te-mo:3']
    expect(ouvert).toContain('開く|あく')
    expect(ouvert).not.toContain('開く|ひらく')
  })
  it('distingue la fenêtre que l’on ouvre de la boutique qui est ouverte', () => {
    const ouvrir = index.revisions['forme:kara-cause:0']
    expect(ouvrir).toContain('窓|まど')
    expect(ouvrir).toContain('開ける|あける')
    expect(ouvrir).not.toContain('開く|あく')
  })
  it('retrouve des mots dont les kanji arrivent après le niveau du mot', () => {
    expect(index.revisions['forme:masu:1']).toContain('昨日|きのう')
    expect(index.revisions['forme:kedo:0']).toContain('部屋|へや')
  })
})

describe('Sens en contexte dans les parcours guidés', () => {
  it('retrouve les verbes conjugués dans le dialogue et les exemples', () => {
    const journee = index.lecons['g5-1']
    expect(journee.dialogue[2]).toContain('行く|いく')
    expect(journee.dialogue[2]).not.toContain('行き|いき')
    expect(journee.exemples[8]).toContain('行く|いく')
    expect(journee.exemples[13]).toContain('会う|あう')
    const soir = index.lecons['g5-19'].exemples[2]
    expect(soir).toContain('見る|みる')
    expect(soir).toContain('今晩|こんばん')
    expect(soir).not.toContain('こんばんは|こんばんは')
  })

  it('ne transforme pas deux fragments de grammaire en un nom homophone', () => {
    expect(index.lecons['g5-9'].dialogue[0]).not.toContain('指定|してい')
    expect(index.lecons['g5-18'].exemples[19]).not.toContain('西|にし')
    expect(index.lecons['g5-19'].exemples[14]).not.toContain('以内|いない')
    expect(index.lecons['g5-10'].dialogue[1]).not.toContain('宝|たから')
    expect(index.lecons['g5-10'].dialogue[2]).not.toContain('種|たね')
    expect(index.lecons['g3-24'].exemples[14]).not.toContain('切手|きって')
  })
})

it('distingue la salutation et l’interdiction des verbes commencer et aller', () => {
  expect(index.lecons['g5-15'].dialogue[0]).not.toContain('始める|はじめる')
  expect(index.lecons['g4-1'].exemples[10]).not.toContain('行く|いく')
})

it('écarte les auxiliaires et particules qui ressemblent à un mot du catalogue', () => {
  expect(index.lecons['g4-21'].exemples[0]).not.toContain('なさる|なさる')
  expect(index.lecons['g4-2'].exemples[4]).not.toContain('過ぎる|すぎる')
  expect(index.lecons['g5-19'].exemples[12]).not.toContain('では|では')
  expect(index.lecons['g4-23'].exemples[5]).toContain('おっしゃる|おっしゃる')
  expect(index.lecons['g4-23'].exemples[5]).not.toContain('おる|おる')
})
