import { StrictMode } from 'react'
import './style.css'
import './transitions.css'
import './lecons.css'
import './acces.css'
import './examen.css'
import './admin.css'
import './boutons.css'
import { createRoot } from 'react-dom/client'
import { Base } from './donnees/base'
import { Progression } from './donnees/progression'
import { Application } from './ecrans/Application'
import { demarrerNavigation } from './ecrans/navigation'
import { creerCalcul } from './logique/cartes'
import type { FicheKanji, Mot, PointGrammaire, Question } from './logique/types'
import { suivreMisesAJour } from './miseAJour'

demarrerNavigation()
suivreMisesAJour()
const racine = createRoot(document.getElementById('racine')!)

async function charger<T>(nom: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}contenu/${nom}.json`)
  if (!r.ok) throw new Error(`${nom} : ${r.status}`)
  return r.json()
}

function Chargement({ pret = false }: { pret?: boolean }) {
  return (
    <div className="squelette" role="status" aria-hidden={pret}>
      <span className="masque">Chargement…</span>
      <div aria-hidden="true"><i /><i /><i /></div>
      <div aria-hidden="true"><i /><i /></div>
    </div>
  )
}

try {
  racine.render(<StrictMode><Chargement /></StrictMode>)
  const [mots, kanji, grammaire, questions, rejouer] = await Promise.all([
    charger<Mot[]>('mots'), charger<Record<string, FicheKanji>>('kanji'), charger<PointGrammaire[]>('grammaire'), charger<Question[]>('questions'), creerCalcul(),
  ])
  const base = new Base()
  const progression = await Progression.ouvrir(base, rejouer)
  const lie = (await base.lireMeta<string>('proprietaire')) !== undefined
  const bloque = (await base.lireMeta<boolean>('autreCompte')) === true
  // Demande au navigateur de ne pas effacer les données quand la place manque.
  void navigator.storage?.persist?.()
  racine.render(<StrictMode><Chargement pret /><Application progression={progression} lie={lie} bloque={bloque} mots={mots} kanji={kanji} grammaire={grammaire} questions={questions} /></StrictMode>)
} catch (e) {
  console.error(e)
  racine.render(<><p role="alert">Le site n’a pas pu s’ouvrir. Ta progression n’a pas été modifiée.</p><button type="button" onClick={() => location.reload()}>Réessayer</button></>)
}
