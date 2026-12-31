import { choixAvecKanji } from '../logique/ecriture'
import { preuves, surligner, traductionDe, type Traduction } from '../logique/explication'
import { causeDe } from '../logique/questions'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { CorrectionEcoute, CorrectionReponse, nomVoix } from './CorrectionEcoute'
import { CorrectionKanji, CorrectionMot, CorrectionPhrases } from './CorrectionMot'
import { CorrectionOrdre } from './CorrectionOrdre'
import { CorrectionRegle } from './CorrectionRegle'
import { Ecriture } from './Ecriture'
import { Details, Explication, PhrasesExpliquees } from './Explication'
import { Japonais, Texte, TexteALire } from './Texte'
import { useTextesFr } from './useLecons'

interface Proprietes {
  question: Question
  /** Les choix dans l'ordre où ils ont été montrés ou dits. */
  choix?: string[]
  /** Absent après « Je ne sais pas ». */
  choisi: string | null
  /** La question est revue plus tard, sans ses choix à l'écran. */
  seule?: boolean
  /** La réponse a été écrite : aucun choix n'a été montré. */
  ecrite?: boolean
  /** Traduction d'un livret officiel, qui n'est pas dans les textes du site. */
  fr?: Traduction
}

/** Toute la correction d'une question : la réponse, sa raison, la traduction, puis les autres choix. Celle d'un mot montre toujours les lectures. */
export function Correction(p: Proprietes) {
  return <Ecriture mode={['mot', 'kanji'].includes(causeDe(p.question)) ? 'lu' : undefined}><TouteLaCorrection {...p} /></Ecriture>
}

function TouteLaCorrection({ question: q, choix, choisi, seule, ecrite, fr: donnee }: Proprietes) {
  const { contenu } = useTextesFr()
  const { motsParId } = useApplication()
  const fr = donnee ?? (contenu && traductionDe(q, contenu))
  if (q.pieges) return <CorrectionDictee question={q} choisi={choisi} seule={seule} />
  const mot = motsParId.get(q.lien?.slice(4) ?? '')
  if (q.type === 'contexte' && q.pourquoi) return <CorrectionMot question={q} mot={mot} choisi={choisi} />
  if ((q.type === 'paraphrase' || q.type === 'usage') && q.pourquoi) return <CorrectionPhrases question={q} mot={mot} choisi={choisi} />
  // Un livret officiel a ses propres explications.
  if ((q.type === 'lecture_kanji' || q.type === 'orthographe') && !q.pourquoi) return <CorrectionKanji question={q} mot={mot} choisi={choisi} ecrite={ecrite} />
  if ((q.type === 'forme' || q.type === 'texte_trous') && q.pourquoi) return <><CorrectionRegle question={q} choisi={choisi} versLecon={seule} /><TexteEnFrancais fr={fr} /></>
  if (q.cles) return <><CorrectionEcoute question={q} choisi={choisi} seule={seule} questionFr={fr?.question} />{q.script ? <LeDialogue question={q} fr={fr} /> : <TexteEnFrancais fr={fr} />}</>
  // Un livret officiel a ses propres explications. Après une bonne réponse, les autres ne sont écrites que dans le dialogue.
  if ((q.type === 'ecoute_reponse' || q.type === 'ecoute_expression') && !donnee) return <><CorrectionReponse question={q} choisi={choisi} seule={seule} fr={fr} />{choisi === q.choix[0] && <LeDialogue question={q} fr={fr} />}</>
  if (q.type === 'ordre' && q.sensMorceaux) return <CorrectionOrdre question={q} choisi={choisi} versLecon={seule} />
  const bon = q.choix[0]
  const juste = choisi === bon
  const passages = preuves(q)
  return (
    <>
      {q.type.startsWith('ecoute_') && !seule && <p lang="ja"><Japonais>{q.phrase}</Japonais></p>}
      {fr?.question && !q.situation && (!juste || q.script) && <p className="traduction"><Texte>{fr.question}</Texte></p>}
      {q.ordre
        ? <ChoixEntendus question={q} choix={choix ?? q.ordre.map((i) => q.choix[i])} choisi={choisi} traductions={fr?.choix} />
        : q.pourquoi ? <PhrasesExpliquees choix={q.choix.map((c) => ({ cle: c, vue: <Choix>{choixAvecKanji(q, c)}</Choix> }))} pourquoi={[q.pourquoi, ...q.raisons]} choisi={choisi} />
        : (
          <>
            {(!juste || seule) && <p data-role="bonne-reponse">Bonne réponse : <Choix>{choixAvecKanji(q, bon)}</Choix></p>}
            {!juste && fr?.reponse && /[ぁ-ヿ㐀-鿿]/.test(bon.replace('円', '')) && <p className="traduction"><Texte>{fr.reponse}</Texte></p>}
            {!juste && choisi && <p data-role="raison">{seule && 'Ta réponse : '}<Choix>{choixAvecKanji(q, choisi)}</Choix> : <Texte>{q.raisons[q.choix.indexOf(choisi) - 1]}</Texte></p>}
          </>
        )}
      <Explication question={q} />
      {q.texte && passages.length > 0 && <p className="traduction">Le passage qui le dit est surligné dans le texte.</p>}
      <Details question={q} choisi={choisi} replie={juste} sansAutres={!!q.ordre || (!!q.pourquoi && !juste)} versLecon={seule} />
      {!q.script && <TexteEnFrancais fr={fr} />}
      {q.script && <LeDialogue question={q} fr={fr} />}
    </>
  )
}

/** Tout ce qui est dit, avec les phrases clés surlignées. */
function LeDialogue({ question: q, fr }: { question: Question; fr?: Traduction | null }) {
  const passages = preuves(q)
  return (
    <details data-role="script">
      <summary>Lire le dialogue</summary>
      <dl>
        {/* Le numéro dit avant chaque choix n'apprend rien ici. */}
        {q.script!.split('\n').map((l, i) => !/^N: \d$/.test(l) && (
          <div key={i}>
            <dt>{nomVoix(l.split(':')[0])}</dt>
            <dd lang="ja"><Japonais>{surligner(l.slice(l.indexOf(' ') + 1), passages)}</Japonais></dd>
            {fr?.lignes[i] && <dd className="traduction"><Texte>{fr.lignes[i]}</Texte></dd>}
          </div>
        ))}
      </dl>
    </details>
  )
}

function TexteEnFrancais({ fr }: { fr?: Traduction | null }) {
  if (!fr?.lignes.length) return null
  return (
    <details data-role="texte-fr">
      <summary>Lire le texte en français</summary>
      <TexteALire langue="fr">{fr.lignes.join('\n')}</TexteALire>
    </details>
  )
}

function CorrectionDictee({ question: q, choisi, seule }: Pick<Proprietes, 'question' | 'choisi' | 'seule'>) {
  return (
    <>
      {/* Dans le carnet d'erreurs, la phrase est déjà le titre. */}
      {!seule && choisi !== q.choix[0] && <p data-role="bonne-reponse">On entend : <Choix>{q.phrase}</Choix></p>}
      <div data-role="explication"><p><span className="etiquette">Traduction :</span> <Texte>{q.explication}</Texte></p></div>
      <div className="details-correction">
        <section>
          <h2>{q.pieges!.length > 1 ? 'Les morceaux en trop' : 'Le morceau en trop'}</h2>
          <ul>{q.pieges!.map((p, i) => <li key={p}><Choix>{p.replace(/、$/, '')}</Choix> : <Texte>{q.raisons[i]}</Texte></li>)}</ul>
        </section>
      </div>
    </>
  )
}

/** Un choix, le plus souvent en japonais. Un dessin d'un livret est décrit en français. */
function Choix({ children }: { children: string }) {
  return /[a-zà-ÿ]{2}/.test(children) ? <Texte>{children}</Texte> : <span lang="ja"><Japonais>{children}</Japonais></span>
}

/** Les choix qu'on a seulement entendus : écrits, traduits, avec la raison de chacun. */
function ChoixEntendus({ question: q, choix, choisi, traductions }: { question: Question; choix: string[]; choisi: string | null; traductions?: string[] }) {
  return (
    <ol className="choix-entendus">
      {choix.map((c) => {
        const i = q.choix.indexOf(c)
        return (
          <li key={c} data-etat={i === 0 ? 'juste' : c === choisi ? 'faux' : undefined}>
            <span lang="ja"><Japonais>{c}</Japonais></span>
            {i === 0 && <strong> Bonne réponse</strong>}
            {i > 0 && c === choisi && <strong> Ta réponse</strong>}
            {traductions?.[i] && <p className="traduction"><Texte>{traductions[i]}</Texte></p>}
            {i > 0 && <p><Texte>{q.raisons[i - 1]}</Texte></p>}
          </li>
        )
      })}
    </ol>
  )
}
