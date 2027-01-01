import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { cleNouvelEssai, dialogueFr, estJuste, sansLectures, type QuestionJournee, type Reponses } from '../src/logique/journee'
import type { ContenuGrammaire } from '../src/logique/lecons-grammaire'
import type { PointGrammaire } from '../src/logique/types'
import { aParcours, parcoursPour, seancesDe } from '../src/logique/parcours/moteur'
import { versionParcours } from '../src/logique/parcours/reprise'

const { places, grammaire, points } = vi.hoisted(() => {
  const lire = (nom: string) => JSON.parse(process.getBuiltinModule('node:fs').readFileSync('public/contenu/' + nom + '.json', 'utf8'))
  return { places: {} as Record<string, unknown>, grammaire: lire('lecons-grammaire') as ContenuGrammaire,
    points: new Map<string, PointGrammaire>(lire('grammaire').map((p: PointGrammaire) => [p.id, p])) }
})
vi.mock('../src/ecrans/useLecons', () => ({
  ADRESSES: { grammaire: '#/lecons/grammaire' }, lireToutesPlaces: () => places, ecrirePlace: () => {},
  useSonsParcours: () => ({ contenu: {}, erreur: false, reessayer: () => {} }),
  useGrammaire: () => ({ contenu: grammaire, erreur: false }),
}))
vi.mock('../src/ecrans/contexte', () => ({
  useApplication: () => ({ progression: {}, guide: { phase: 'fini' }, grammaireParId: points }),
  useProgression: () => ({ journal: [], reglages: {} }), useAcquis: () => new Set(),
}))
vi.mock('../src/ecrans/Guide', () => ({ Guide: () => null, GuideBravo: () => null }))
vi.mock('../src/ecrans/Regle', () => ({ TouteLaRegle: () => null }))
vi.mock('../src/ecrans/navigation', () => ({ Sortie: () => null, Remplace: () => null, sortirVers: () => {}, useRetour: () => {}, useTitre: () => {} }))
const { default: MaJournee } = await import('../src/ecrans/journee/MaJournee')

const { lecons } = grammaire
const guidees = lecons.filter(l => aParcours(l.id))
const PILOTES = ['g5-1', 'g4-1', 'g4-21']

/** Le texte affiché, sans les lectures ni les balises. */
const texte = (html: string) => html.replace(/<(rt|rp)>.*?<\/\1>/g, '').replace(/<[^>]+>/g, '')
  .replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replace(/\s/g, '')
const nu = (s: string) => sansLectures(s).replace(/[*~]/g, '').replace(/\s/g, '')

function chapitre(id: string) {
  const lecon = guidees.find(l => l.id === id)!, p = parcoursPour(id), page = p.titres.length - 3
  const afficher = (reponses: Reponses, rang = 0) => {
    const seance = seancesDe(id).at(-1)
    const place = { bloc: 'b', date: '2026-12-31T00:00:00Z', etape: page - 1, parcours: versionParcours(id), detail: { page, rang, reponses } }
    for (const cle of Object.keys(places)) delete places[cle]
    places[id] = place
    if (seance) places[seance.cle] = place
    return renderToStaticMarkup(createElement(MaJournee, { lecon, lecons, action: 'suivre', debut: String(seance?.numero ?? 'debut') }))
  }
  const fr = (i: number) => p.pilote ? lecon.dialogue[i].fr : dialogueFr[i]
  return { lecon, p, page, afficher, fr }
}
const bonne = (q: QuestionJournee) => q.type === 'choix' ? [String(q.juste)] : []
const fausse = (q: QuestionJournee) => q.type === 'choix' ? [String((q.juste + 1) % q.choix.length)] : []

describe('Corrigés des questions d’écoute', () => {
  for (const { id } of guidees) for (const [nom, repondre] of [['juste', bonne], ['fausse', fausse], ['« Je ne sais pas »', () => []]] as const) {
    it(id + ' · réponse ' + nom + ' : aucun corrigé avant la dernière question, tous ensuite', () => {
      const { lecon, p, page, afficher, fr } = chapitre(id)
      const reponses: Reponses = {}, posees: string[] = []
      for (;;) {
        const x = p.fileJournee(page, reponses)[p.aRepondre(page, reponses)]
        if (!x) break
        const html = afficher(reponses, posees.length), vu = texte(html)
        expect(vu).toContain(nu(x.question.demande))
        expect(html).not.toMatch(/mj-verdict|mj-preuve|mj-choisis|mj-corrige|data-etat="(juste|faux)"/)
        lecon.dialogue.forEach((l, i) => { expect(vu).not.toContain(nu(l.jp)); expect(vu).not.toContain(nu(fr(i))) })
        for (const ex of p.series[page]) for (const q of [ex.question, ex.reprise]) if (q) expect(vu).not.toContain(nu(q.pourquoi))
        posees.push(x.id)
        reponses[x.id] = repondre(x.question)
      }
      const serie = p.series[page], reprises = nom === 'juste' ? 0 : serie.filter(x => x.reprise).length
      expect(posees).toHaveLength(serie.length + reprises)
      expect(new Set(posees).size).toBe(posees.length)

      const html = afficher(reponses), vu = texte(html)
      expect(html.match(/class="mj-verdict"/g)).toHaveLength(posees.length)
      expect(html.match(/Réécouter la réplique/g)).toHaveLength(posees.length)
      expect(html.match(/<details[^>]*open/g) ?? []).toHaveLength(nom === 'juste' ? 0 : serie.length)
      for (const x of p.fileJournee(page, reponses)) {
        const q = x.question
        if (q.type !== 'choix') throw Error(x.id)
        if (x.regle) expect(vu).toContain(nu(grammaire.regles[x.regle].quand))
        for (const t of [q.demande, q.pourquoi, ...q.choix, lecon.dialogue[q.preuve!].jp, fr(q.preuve!)]) expect(vu).toContain(nu(t))
      }
    })
  }

  it('ne donne pas le lieu de la lecture dans la question précédente ni dans le titre de la reprise', () => {
    const { p, page, afficher } = chapitre('g5-1')
    const reponses: Reponses = Object.fromEntries(p.series[page].slice(0, 2).map((x, i) => [page + '.' + i, bonne(x.question)]))
    expect(texte(afficher(reponses))).not.toMatch(/train/i)
    reponses[page + '.2'] = []
    reponses[page + '.3'] = bonne(p.series[page][3].question)
    const reprise = texte(afficher(reponses))
    expect(reprise).toContain(nu('Où lit-il son livre ?'))
    expect(reprise.match(/train/gi)).toHaveLength(1) // Uniquement dans les choix.
  })

  it('pose les variantes des pilotes avant tout corrigé, et garde le premier résultat', () => {
    for (const id of PILOTES) {
      const { p, page, afficher } = chapitre(id)
      const reponses: Reponses = Object.fromEntries(p.series[page].map((x, i) => [page + '.' + i, i ? bonne(x.question) : []]))
      expect(p.fileJournee(page, reponses)[p.aRepondre(page, reponses)].id).toBe(page + '.0r')
      expect(afficher(reponses)).not.toContain('mj-verdict')
      reponses[page + '.0r'] = bonne(p.series[page][0].reprise!)
      const lignes = p.resultats(reponses).filter(x => x.page === page)
      expect(lignes[0]).toMatchObject({ juste: false, acquis: true })
      expect(lignes.filter(x => x.juste)).toHaveLength(p.series[page].length - 1)
      expect(afficher(reponses)).toContain('Réussi après reprise')
    }
  })

  it('ne compte pas comme réussite une question refaite après les corrigés', () => {
    for (const { id } of guidees) {
      const { p, page } = chapitre(id)
      const reponses: Reponses = {}
      for (let x; (x = p.fileJournee(page, reponses)[p.aRepondre(page, reponses)]);) reponses[x.id] = fausse(x.question)
      for (const x of p.resultats(reponses).filter(x => x.page === page)) {
        const q = x.reprise ?? x.question, cle = cleNouvelEssai(x, reponses)
        expect(cle).toBe(x.id + 'c')
        expect(estJuste(q, bonne(q))).toBe(true)
        expect(p.resultats({ ...reponses, [cle]: bonne(q) }).find(y => y.id === x.id)).toMatchObject({ juste: false, acquis: false, corrige: true })
      }
    }
  })

  it('reprend une place enregistrée sur un ancien corrigé à la question suivante', () => {
    const { p, page, afficher } = chapitre('g5-14')
    const reponses = { [page + '.0']: bonne(p.series[page][0].question) }
    const session = p.reprendre({ page, rang: 0, reponses })
    expect(session.reponses).toEqual(reponses)
    const vu = texte(afficher(reponses))
    expect(vu).toContain(nu('Que dit-il de l’eau ?'))
    expect(vu).not.toContain('水だけでいいです')
  })

  it('commence le mode libre sans reprendre les réponses du parcours', () => {
    const { lecon, p, page, afficher } = chapitre('g5-14')
    afficher(Object.fromEntries(p.series[page].map((x, i) => [page + '.' + i, bonne(x.question)])))
    const html = renderToStaticMarkup(createElement(MaJournee, { lecon, lecons, action: 'comprehension' }))
    expect(html).toContain('Sans enregistrement')
    expect(texte(html)).toContain(nu(p.series[page][0].question.demande))
    expect(html).not.toContain('mj-verdict')
  })
})
