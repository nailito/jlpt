import { exemplePhrase, separerTraduction } from '../logique/correction-mot'
import type { Regle } from '../logique/lecons-grammaire'
import { LaRegle } from './CorrectionRegle'
import { AutreExemple, Partie } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

/** « Que dis-tu ? » : la même structure que les autres corrections. Chaque phrase a sa traduction, puis ce qui va ou non dans la situation. */
export function CorrectionDire({ id, dire, choisi }: { id: string; dire: Regle['dire']; choisi: string | null }) {
  const { contenu } = useGrammaire()
  const [bonne, ...autres] = dire.choix.map((jp, i) => ({ jp, ...separerTraduction([dire.pourquoi, ...dire.raisons][i]) }))
  const prise = autres.find((c) => c.jp === choisi)
  const juste = choisi === bonne.jp
  const exemple = !juste && contenu && exemplePhrase(bonne.jp, id, contenu)
  const restent = autres.filter((c) => c !== prise)
  return (
    <div className="details-correction correction-en-parties">
      {prise && <PhraseDite titre="Ta réponse" {...prise} />}
      <PhraseDite titre="La bonne phrase" {...bonne} />
      <LaRegle id={id} />
      {exemple && <AutreExemple {...exemple} />}
      {!juste && (
        <Partie titre={restent.length > 1 ? 'Les autres choix' : 'L’autre choix'}>
          {restent.map((c) => (
            <details key={c.jp}>
              <summary data-long><span lang="ja" className="choix-ja"><Japonais>{c.jp}</Japonais></span> <span><Texte>{c.traduction ?? ''}</Texte></span></summary>
              <p><Texte>{c.suite}</Texte></p>
            </details>
          ))}
        </Partie>
      )}
    </div>
  )
}

const PhraseDite = ({ titre, jp, traduction, suite }: { titre: string; jp: string; traduction?: string; suite: string }) => (
  <Partie titre={titre}>
    <p lang="ja" className="phrase-expliquee"><Japonais>{jp}</Japonais></p>
    <p><Texte>{traduction ?? ''}</Texte></p>
    <p className="traduction"><Texte>{suite}</Texte></p>
  </Partie>
)
