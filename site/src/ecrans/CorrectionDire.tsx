import { exemplePhrase, separerTraduction } from '../logique/correction-mot'
import type { Regle } from '../logique/lecons-grammaire'
import { LaRegle } from './CorrectionRegle'
import { AutreExemple, AutresPhrases, PhraseDite } from './PartiesCorrection'
import { useGrammaire } from './useLecons'

/** « Que dis-tu ? » : la même structure que les autres corrections. Chaque phrase a sa traduction, puis ce qui va ou non dans la situation. */
export function CorrectionDire({ id, dire, choisi }: { id: string; dire: Regle['dire']; choisi: string | null }) {
  const { contenu } = useGrammaire()
  const [bonne, ...autres] = dire.choix.map((jp, i) => ({ jp, ...separerTraduction([dire.pourquoi, ...dire.raisons][i]) }))
  const prise = autres.find((c) => c.jp === choisi)
  const juste = choisi === bonne.jp
  const exemple = !juste && contenu && exemplePhrase(bonne.jp, id, contenu)
  return (
    <div className="details-correction correction-en-parties">
      {prise && <PhraseDite titre="Ta réponse" {...prise} />}
      <PhraseDite titre="La bonne phrase" {...bonne} />
      <LaRegle id={id} />
      {exemple && <AutreExemple {...exemple} />}
      {!juste && <AutresPhrases phrases={autres.filter((c) => c !== prise)} />}
    </div>
  )
}
