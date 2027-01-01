import { describe, expect, it } from 'vitest'
import n4 from '../src/logique/consolidations/n4'
import n5 from '../src/logique/consolidations/n5'
import type { SerieConsolidation } from '../src/logique/consolidations/types'

const sansLectures = (s: string) => s.replace(/｛([^｛｝|]+)\|[ぁ-ゖー]+｝/gu, '$1')
const unique = (t: string[]) => expect(new Set(t).size).toBe(t.length)
const niveaux: [number, SerieConsolidation[]][] = [[4, n4], [5, n5]]

describe('Consolidations de grammaire', () => {
  it('propose des situations distinctes et des identifiants stables', () => {
    const series = [...n4, ...n5]
    unique(series.flatMap(s => [s.id, ...s.questions.map(q => q.id)]))
    unique(series.flatMap(s => s.questions.map(q => q.situation.trim())))
    for (const [niveau, liste] of niveaux) {
      expect(liste.length).toBeGreaterThanOrEqual(4)
      for (const s of liste) {
        expect(s.niveau).toBe(niveau)
        expect(s.questions).toHaveLength(4)
        expect(s.titre.trim()).not.toBe('')
        expect(s.titre).not.toMatch(/[ぁ-んァ-ン一-龯]/u)
      }
    }
  })

  for (const [niveau, liste] of niveaux) for (const serie of liste) {
    for (const q of serie.questions) it('N' + niveau + ' · ' + serie.titre + ' · ' + q.id, () => {
      expect(q.phrase.split('（　）')).toHaveLength(2)
      expect(q.choix.length).toBeGreaterThanOrEqual(2)
      expect(q.choix.length).toBeLessThanOrEqual(4)
      unique(q.choix.map(c => sansLectures(c.texte).replace(/\s/g, '')))
      expect(q.choix.some(c => c.juste === true)).toBe(true)
      expect(q.choix.some(c => c.juste === false)).toBe(true)
      for (const t of [q.phrase, q.situation, q.traduction, q.explication, ...q.choix.flatMap(c => [c.texte, c.retour])]) {
        expect(t.trim()).not.toBe('')
        expect(sansLectures(t), t).not.toMatch(/[｛｝|]/)
        expect(t.replace(/｛[^｛｝|]+\|[ぁ-ゖー]+｝/gu, ''), t).not.toMatch(/\p{Script=Han}/u)
      }
      for (const c of q.choix) {
        expect(typeof c.juste).toBe('boolean')
        expect(sansLectures(c.texte)).not.toMatch(/[a-zA-Z（）]/)
      }
    })
  }
})

describe('Variantes naturelles N5', () => {
  const questions = n5.flatMap(s => s.questions)
  it.each([
    ['soiree-amis-animaux', ['犬は好きですが', '犬が好きですが']],
    ['samedi-ville-voisine', ['駅に', '駅へ']],
    ['samedi-ville-retour', ['バスで家に', 'バスで家へ']],
    ['paquets-velo', ['父がくれました', '父にもらいました']],
    ['matin-soir-chien', ['散歩してから', '散歩したあとで']],
  ] as const)('accepte les formulations équivalentes dans %s', (id, attendues) => {
    const cas = questions.find(q => q.id === 'n5-' + id)!
    const bonnes = cas.choix.filter(c => c.juste).map(c => sansLectures(c.texte))
    expect(bonnes).toEqual(expect.arrayContaining([...attendues]))
  })

  it('refuse de présenter le père comme le destinataire du vélo', () => {
    const velo = questions.find(q => q.id === 'n5-paquets-velo')!
    for (const texte of ['父がもらいました', '父にくれました']) {
      expect(velo.choix.find(c => sansLectures(c.texte) === texte)?.juste).toBe(false)
    }
  })
})

describe('Nuances de sens N4', () => {
  const questions = n4.flatMap(s => s.questions)
  it.each([
    ['conditions-porte', ['立つと', '立てば', '立ったら']],
    ['conditions-gare', ['着いたら']],
    ['conditions-kyoto', ['行くなら']],
    ['conditions-prix', ['安ければ', '安かったら', '安いなら']],
    ['indices-gateau', ['おいしそうです']],
    ['indices-collegue', ['やめるそうです', 'やめるみたいです']],
    ['indices-pluie', ['降ったようです', '降ったみたいです']],
    ['buts-cafe', ['持つために', '持てるように']],
    ['buts-rhume', ['かぜが治るように', 'かぜを治すために']],
    ['preparatifs-salle', ['つけてあります', 'ついています']],
    ['services-pluie', ['友だちに送ってもらいました', '友だちが送ってくれました']],
  ] as const)('retient les formulations adaptées à la situation %s', (id, attendues) => {
    const cas = questions.find(q => q.id === 'n4-' + id)!
    const bonnes = cas.choix.filter(c => c.juste).map(c => sansLectures(c.texte))
    expect(new Set(bonnes)).toEqual(new Set(attendues))
  })
})
