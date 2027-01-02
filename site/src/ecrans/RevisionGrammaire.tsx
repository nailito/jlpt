import type { ComponentProps } from 'react'
import type { Contexte } from '../logique/blocs'
import { choisirPhraseRevision } from '../logique/phrase-revision'
import { sensAppris } from '../logique/sens-appris'
import { TestGrammaire } from './CarteTri'
import { useFichesKanji } from './useLecons'

/** Seules les révisions adaptent le vocabulaire. Le tri garde son tirage habituel. */
export default function RevisionGrammaire({ contexte, ...props }: ComponentProps<typeof TestGrammaire> & { contexte: Contexte }) {
  const { contenu, erreur } = useFichesKanji()
  if (!contenu && !erreur) return <p role="status">Chargement…</p>
  // Hors ligne sans les fiches, les réponses du journal restent exploitables.
  return <TestGrammaire {...props} choisir={phrases =>
    choisirPhraseRevision(phrases, sensAppris({ ...contexte, lecons: contenu ?? undefined }))} />
}
