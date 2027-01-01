import { ehwa } from '../../logique/journee'
import { parcoursPour } from '../../logique/parcours/moteur'
import { Texte } from '../Texte'
import { Aide, Mots, Onglets, Phrase, Riche, Son } from './Ecoute'

const trait = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

function Parc({ sortie }: { sortie: boolean }) {
  return <svg className="mj-parc" aria-hidden="true" viewBox="0 0 100 82">
    <rect x="3" y="4" width="72" height="74" rx="14" fill="var(--herbe)" stroke="var(--feuille)" strokeWidth="1.3" />
    <path fill="var(--feuille)" d="M17 11l-7 13h5v5h4v-5h5zM56 11l-7 13h5v5h4v-5h5zM56 54l-7 13h5v5h4v-5h5z" />
    <g stroke="var(--action)" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <circle cx="18" cy="61" r="3" fill="var(--action)" />
      <path d={sortie ? 'M18 61 Q15 41 31 41 H95 M87 34L95 41L87 48' : 'M18 61 C12 35 47 53 34 31 Q25 16 42 16 M36 10L42 16L36 22'} />
    </g>
  </svg>
}

function Heure({ heure }: { heure: number }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" strokeLinecap="round">
    <circle cx="32" cy="32" r="30" fill="var(--lavis)" stroke="var(--secondaire)" strokeWidth="1.5" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d={i % 3 ? 'M32 6v3' : 'M32 6v5'} transform={'rotate(' + i * 30 + ' 32 32)'} stroke="var(--secondaire)" strokeWidth={i % 3 ? 1 : 2} />)}
    <path d="M32 32V12" stroke="var(--encre)" strokeWidth="2.6" />
    <path d="M32 32V17" stroke="var(--action)" strokeWidth="4" transform={'rotate(' + heure * 30 + ' 32 32)'} />
    <circle cx="32" cy="32" r="3" fill="var(--action)" />
  </svg>
}

function Trajet({ etape }: { etape: number }) {
  const role = (i: number) => i === etape ? 'depart' : i === etape + 1 ? 'arrivee' : undefined
  const fleche = (i: number, x: number) => <g data-actif={i === etape} className="mj-fleche"><path d={'M' + x + ' 35h46'} /><path d={'M' + (x + 39) + ' 29l8 6-8 6'} strokeDasharray="none" /></g>
  return <svg className="mj-trajet" viewBox="0 0 340 69" strokeWidth="2" {...trait}>
    <g className="mj-lieu" data-role-lieu={role(0)} transform="translate(16 4)"><path className="plein" d="M7 29L30 9L53 29V53H7Z" /><path d="M1 32L30 5L59 32M39 13V6H46V20M0 53H60M24 53V35H36V53M13 33H19V40H13ZM42 33H48V40H42Z" /><path className="vitre" d="M28 22h5v5h-5z" /></g>
    {fleche(0, 87)}
    <g className="mj-lieu" data-role-lieu={role(1)} transform="translate(140 4)"><rect x="11" y="5" width="38" height="43" rx="8" className="plein" /><rect x="16" y="15" width="28" height="17" rx="2" /><path d="M30 15V32M24 10H36M18 48L10 57M42 48L50 57M15 53H45" /><circle className="vitre" cx="20" cy="40" r="2.6" /><circle className="vitre" cx="40" cy="40" r="2.6" /></g>
    {fleche(1, 207)}
    <g className="mj-lieu" data-role-lieu={role(2)} transform="translate(264 4)"><path className="plein" d="M7 53V20H23V5H53V53Z" /><path d="M1 53H59M23 20V53M33 53V42H43V53M13 28h4m-4 8h4m-4 8h4M30 13H34M42 13H46M30 21H34M42 21H46M30 29H34M42 29H46" /></g>
  </svg>
}

const chat = <svg key="chat" viewBox="0 0 32 32" strokeWidth="1.8" {...trait}><path d="M5 15 4 4 12 9Q16 8 20 9L28 4 27 15C31 31 1 31 5 15Z" /><path d="M11 15v2m10-2v2m-6 2h2l-1 1zM2 19l6 1m-5 4 5-2m22-3-6 1m5 4-5-2" /></svg>
const sac = <svg key="sac" viewBox="0 0 32 32" strokeWidth="1.8" {...trait}><rect x="4" y="10" width="24" height="18" rx="4" /><path d="M11 10V8a5 5 0 0 1 10 0v2M4 16q12 6 24 0m-12 1v5" /></svg>

function Lieu({ action }: { action: boolean }) {
  return <svg className={action ? 'mj-symbole' : 'mj-symbole mj-vert'} viewBox="0 0 48 48" strokeWidth="1.75" {...trait}>{action
    ? <><path d="M3 11v26q11-3 21 3 10-6 21-3V11q-10-3-21 3-10-6-21-3Z" fill="var(--lavis)" /><path d="M24 14v26M8 16q6-1 11 2M8 22q6-1 11 2M8 28q6-1 11 2M29 18q6-3 11-2M29 24q6-3 11-2M29 30q6-3 11-2" /></>
    : <><path d="M24 39C20 34 10 24 10 17a14 14 0 1128 0c0 7-10 17-14 22Z" fill="var(--lavis)" /><circle cx="24" cy="17" r="5" /><path d="M14 35C0 38 7 44 24 44s24-6 10-9" /></>}
  </svg>
}

/** L'explication d'une page de règle : la règle, puis son exemple. */
export function Exemples({ id, page, indice, choisir }: { id: string; page: number; indice: number; choisir: (i: number) => void }) {
  const { pilote, exemples, lecons } = parcoursPour(id)
  const liste = exemples[page], ex = liste[indice]
  // Les dessins appartiennent à certaines pages de Ma journée. Les autres leçons ont des exemples et, parfois, un schéma.
  const dessin = pilote ? 0 : page
  const regle = pilote?.pages[page - 2]
  const schema = regle && 'exemples' in regle ? regle.schema : undefined
  const phrases = ex.jp.split(/(?<=。)/), sens = ex.fr.split(/(?<=\.) /)
  const onglets = <Onglets noms={liste.map(e => e.onglet)} actif={indice} choisir={choisir} dessins={dessin === 8 ? [chat, sac] : undefined} />
  return <section className="mj-exemples">
    <p><Riche>{lecons[page]}</Riche></p>
    {schema && <ol className="mj-schema" data-comparaison={schema.every(ligne => ligne.includes('→')) || undefined}>{schema.map((etape, i) => <li key={i}><Riche>{etape}</Riche></li>)}</ol>}
    {dessin === 3 || dessin === 11 ? liste.map((e, i) => <figure key={e.jp}>
      {dessin === 3 ? <Parc sortie={i === 1} /> : <Lieu action={i === 1} />}
      <div><Phrase jp={e.jp} /><figcaption><Riche>{e.fr}</Riche></figcaption></div>
    </figure>) : dessin === 6 ? <>
      {onglets}
      <Trajet etape={indice} />
      <div className="mj-paire" aria-live="polite">{phrases.map((jp, i) => <div key={jp}>
        <b className={i ? undefined : 'mj-vert'}>{i ? 'Destination' : 'Départ'}</b><Phrase jp={jp} /><small>{sens[i]}</small>
      </div>)}</div>
    </> : <>
      {dessin === 5 ? <div className="mj-reveil"><Heure heure={indice + 6} />{onglets}</div> : liste.length > 1 && onglets}
      <div aria-live="polite">
        <Phrase jp={ex.jp} grande />
        <div className="mj-sens"><Riche>{ex.fr}</Riche></div>
        <p><Riche>{ex.explication}</Riche></p>
      </div>
    </>}
    <Aide />
  </section>
}

/** Page 7, sous l'exercice. */
export function Pourquoi() {
  return <details className="mj-pourquoi"><summary><Texte>Pourquoi y a-t-il へは dans le dialogue ?</Texte></summary>
    <div lang="ja" className="mj-jp"><Mots jp={ehwa} /><Son jp={ehwa} /></div>
    <div className="mj-sens"><Texte>« Et pour aller au bureau, vous prenez le bus ? »</Texte></div>
    <p><Texte>へ indique la direction. は met le trajet vers le bureau en avant. Ensemble, へは se prononce « é wa ».</Texte></p>
  </details>
}
