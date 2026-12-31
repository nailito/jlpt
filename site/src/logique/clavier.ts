/** Entrée valide une réponse écrite, sauf si elle termine la conversion du clavier japonais (229) ou reste enfoncée. */
export const entreeValide = (e: Pick<KeyboardEvent, 'key' | 'repeat' | 'isComposing' | 'keyCode'>) =>
  e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && !e.repeat

export type Appui = Pick<KeyboardEvent, 'code' | 'key' | 'repeat' | 'metaKey' | 'ctrlKey' | 'altKey'>

/**
 * Le rang du choix, « passer » pour « Je ne sais pas », « continuer », ou null.
 * La place de la touche compte, pas son signe : sur un clavier français, les chiffres du haut demandent Maj.
 */
export function toucheDe(e: Appui): number | 'passer' | 'continuer' | null {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return null
  if (e.key === 'Enter') return 'continuer'
  const [, pave, chiffre] = /^(?:Digit|(Numpad))([0-4])$/.exec(e.code) ?? []
  // Sans « Verr num », le pavé donne des flèches.
  if (!chiffre || (pave && e.key !== chiffre)) return null
  return chiffre === '0' ? 'passer' : Number(chiffre) - 1
}
