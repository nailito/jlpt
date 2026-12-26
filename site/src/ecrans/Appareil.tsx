import { useState } from 'react'
import type { Progression } from '../donnees/progression'
import { jourDe } from '../logique/jours'
import { pluriel, useApplication, useProgression } from './contexte'
import { oublierReprises } from './useLecons'

export function exporter(progression: Progression) {
  const url = URL.createObjectURL(new Blob([progression.exporter()], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `jlpt-${jourDe(new Date())}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Efface la progression gardée ici, après avoir dit ce qui serait perdu. */
export function EffacerAppareil({ titre, apres }: { titre: string; apres: () => void }) {
  const { progression } = useApplication()
  const { aEnvoyer } = useProgression()
  const [confirmer, setConfirmer] = useState(false)
  if (!confirmer) return <button type="button" data-role="effacer" onClick={() => setConfirmer(true)}>{titre}</button>
  return (
    <div role="alertdialog" aria-label={titre}>
      <p>La progression de cet appareil sera effacée. {aEnvoyer > 0 ? `${pluriel(aEnvoyer, 'réponse n’est', 'réponses ne sont')} pas dans le compte et ${aEnvoyer < 2 ? 'sera perdue' : 'seront perdues'}.` : 'Tout est déjà dans le compte.'}</p>
      <button type="button" onClick={() => void progression.effacer().then(() => { oublierReprises(); setConfirmer(false); apres() })}>Effacer définitivement</button>{' '}
      <button type="button" onClick={() => setConfirmer(false)}>Annuler</button>
    </div>
  )
}
