import { formesExpliquees, type ContenuGrammaire, type Regle as TRegle, type Replique } from '../logique/lecons-grammaire'
import type { PointGrammaire } from '../logique/types'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

export function Repliques({ lignes, traduites }: { lignes: Replique[]; traduites: boolean }) {
  return (
    <dl className="repliques">
      {lignes.map((l, i) => (
        <div key={i} data-qui={l.qui}>
          <dt>{l.qui === 'F' ? 'Femme' : 'Homme'}</dt>
          <dd lang="ja"><Japonais>{l.jp}</Japonais></dd>
          {traduites && <dd className="traduction"><Texte>{l.fr}</Texte></dd>}
        </div>
      ))}
    </dl>
  )
}

/** La règle entière : dans le dialogue, comment la construire, quand l'utiliser, le piège. */
export function Regle({ point, contenu }: { point: PointGrammaire; contenu: ContenuGrammaire }) {
  return (
    <section className="regle" aria-label={point.titre.replace(/｛(.+?)\|.+?｝/g, '$1')}>
      <p className="titre-regle" lang="ja"><Japonais>{point.titre}</Japonais></p>
      <p className="sens">{point.sens}</p>
      <CorpsRegle id={point.id} contenu={contenu} />
    </section>
  )
}

/** La fiche d'une leçon, en deux écrans courts : la comprendre sur un exemple découpé, puis la construire. */
export function FicheLecon({ point, regle, dialogue, partie }: { point: PointGrammaire; regle: TRegle; dialogue: Replique[]; partie: 'comprendre' | 'construire' }) {
  return (
    <section className="regle" aria-label={point.titre.replace(/｛(.+?)\|.+?｝/g, '$1')}>
      <p className="titre-regle" lang="ja"><Japonais>{point.titre}</Japonais></p>
      <p className="sens">{point.sens}</p>
      {partie === 'comprendre'
        ? (
          <>
            <Comprendre regle={regle} />
            <details className="toute-la-regle"><summary>Dans le dialogue</summary><Repliques lignes={regle.repliques.map((i) => dialogue[i])} traduites /></details>
          </>
        )
        : (
          <>
            <h3>Construire</h3>
            <Construire regle={regle} />
            <h3>Le piège</h3>
            <Piege regle={regle} />
          </>
        )}
    </section>
  )
}

function Comprendre({ regle }: { regle: TRegle }) {
  return (
    <>
      <h3>Décomposer</h3>
      <ul className="observer">
        {regle.observer.map((m, i) => (
          <li key={i}>
            <span lang="ja"><Japonais>{m.jp}</Japonais></span>
            <span className="role"><Texte>{m.role}</Texte></span>
          </li>
        ))}
      </ul>
      <h3>Quand l’utiliser</h3>
      <p><Texte>{regle.quand}</Texte></p>
      <h3>La nuance</h3>
      <p className="nuance"><Texte>{regle.nuance}</Texte></p>
    </>
  )
}

function Piege({ regle: { piege } }: { regle: TRegle }) {
  return (
    <>
      <ul className="piege">
        <li data-etat="faux"><span className="masque">Faux : </span><span lang="ja"><Japonais>{piege.faux}</Japonais></span></li>
        <li data-etat="juste"><span className="masque">Juste : </span><span lang="ja"><Japonais>{piege.juste}</Japonais></span></li>
      </ul>
      <p><Texte>{piege.pourquoi}</Texte></p>
    </>
  )
}

/** « contexte » : hors de la leçon, chaque réplique vient avec celle d'avant, sinon une réponse arrive sans sa question. */
function CorpsRegle({ id, contenu, contexte }: { id: string; contenu: ContenuGrammaire; contexte?: boolean }) {
  const r = contenu.regles[id]
  const rangs = contexte ? [...new Set(r.repliques.flatMap((i) => (i > 0 ? [i - 1, i] : [i])))].sort((a, b) => a - b) : r.repliques
  const lecon = contenu.lecons.find((l) => l.regles.includes(id))
  return (
    <>
      {lecon && <Repliques lignes={rangs.map((i) => lecon.dialogue[i])} traduites />}
      <Comprendre regle={r} />
      <h3>Construire</h3>
      <Construire regle={r} />
      <h3>Le piège</h3>
      <Piege regle={r} />
    </>
  )
}

export function Construire({ regle }: { regle: TRegle }) {
  return (
    <ul className="construire">
      {regle.construire.map((c) => (
        <li key={c.schema}>
          <p className="schema"><Texte>{c.schema}</Texte></p>
          <p lang="ja"><Japonais>{c.jp}</Japonais></p>
          <p className="traduction">{c.fr}</p>
        </li>
      ))}
    </ul>
  )
}

/** La règle dans une correction, pour quelqu'un qui ne l'a jamais vue : quand elle sert, une situation avec sa phrase, puis chaque forme avec son exemple. La fiche courte seulement si la leçon ne se charge pas. « lien » : vers la leçon, hors d'un exercice en cours. */
export function RegleSimple({ point, lien }: { point: PointGrammaire; lien?: boolean }) {
  const { contenu, erreur } = useGrammaire()
  const r = contenu?.regles[point.id]
  if (!r) return (contenu || erreur) && (
    <>
      <p data-role="formation"><Texte>{point.formation}</Texte></p>
      <p><Texte>{point.explication}</Texte></p>
    </>
  )
  const formes = formesExpliquees(r)
  const lecon = lien && contenu.lecons.find((l) => l.regles.includes(point.id))
  return (
    <div className="regle-simple">
      <p><Texte>{r.quand}</Texte></p>
      <div className="exemple-regle">
        <p><span className="etiquette">Exemple :</span> <Texte>{r.dire.situation}</Texte></p>
        <p lang="ja"><Japonais>{r.dire.choix[0]}</Japonais></p>
      </div>
      <Construire regle={r} />
      {formes.length > 0 && <ul className="formes">{formes.map((f) => <li key={f}><Texte>{f}</Texte></li>)}</ul>}
      {lecon && <p><a className="lien" href={`#/lecon/${lecon.id}`}>Voir la leçon</a></p>}
    </div>
  )
}

/** À rouvrir sous n'importe quelle correction. Rien pour une règle qui n'a pas encore sa leçon. */
export function TouteLaRegle({ id }: { id: string }) {
  const { contenu } = useGrammaire()
  if (!contenu?.regles[id]) return null
  return <details className="toute-la-regle"><summary>Toute la règle</summary><div className="regle"><CorpsRegle id={id} contenu={contenu} contexte /></div></details>
}
