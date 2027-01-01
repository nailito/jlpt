import { describe, expect, it } from 'vitest'
import { estJuste, retourDe } from '../src/logique/journee'
import { parcoursPour } from '../src/logique/parcours/moteur'
import { jugeable } from '../src/logique/production'

function exemple(id: string, attendu: string) {
  const x = parcoursPour(id).exercices.find(x => x.question.phrase?.includes('[' + attendu + ']'))
  if (!x || x.question.type !== 'ecrire' || x.reprise?.type !== 'ecrire') throw new Error(attendu)
  return { question: x.question, reprise: x.reprise }
}

describe('Produire toute la construction', () => {
  it.each([
    ['g4-7', '読んでおきます', '読んで', '読んであります', '冷やしておきます'],
    ['g4-7', '植えてあります', '植えて', '植えておきます', '止めてあります'],
    ['g4-6', '間違えてしまいました', '間違えて', '間違えてみました', '汚れてしまいました'],
    ['g4-17', '行ってみます', '行って', '行っておきます', '使ってみます'],
    ['g4-19', '送っていただけませんか', '送って', '送ってあげます', '呼んでいただけませんか'],
    ['g4-22', '片付けてほしいです', '片付けて', '片付けたいです', 'やめてほしいです'],
  ])('%s exige la construction entière %s et change de verbe après une erreur', (id, cible, debut, autre, seconde) => {
    const { question, reprise } = exemple(id, cible)
    expect(estJuste(question, [cible])).toBe(true)
    expect(estJuste(question, [debut])).toBe(false)
    expect(estJuste(question, [autre])).toBe(false)
    expect(retourDe(question, [debut]).notes.length).toBeGreaterThan(1)
    expect(estJuste(reprise, [cible])).toBe(false)
    expect(estJuste(reprise, [seconde])).toBe(true)
  })

  it('demande aussi la formule de politesse et distingue les deux manières de la construire', () => {
    const { question, reprise } = exemple('g5-8', '座ってください')
    for (const mot of ['座ってください', 'すわって下さい', 'suwattekudasai']) expect(estJuste(question, [mot]), mot).toBe(true)
    expect(estJuste(question, ['座って'])).toBe(false)
    expect(retourDe(question, ['座って']).notes.join('')).toContain('fin polie')
    for (const mot of ['教えてください', 'お教え下さい', 'おおしえください', 'おしえて下さい']) expect(estJuste(reprise, [mot]), mot).toBe(true)
    for (const mot of ['お教えてください', 'おしえ下さい', '教えて']) expect(estJuste(reprise, [mot]), mot).toBe(false)
  })

  it('accepte les virgules entre deux activités, sans dispenser de conjuguer la fin', () => {
    const { question } = exemple('g5-11', '泳いだり遊んだりしました')
    for (const mot of ['泳いだり、遊んだりしました', 'あそんだり, 泳いだりしました。']) {
      expect(jugeable(mot)).toBe(true)
      expect(estJuste(question, [mot])).toBe(true)
    }
    expect(estJuste(question, ['泳いだり、遊んだり'])).toBe(false)
    expect(jugeable('泳、いだり')).toBe(false)
  })

  it('accepte les deux ordres de comparaison en conservant le sens', () => {
    const { question } = exemple('g5-5', '海より山のほうが')
    for (const mot of ['海より、山の方が', '山の方が、海よりも']) expect(estJuste(question, [mot]), mot).toBe(true)
    expect(estJuste(question, ['山より海の方が'])).toBe(false)
    const { reprise } = exemple('g5-5', '飲み物の中でお茶がいちばん')
    expect(estJuste(reprise, ['一年の内では、八月が一番'])).toBe(true)
  })

  it('accepte les graphies mixtes sans confondre deux degrés de négation', () => {
    const { reprise } = exemple('g5-14', 'あまり使いません')
    expect(estJuste(reprise, ['全然むずかしくありません'])).toBe(true)
    expect(estJuste(reprise, ['あまり難しくないです'])).toBe(false)
  })

  it('reprend au premier ajout du mini-test et retrouve les anciens essais', () => {
    const p = parcoursPour('g5-8')
    const reponses = { '4.0': [], '4.1': [], '4.0r': [] }
    const s = p.reprendre({ page: 4, rang: 3, reponses })
    expect(s).toEqual({ page: 4, rang: 2, reponses })
    const file = p.fileJournee(s.page, s.reponses)
    expect(file[s.rang].question.phrase).toContain('[座ってください]')
    expect(file.map(x => x.id)).toEqual(['4.0', '4.1', '4.2', '4.3', '4.0r', '4.1r'])
  })
})
