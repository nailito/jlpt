import { useMemo } from 'react'
import { cleGrammaire, cleLire, estAcquise, motDe } from '../logique/cartes'
import { dejaAcquis, type Niveau } from '../logique/niveaux'
import type { Mot } from '../logique/types'
import { Activite } from './Activite'
import { useAcquis, useApplication, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'
import { Info } from './Info'
import { Parties } from './Parties'
import './progres.css'

const NIVEAUX = [5, 4, 3] as const
interface Compte { niveau: Niveau; acquis: number; rencontres: number; total: number }

export function Progres() {
  const { motsParId } = useApplication()
  const { cartes, journal } = useProgression()
  let controles = 0, reussis = 0
  for (const c of cartes.values()) { controles += c.controles; reussis += c.controlesReussis }
  const liste = (ids: Iterable<string>) => [...new Set(ids)].map((id) => motsParId.get(id)).filter((m) => m !== undefined)
  const difficiles = liste([...cartes.values()].filter((c) => c.difficile).map((c) => motDe(c.cle)))
  const signales = liste(journal.filter((e) => e.resultat === 'signale').map((e) => motDe(e.element)))

  return (
    <>
      <Parties />
      <Activite />
      <Connaissances />
      <div className="plis">
        {controles >= 20 && <p data-role="memoire"><span>Réussite aux révisions espacées <small>visé : 90 %</small></span><b>{Math.round((100 * reussis) / controles)}&#8239;%</b></p>}
        <Mots titre="Mots difficiles" role="difficiles" mots={difficiles} />
        <Mots titre="Mots signalés" role="signales" mots={signales} />
      </div>
      <EtatCompte />
    </>
  )
}

function Mots({ titre, role, mots }: { titre: string; role: string; mots: Mot[] }) {
  if (!mots.length) return null
  return (
    <details data-role={role}>
      <summary><span>{titre}</span><b>{mots.length}</b></summary>
      <ul>{mots.map((m) => <li key={m.id}><span lang="ja">{m.ecriture}{m.lecture !== m.ecriture && `（${m.lecture}）`}</span> {m.sens.join(', ')}</li>)}</ul>
    </details>
  )
}

/** Mots, kanji et règles : ce qui est acquis et ce qui a déjà été vu, par niveau. */
function Connaissances() {
  const { mots, kanji, grammaire } = useApplication()
  const { cartes } = useProgression()
  const valide = useAcquis()
  const groupes = useMemo((): [string, Compte[]][] => {
    const rencontres = mots.filter((m) => cartes.has(cleLire(m.id)))
    const acquis = rencontres.filter((m) => estAcquise(cartes.get(cleLire(m.id))))
    const kanjiDe = (l: Mot[]) => new Set(l.flatMap((m) => m.kanji))
    const kanjiAcquis = kanjiDe(acquis), kanjiRencontres = kanjiDe(rencontres)
    const compter = <T,>(l: T[], niveau: (x: T) => number, estAcquis: (x: T) => boolean, estRencontre: (x: T) => boolean) => NIVEAUX.map((n): Compte => {
      const duNiveau = l.filter((x) => niveau(x) === n)
      return { niveau: n, acquis: duNiveau.filter(estAcquis).length, rencontres: duNiveau.filter(estRencontre).length, total: duNiveau.length }
    })
    return [
      ['Mots', compter(mots, (m) => m.niveau, (m) => estAcquise(cartes.get(cleLire(m.id))), (m) => cartes.has(cleLire(m.id)))],
      ['Kanji', compter(Object.keys(kanji), (k) => kanji[k].niveau, (k) => kanjiAcquis.has(k), (k) => kanjiRencontres.has(k))],
      ['Règles de grammaire', compter(grammaire, (g) => g.niveau, (g) => estAcquise(cartes.get(cleGrammaire(g.id))), (g) => cartes.has(cleGrammaire(g.id)))],
    ]
  }, [mots, kanji, grammaire, cartes])

  return (
    <section data-role="connaissances">
      <Info titre="Connaissances" libelle="Explication : acquis et rencontré">
        Un mot ou une règle est acquis quand il a été vérifié ou que sa prochaine révision est prévue dans 21 jours ou plus. Les kanji comptés sont ceux des mots.{valide && ' La coche marque un niveau validé par le test.'}
      </Info>
      <p className="cle" aria-hidden="true"><span><i data-part="acquis" />Acquis</span><span><i data-part="rencontre" />Rencontré</span></p>
      <div className="groupes">
        {groupes.map(([titre, l]) => (
          <div key={titre}>
            <h3>{titre}</h3>
            {l.map((c) => (
              <div key={c.niveau} data-niveau={c.niveau}>
                <p>
                  <span>N{c.niveau}{dejaAcquis(c.niveau, valide) && <> <span aria-hidden="true">✓</span><span className="masque">validé par le test</span></>}</span>
                  <span><b>{c.acquis}</b><span className="masque"> acquis, {c.rencontres} rencontrés,</span><span aria-hidden="true"> /</span><span className="masque"> sur</span> {c.total.toLocaleString('fr-FR')}</span>
                </p>
                <div className="niveau-jauge" aria-hidden="true">
                  {c.rencontres > 0 && <i data-part="rencontre" style={{ width: `${(100 * c.rencontres) / c.total}%` }} />}
                  {c.acquis > 0 && <i data-part="acquis" style={{ width: `${(100 * c.acquis) / c.total}%` }} />}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
