import { useState } from 'react'
import { exemples } from '../../logique/journee'
import { Texte } from '../Texte'
import { Mots, Onglets, Phrase } from './Ecoute'

function Heure({ heure }: { heure: number }) {
  return <svg className="mj-heure" width="82" height="82" viewBox="0 0 80 80" aria-label={heure + ' heures'} role="img" fill="none" stroke="currentColor">
    <circle cx="40" cy="40" r="38" strokeWidth="2" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M40 6v5" transform={'rotate(' + i * 30 + ' 40 40)'} />)}
    <path d="M40 40V13" strokeWidth="2" strokeLinecap="round" />
    <path d="M40 40V22" strokeWidth="5" strokeLinecap="round" transform={'rotate(' + heure * 30 + ' 40 40)'} />
  </svg>
}

function Parc({ sortie }: { sortie: boolean }) {
  return <svg viewBox="0 0 140 70" width="140" height="70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <rect x="10" y="5" width="94" height="59" rx="12" fill="var(--fond-juste)" stroke="var(--juste)" />
    <path d="M25 14l-8 15h16zM25 29v6m64 5-8 14h16zM89 54v6" stroke="var(--juste)" />
    {sortie ? <path d="M45 32h84m-9-8 9 8-9 8" strokeWidth="3" /> : <path d="M22 51C59 54 46 14 90 19m-8-7 8 7-8 8" strokeWidth="3" />}
  </svg>
}

function Trajet({ etape }: { etape: number }) {
  return <svg viewBox="0 0 244 46" width="244" height="46" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path opacity={etape === 0 ? 1 : .25} d="M4 23 22 7l18 16m-31-5v21h26V18M18 39V26h8v13" />
    <path d="M110 33l-6 7m24-7 6 7m-26-4h22M104 12q0-6 15-6t15 6v17q0 4-5 4h-20q-5 0-5-4zM104 13h30m-30 9h30m-24 5h4m10 0h4" />
    <path opacity={etape === 1 ? 1 : .25} d="M209 39V6h22v33m-29 0h36m-23-25h3m5 0h3m-11 8h3m5 0h3m-9 17V29h6v10" />
    <path d="M52 22h39l-7-7m7 7-7 7" transform={'translate(' + etape * 98 + ' 0)'} strokeWidth="3" />
  </svg>
}

export function Exemples({ page }: { page: number }) {
  const [indice, choisir] = useState(page === 5 ? 1 : 0)
  const liste = exemples[page]
  const ex = liste[indice]
  return <section className="mj-exemples">
    {page === 5 && <Heure heure={indice + 6} />}
    {page === 6 && <Trajet etape={indice} />}
    {page === 7 && <p>Avec 行きます, tu peux dire les deux. Compare les nuances.</p>}
    {page === 9 && <p>La personne reste la même. Regarde quelle particule le verbe demande.</p>}
    {[3, 11].includes(page) ? <div className="mj-duo">{liste.map((e, i) =>
      <article key={e.jp}>
        {page === 3 ? <Parc sortie={i === 1} /> : <svg aria-hidden="true" viewBox="0 0 32 32" width="32" height="32" stroke="currentColor" strokeWidth="2" fill="none">
          <path d={i ? 'M16 9Q9 4 2 6v19q7-2 14 2 7-4 14-2V6Q23 4 16 9v18' : 'M16 30Q5 17 5 13a11 11 0 1 1 22 0q0 4-11 17m0-21a4 4 0 1 0 .1 0'} />
        </svg>}
        <strong>{e.onglet}</strong><Phrase jp={e.jp} /><p>{e.fr}</p><p><Texte>{e.explication}</Texte></p>
      </article>)}</div> : <>
      {liste.length > 1 && <Onglets noms={liste.map(e => e.onglet)} actif={indice} choisir={choisir} />}
      <div aria-live="polite" className="mj-modele">
        <Phrase jp={ex.jp} /><p>{ex.fr}</p>
      </div>
      <p><Texte>{ex.explication}</Texte></p>
    </>}
    {page === 7 && <details><summary>Et si tu rencontres へは ?</summary>
      <p className="mj-jp" lang="ja"><Mots jp="会社へはバスで行きますか。" /></p>
      <p>Vous allez au bureau en bus ? へ indique la direction et は introduit le thème du trajet. Ensemble, ils se lisent « é wa ».</p>
    </details>}
    {page === 2 && <p className="compteur">Touche un mot japonais pour voir sa lecture, son sens et l’écouter.</p>}
  </section>
}
