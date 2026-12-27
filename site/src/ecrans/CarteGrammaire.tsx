import { useState } from 'react'
import { phrasesDe } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import type { PointGrammaire } from '../logique/types'
import { Signaler } from './CarteTri'
import { useApplication, useProgression } from './contexte'
import { Regle, TouteLaRegle } from './Regle'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

/** L'explication d'une phrase à trou contient la phrase entière, puis sa traduction. */
export const Exemple = ({ explication }: { explication: string }) => {
  const [jp, fr] = explication.split('\n')
  return <figure data-role="phrase"><blockquote lang="ja"><Japonais>{jp}</Japonais></blockquote><figcaption>{fr && <Texte>{fr}</Texte>}</figcaption></figure>
}

export function FicheGrammaire({ point, exemples }: { point: PointGrammaire; exemples: string[] }) {
  return (
    <div data-role="fiche" data-genre="grammaire">
      <p data-role="mot" lang="ja"><Japonais>{point.titre}</Japonais></p>
      <p data-role="sens">{point.sens}</p>
      <p data-role="formation"><Texte>{point.formation}</Texte></p>
      <p data-role="explication"><Texte>{point.explication}</Texte></p>
      {exemples.map((e) => <Exemple key={e} explication={e} />)}
      <TouteLaRegle id={point.id} />
    </div>
  )
}

interface Proprietes { point: PointGrammaire; continuer: () => void; signaler: () => Promise<void> }

/** Début d'une leçon de grammaire : un seul exemple, les autres phrases servent juste après. */
export function VoirGrammaire({ point, continuer, signaler }: Proprietes) {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const { contenu, erreur } = useGrammaire()
  const [exemples] = useState(() => phrasesDe(cleGrammaire(point.id), questions, journal).slice(0, 1).map((q) => q.explication))
  if (!contenu && !erreur) return <p role="status">Chargement…</p>
  return (
    <>
      {contenu?.regles[point.id] ? <Regle point={point} contenu={contenu} /> : <FicheGrammaire point={point} exemples={exemples} />}
      <div data-role="reponses"><button type="button" data-role="action-principale" onClick={continuer}>Suivant</button></div>
      <Signaler signaler={signaler} />
    </>
  )
}
