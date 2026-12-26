import type { ReactNode } from 'react'
import { etatsLecons, prochaineLecon, type Lecon } from '../logique/lecons'
import type { LeconGrammaire } from '../logique/lecons-grammaire'
import { niveauAcquis } from '../logique/niveaux'
import { pluriel, useApplication, useProgression } from './contexte'
import { ADRESSES, lireReprise, useAdresse, useGrammaire, useLecons, type Sorte } from './useLecons'

/** #/lecons : kanji et vocabulaire. #/lecons/grammaire : grammaire. */
export function Lecons() {
  const [, sorte] = useAdresse()
  const grammaire = sorte === 'grammaire'
  return (
    <div className="lecons">
      <h1>Leçons</h1>
      <nav className="sortes" aria-label="Sorte de leçon">
        <a href={ADRESSES.kanji} aria-current={grammaire ? undefined : 'page'}>Kanji et vocabulaire</a>
        <a href={ADRESSES.grammaire} aria-current={grammaire ? 'page' : undefined}>Grammaire</a>
      </nav>
      {grammaire ? <DeGrammaire /> : <DeKanji />}
    </div>
  )
}

function DeKanji() {
  const { contenu, ...charge } = useLecons()
  return (
    <Liste<Lecon> {...charge} sorte="kanji" lecons={contenu?.lecons}
      grand={(l) => <span className="grand" lang="ja">{l.kanji.map((k) => k.kanji).join(' ')}</span>}
      ligne={(l) => <><span lang="ja">{l.kanji.map((k) => k.kanji).join('')}</span><span>{l.titre}</span></>} />
  )
}

function DeGrammaire() {
  const { grammaireParId } = useApplication()
  const { contenu, ...charge } = useGrammaire()
  const titres = (l: LeconGrammaire) => l.regles.map((id) => grammaireParId.get(id)!.titre).join('　')
  return (
    <Liste<LeconGrammaire> {...charge} sorte="grammaire" lecons={contenu?.lecons}
      grand={(l) => <span className="titres" lang="ja">{titres(l)}</span>}
      ligne={(l) => <span className="intitule"><span>{l.titre}</span><span className="titres" lang="ja">{titres(l)}</span></span>} />
  )
}

interface Commune { id: string; niveau: 5 | 4 | 3; titre: string }
interface Proprietes<T> { sorte: Sorte; lecons?: T[]; erreur: boolean; reessayer: () => void; grand: (l: T) => ReactNode; ligne: (l: T) => ReactNode }

function Liste<T extends Commune>({ sorte, lecons, erreur, reessayer, grand, ligne }: Proprietes<T>) {
  const { journal, reglages } = useProgression()
  if (erreur) return <><p role="alert">Les leçons n’ont pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!lecons) return <p role="status">Chargement…</p>
  const etats = etatsLecons(journal)
  const reprise = lireReprise(sorte)
  const commencee = reprise && !etats.has(reprise.id) ? lecons.find((l) => l.id === reprise.id) : undefined
  const prochaine = commencee ?? prochaineLecon(lecons, journal, niveauAcquis(reglages))
  const niveaux = ([5, 4, 3] as const).filter((n) => lecons.some((l) => l.niveau === n))
  return (
    <>
      {prochaine ? (
        <a className="prochaine" href={`#/lecon/${prochaine.id}`}>
          <span>{commencee ? 'À reprendre' : 'Prochaine leçon'} · N{prochaine.niveau}</span>
          <strong>{prochaine.titre}</strong>
          {grand(prochaine)}
        </a>
      ) : <p>Toutes les leçons sont faites. Bravo !</p>}
      {niveaux.map((n) => {
        const duNiveau = lecons.filter((l) => l.niveau === n)
        return (
          <details key={n} className="niveau" open={n === (prochaine?.niveau ?? 5)} data-niveau={n} data-sorte={sorte}>
            <summary><h2>N{n}</h2><span>{duNiveau.filter((l) => etats.has(l.id)).length} / {pluriel(duNiveau.length, 'leçon', 'leçons')}</span></summary>
            <ol>
              {duNiveau.map((l) => {
                const etat = etats.get(l.id)
                return (
                  <li key={l.id} data-etat={etat}>
                    <a href={`#/lecon/${l.id}`}>
                      {ligne(l)}
                      {etat && <span className="etat">{etat === 'faite' ? 'Faite' : 'Déjà su'}</span>}
                    </a>
                  </li>
                )
              })}
            </ol>
          </details>
        )
      })}
    </>
  )
}
