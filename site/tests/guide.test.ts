import { expect, it } from 'vitest'
import { accueilGuide, apresLecon, ecrireGuide, etapeGuide, lireGuide, phaseSuivante, type LieuGuide, type PhaseGuide } from '../src/logique/guide'

const PHASES: PhaseGuide[] = ['test', 'bienvenue', 'lecons', 'revisions', 'objectif', 'fin']
const LIEUX: LieuGuide[] = ['accueil', 'lecons', 'lecon']

it('suit le parcours entier, de la bienvenue à la fin', () => {
  let phase: PhaseGuide | null = 'bienvenue'
  const suivre = (lieu: LieuGuide) => {
    const etape = etapeGuide(phase, lieu)!
    phase = phaseSuivante(etape)
    return etape
  }
  expect([suivre('accueil'), suivre('accueil'), suivre('lecons'), suivre('lecon')]).toEqual(['bienvenue', 'lecons', 'prochaine', 'commencer'])
  // Une leçon arrêtée se reprend depuis sa présentation.
  expect(etapeGuide(phase, 'lecon')).toBe('commencer')
  phase = apresLecon(phase)
  expect(phaseSuivante('bravo')).toBe(phase)
  expect([suivre('accueil'), suivre('accueil'), suivre('accueil')]).toEqual(['revisions', 'objectif', 'fin'])
  expect(phase).toBeNull()
})
it('ne montre rien sans guide, ni tant que le test n’est pas fini', () => {
  for (const lieu of LIEUX) expect([etapeGuide(null, lieu), etapeGuide('test', lieu)]).toEqual([null, null])
})
it('laisse aller aux leçons sans passer par la bienvenue', () => {
  expect(etapeGuide('bienvenue', 'lecons')).toBe('prochaine')
  expect(etapeGuide('bienvenue', 'lecon')).toBe('commencer')
})
it('se tait dans les leçons une fois la première terminée', () => {
  for (const phase of ['revisions', 'objectif', 'fin'] as const) expect([etapeGuide(phase, 'lecons'), etapeGuide(phase, 'lecon')]).toEqual([null, null])
})
it('une leçon finie ne relance ni ne fait reculer le guide', () => {
  expect(PHASES.map(apresLecon)).toEqual(['test', 'revisions', 'revisions', 'revisions', 'objectif', 'fin'])
  expect(apresLecon(null)).toBeNull()
})
it('le bilan du test ne mène à l’accueil guidé que si le guide attend', () => {
  expect(PHASES.filter(accueilGuide)).toEqual(['test', 'bienvenue'])
  expect(accueilGuide(null)).toBe(false)
})
it('retrouve le guide après un rechargement, mais pas pour une autre progression', () => {
  for (const phase of PHASES) expect(lireGuide(ecrireGuide('mac', phase), 'mac')).toBe(phase)
  expect(lireGuide(ecrireGuide('mac', 'lecons'), 'autre')).toBeNull()
})
it('un ancien compte ou une valeur abîmée n’ouvre pas le guide', () => {
  for (const t of [null, '', 'null', '{', '3', '{"appareil":"mac"}', '{"appareil":"mac","phase":"inconnue"}']) expect(lireGuide(t, 'mac')).toBeNull()
})
