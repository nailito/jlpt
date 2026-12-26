/** Nom du fichier qui dit un mot : FNV-1a sur 32 bits, comme `nom` dans contenu/sons_mots.py. */
export function nomVoix(id: string): string {
  let h = 0x811c9dc5
  for (const o of new TextEncoder().encode(id)) h = Math.imul(h ^ o, 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}
