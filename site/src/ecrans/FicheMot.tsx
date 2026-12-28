import type { Mot } from '../logique/types'
import { useApplication } from './contexte'
import { Ecriture } from './Ecriture'
import { Exemple, Texte } from './Texte'
import { useVoixMot } from './voixMot'

/** Tout ce qu'on sait d'un mot : affiché en leçon et après une réponse. */
export function FicheMot({ mot }: { mot: Mot }) {
  const { kanji } = useApplication()
  const dire = useVoixMot(mot)
  return (
    <div data-role="fiche">
      <p data-role="mot" lang="ja">{mot.affixe && '～'}{mot.ecriture}</p>
      {mot.lecture !== mot.ecriture && <p data-role="lecture" lang="ja">{mot.lecture}</p>}
      <p data-role="sens">{mot.sens.join(', ')}</p>
      {mot.enKanji && <p data-role="en-kanji">S’écrit parfois <span lang="ja">{mot.enKanji}</span></p>}
      {mot.pourquoi && <p data-role="pourquoi"><Texte>{mot.pourquoi}</Texte></p>}
      <button type="button" data-role="ecouter" onClick={dire}>Écouter</button>
      {mot.phrase && (
        <figure data-role="phrase">
          <blockquote><Ecriture mode="lu"><Exemple de={mot.phrase} /></Ecriture></blockquote>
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
