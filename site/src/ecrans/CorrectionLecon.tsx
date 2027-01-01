import type { QuestionDialogue, Regle, Replique } from '../logique/lecons-grammaire'
import { LaRegle } from './CorrectionRegle'
import { Partie, PhraseDite } from './PartiesCorrection'
import { Japonais, Texte } from './Texte'
import { useGrammaire } from './useLecons'

/** Une phrase remise en ordre dans une leçon : ce qu'elle veut dire, la règle, puis la place de chaque morceau. */
export function CorrectionPhrase({ regle: id, ordre, donnee, juste }: { regle: string; ordre: Regle['ordre']; donnee: string[]; juste: boolean }) {
  const { contenu } = useGrammaire()
  const nuance = contenu?.regles[id]?.nuance
  return (
    <div className="details-correction correction-en-parties">
      {!juste && donnee.length > 0 && <Partie titre="Ta réponse"><p lang="ja" className="phrase-expliquee"><Japonais>{donnee.join('')}</Japonais></p></Partie>}
      <PhraseDite titre="La bonne réponse" jp={`${(juste ? donnee : ordre.morceaux).join('')}。`} traduction={`«\u00a0${ordre.fr}\u00a0»`} />
      <LaRegle id={id} />
      <Partie titre="Pourquoi cet ordre"><p><Texte>{ordre.pourquoi}</Texte></p></Partie>
      {!juste && nuance && <Partie titre="Ne confonds pas"><p><Texte>{nuance}</Texte></p></Partie>}
    </div>
  )
}

/** La question sur le dialogue : les répliques qui donnent la réponse, puis ce qui va ou non dans chaque choix. */
export function CorrectionDialogue({ question: q, dialogue, choisi }: { question: QuestionDialogue; dialogue: Replique[]; choisi: string | null }) {
  const [bonne, ...autres] = q.choix
  const pris = autres.indexOf(choisi ?? '')
  if (!q.repliques || !q.raisons) return null
  const raisons = q.raisons
  return (
    <div className="details-correction correction-en-parties">
      {pris >= 0 && <Partie titre="Ta réponse"><p><strong><Texte>{autres[pris]}</Texte></strong></p><p><Texte>{raisons[pris]}</Texte></p></Partie>}
      <Partie titre="La bonne réponse"><p><strong><Texte>{bonne}</Texte></strong></p></Partie>
      <Partie titre="Dans le dialogue">
        {q.repliques.map((n) => (
          <div key={n} className="phrase-cle">
            <p lang="ja" className="phrase-expliquee"><Japonais>{dialogue[n].jp}</Japonais></p>
            <p><Texte>{dialogue[n].fr}</Texte></p>
          </div>
        ))}
      </Partie>
      <Partie titre="Pourquoi"><p><Texte>{q.pourquoi!}</Texte></p></Partie>
      {choisi !== bonne && (
        <Partie titre={pris >= 0 ? 'L’autre choix' : 'Les autres choix'}>
          {autres.map((c, i) => i !== pris && <details key={c}><summary><span><Texte>{c}</Texte></span></summary><p><Texte>{raisons[i]}</Texte></p></details>)}
        </Partie>
      )}
    </div>
  )
}

interface Expression { jp: string; fr: string }

/** Le sens d'une expression : chaque mauvais choix est le sens d'une autre expression de la leçon. */
export function CorrectionExpression({ cible, autres, choisi }: { cible: Expression; autres: Expression[]; choisi: string | null }) {
  const sens = (e: Expression) => ({ jp: e.jp, traduction: `«\u00a0${e.fr}\u00a0»` })
  const prise = autres.find((e) => e.fr === choisi)
  return (
    <div className="details-correction correction-en-parties">
      {prise && <PhraseDite titre="Ta réponse" {...sens(prise)} suite="Ce sens est celui d’une autre expression de la leçon." />}
      <PhraseDite titre="La bonne réponse" {...sens(cible)} />
      {choisi !== cible.fr && (
        <Partie titre={prise ? 'L’autre choix' : 'Les autres choix'}>
          {autres.filter((e) => e !== prise).map((e) => <p key={e.jp}><span lang="ja" className="choix-ja"><Japonais>{e.jp}</Japonais></span> : <Texte>{sens(e).traduction}</Texte></p>)}
        </Partie>
      )}
    </div>
  )
}
