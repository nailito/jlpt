import { expect, it, vi } from 'vitest'
import { suivreMisesAJour } from '../src/miseAJour'
import { peutRecharger } from '../src/logique/miseAJour'

const ecran = (page: string | undefined, plus = {}) => peutRecharger({ page, fenetre: false, saisie: false, ...plus })

it('recharge sur les écrans où rien n’est en cours', () => {
  for (const p of ['aujourdhui', 'lecons', 'progres', 'erreurs']) expect(ecran(p)).toBe(true)
})
it('attend pendant un exercice, un test, un examen ou une connexion', () => {
  for (const p of ['bloc', 'lecon', 'examen', 'reglages', 'connexion', 'onboarding', 'autre_compte', 'admin', undefined]) expect(ecran(p)).toBe(false)
})
it('attend tant qu’une fenêtre est ouverte ou qu’on écrit', () => {
  expect(ecran('aujourdhui', { fenetre: true })).toBe(false)
  expect(ecran('aujourdhui', { saisie: true })).toBe(false)
})

it('diffère la mise à jour des leçons pendant une série en situation', () => {
  const recharger = vi.fn()
  const sw = Object.assign(new EventTarget(), { controller: {} })
  let enSerie = true
  const page = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector: (selecteur: string) => {
      if (selecteur === 'main[data-page]') return { dataset: { page: 'lecons' } }
      return enSerie && selecteur.includes('[data-lecon="en-cours"]') ? {} : null
    },
  })
  vi.stubGlobal('navigator', { serviceWorker: sw })
  vi.stubGlobal('document', page)
  vi.stubGlobal('addEventListener', vi.fn())
  vi.stubGlobal('location', { reload: recharger })
  try {
    suivreMisesAJour()
    sw.dispatchEvent(new Event('controllerchange'))
    expect(recharger).not.toHaveBeenCalled()
    enSerie = false
    page.dispatchEvent(new Event('visibilitychange'))
    expect(recharger).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
