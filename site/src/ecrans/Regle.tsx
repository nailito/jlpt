import type { ContenuGrammaire, Replique } from '../logique/lecons-grammaire'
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

/** « contexte » : hors de la leçon, chaque réplique vient avec celle d'avant, sinon une réponse arrive sans sa question. */
function CorpsRegle({ id, contenu, contexte }: { id: string; contenu: ContenuGrammaire; contexte?: boolean }) {
  const r = contenu.regles[id]
  const rangs = contexte ? [...new Set(r.repliques.flatMap((i) => (i > 0 ? [i - 1, i] : [i])))].sort((a, b) => a - b) : r.repliques
  const lecon = contenu.lecons.find((l) => l.regles.includes(id))
  return (
    <>
      {lecon && <Repliques lignes={rangs.map((i) => lecon.dialogue[i])} traduites />}
      <h3>Construire</h3>
      <ul className="construire">
        {r.construire.map((c) => (
          <li key={c.schema}>
            <p className="schema"><Texte>{c.schema}</Texte></p>
            <p lang="ja"><Japonais>{c.jp}</Japonais></p>
            <p className="traduction">{c.fr}</p>
          </li>
        ))}
      </ul>
      <h3>Quand l’utiliser</h3>
      <p><Texte>{r.quand}</Texte></p>
      <h3>Le piège</h3>
      <ul className="piege">
        <li data-etat="faux"><span className="masque">Faux : </span><span lang="ja"><Japonais>{r.piege.faux}</Japonais></span></li>
        <li data-etat="juste"><span className="masque">Juste : </span><span lang="ja"><Japonais>{r.piege.juste}</Japonais></span></li>
      </ul>
      <p><Texte>{r.piege.pourquoi}</Texte></p>
    </>
  )
}

/** À rouvrir sous n'importe quelle correction. Rien pour une règle qui n'a pas encore sa leçon. */
export function TouteLaRegle({ id }: { id: string }) {
  const { contenu } = useGrammaire()
  if (!contenu?.regles[id]) return null
  return <details className="toute-la-regle"><summary>Toute la règle</summary><div className="regle"><CorpsRegle id={id} contenu={contenu} contexte /></div></details>
}
