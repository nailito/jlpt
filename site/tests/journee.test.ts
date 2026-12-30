import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { autresPersonnes, champs, estJuste, exemples, exercices, fileJournee, indiceErreur, lexique, motsDe, reprendre, resultats, sansLectures, series, solution, type Reponses } from '../src/logique/journee'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'

const lire = <T,>(nom: string): T => JSON.parse(readFileSync('public/contenu/' + nom + '.json', 'utf8'))
const sons = lire<Record<string, string>>('sons-journee')
const lecon = lire<ContenuGrammaire>('lecons-grammaire').lecons.find(l => l.id === 'g5-1')!

function verifier(jp: string, audio = true) {
  for (const mot of motsDe(jp)) {
    if (/^[。、]+$/.test(mot)) continue
    expect(lexique[mot], jp + ' / ' + mot).toBeDefined()
    expect(sons[mot]?.length, mot).toBeGreaterThan(1000)
  }
  if (audio) for (const phrase of jp.split('。').filter(Boolean)) {
    expect(sons[phrase + '。']?.length, phrase).toBeGreaterThan(1000)
  }
}

describe('Ma journée', () => {
  it('couvre les pages 2 à 16, les trois règles et les six répliques du dialogue', () => {
    expect(Object.keys(series).map(Number)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16])
    expect(new Set(exercices.map(x => x.regle))).toEqual(new Set([...lecon.regles, null]))
    expect(lecon.audio).toBe('lecon-g5-1')
    expect(lecon.dialogue).toHaveLength(6)
    for (const ligne of lecon.dialogue) verifier(sansLectures(ligne.jp), false)
    for (const ex of Object.values(exemples).flat()) verifier(ex.jp)
    for (const q of autresPersonnes) verifier(solution(q))
    for (const mot of Object.keys(lexique)) verifier(mot, false)
  })

  it('propose des réponses réalisables, sonorisées, et compte une abstention comme erreur', () => {
    for (const ex of exercices) for (const q of [ex.question, ex.reprise]) {
      if (!q) continue
      expect(estJuste(q, [])).toBe(false)
      verifier(solution(q))
      if (q.type === 'trous') {
        const rep = champs(q.phrase).map(opts => opts[0])
        champs(q.phrase).forEach((options, i) => {
          for (const mot of options) {
            expect(q.choix[i]).toContain(mot)
            const saisie = rep.with(i, mot)
            expect(estJuste(q, saisie)).toBe(true)
            verifier(solution(q, saisie))
          }
        })
      } else if (q.type === 'construire') {
        for (const phrase of [q.phrase, ...q.variantes]) {
          const mots = motsDe(phrase.slice(0, -1))
          expect(q.mots).toEqual(expect.arrayContaining(mots))
          expect(estJuste(q, mots)).toBe(true)
          expect(solution(q, mots)).toBe(phrase)
          verifier(phrase)
        }
        expect(estJuste(q, q.mots)).toBe(false)
      } else {
        expect(estJuste(q, [String(q.juste)])).toBe(true)
        expect(q.juste).toBeLessThan(q.type === 'choix' ? q.choix.length : q.phrase.split('[').length - 1)
        if (q.type === 'choix' && ex.page === 15) expect(lecon.dialogue[q.preuve!]).toBeDefined()
      }
    }
  })

  it('explique le sens d’une phrase possible et précise quelle case corriger', () => {
    expect(indiceErreur(series[8][0].question, ['へ', '行きます'])).toContain('Mon ami va à la gare')
    expect(indiceErreur(series[10][3].question, ['を', '待ちます'])).toContain('J’attends mon ami')
    expect(indiceErreur(series[5][0].question, ['Rien', 'を', 'を'])).toContain('case 2')
    expect(indiceErreur(series[6][0].question, ['に', 'へ'])).toBe('')
  })

  it('distingue la première réponse et la reprise, sans boucle après une deuxième erreur', () => {
    const rep: Reponses = { '13.0': [], '13.1': ['で', 'を'], '13.2': ['で', 'へ'] }
    const file = fileJournee(13, rep)
    expect(file.map(x => x.id)).toEqual(['13.0', '13.1', '13.2', '13.0r'])
    expect(file[3].question.phrase).not.toBe(file[0].question.phrase)
    rep['13.0r'] = []
    expect(fileJournee(13, rep)).toHaveLength(4)
    rep['13.0r'] = ['0']
    expect(resultats(rep).find(x => x.id === '13.0')).toMatchObject({ juste: false, acquis: true })
  })

  it('reprend sur la correction affichée et écarte les places invalides', () => {
    const s = { page: 10, rang: 0, reponses: { '10.0': ['に', 'を'] } }
    expect(reprendre(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(reprendre({ ...s, rang: 15 }).rang).toBe(1)
    expect(reprendre({ page: 17, rang: 0, reponses: {} }).page).toBe(2)
    expect(reprendre({ ...s, reponses: { '10.0': 3 } }).page).toBe(2)
  })
})
