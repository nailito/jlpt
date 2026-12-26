import type { Mot } from '../logique/types'
import { parler, useApplication } from './contexte'

/** Tout ce qu'on sait d'un mot : affiché en leçon et après une réponse. */
export function FicheMot({ mot }: { mot: Mot }) {
  const { kanji, voix } = useApplication()
  return (
    <div data-role="fiche">
      <p data-role="mot" lang="ja">{mot.affixe && '～'}{mot.ecriture}</p>
      <p data-role="lecture" lang="ja">{mot.lecture}</p>
      <p data-role="sens">{mot.sens.join(', ')}</p>
      {voix && <button type="button" data-role="ecouter" onClick={() => parler(mot.lecture, voix)}>Écouter</button>}
      {mot.phrase && (
        <figure data-role="phrase">
          <blockquote lang="ja">{mot.phrase.jp}</blockquote>
          <figcaption>
            {mot.phrase.fr}
            {mot.phrase.id && <> <a href={`https://tatoeba.org/fr/sentences/show/${mot.phrase.id}`} target="_blank" rel="noreferrer">Tatoeba</a></>}
          </figcaption>
        </figure>
      )}
      {mot.kanji.length > 0 && (
        <dl data-role="kanji">
          {mot.kanji.map((k) => (
            <div key={k}>
              <dt lang="ja">{k}</dt>
              <dd>{kanji[k].sens.join(', ')}</dd>
              <dd lang="ja">{[...kanji[k].on, ...kanji[k].kun].join('、')}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
