import { useState } from 'react'
import { melanger } from '../logique/blocs'
import { choixAvecKanji } from '../logique/ecriture'
import { preuves } from '../logique/explication'
import { lectureJuste, lecturesDeQuestion } from '../logique/lecture'
import { enHiragana } from '../logique/production'
import type { Question, TypeQuestion } from '../logique/types'
import { aRetracer } from '../logique/trace'
import { useApplication } from './contexte'
import { Dialogue } from './Dialogue'
import { Correction } from './Correction'
import { PasDEcoute } from './PauseEcoute'
import { Ecriture, EcritureFigee } from './Ecriture'
import { useDelai, useTouches } from './reponse'
import { useRetracer } from './Retracer'
import { SaisieLecture } from './SaisieLecture'
import { Signaler } from './Signaler'
import { Japonais, Phrase, TexteALire } from './Texte'

export const CONSIGNES: Record<TypeQuestion, string> = {
  lecture_kanji: 'Comment se lit le mot marqué ?',
  orthographe: 'Comment s’écrit le mot marqué ?',
  contexte: 'Quel mot complète la phrase ?',
  paraphrase: 'Quelle phrase a presque le même sens ?',
  usage: 'Dans quelle phrase le mot est-il bien employé ?',
  forme: 'Quelle forme complète la phrase ?',
  ordre: 'Remets les quatre morceaux en ordre. Lequel va à la place de ★ ?',
  texte_trous: 'Lis le texte, puis complète le trou.',
  lecture: 'Lis le texte, puis réponds.',
  lecture_courte: 'Lis le texte, puis réponds.',
  lecture_moyenne: 'Lis le texte, puis réponds.',
  lecture_longue: 'Lis le texte, puis réponds.',
  lecture_info: 'Cherche la réponse dans le document.',
  ecoute: 'Écoute, puis réponds.',
  ecoute_tache: 'Écoute ce qu’il faut faire, puis réponds.',
  ecoute_points: 'Écoute la question, puis cherche la réponse dans le dialogue.',
  ecoute_generale: 'Écoute l’idée générale. La question et les choix ne sont lus qu’à la fin.',
  ecoute_expression: 'Que dit-on dans cette situation ?',
  ecoute_reponse: 'Écoute la phrase, puis choisis la bonne réponse.',
  ecoute_dictee: 'Écoute et recompose la phrase. Tout ne sert pas.',
}

interface Proprietes {
  question: Question
  /** Une seule écoute avant de répondre. */
  test: boolean
  /** La lecture du mot marqué est à écrire, sans choix. Lu au départ : répondre ne change pas la question. */
  aEcrire?: boolean
  /** Enregistre la réponse. « lecture » : juste ou non, quand elle a été écrite. Faux si l'enregistrement a échoué. */
  valider: (juste: boolean, lecture?: boolean) => Promise<boolean>
  continuer: () => void
  passer: () => void
  /** Met l'écoute en pause. */
  passerEcoute: () => void
}

/** Le test de niveau s'écrit comme à l'examen. Ailleurs, chaque mot suit ce que la personne sait lire. */
export function CarteQuestion(p: Proprietes) {
  return <EcritureFigee><Ecriture mode={p.test ? 'examen' : undefined}><Carte {...p} /></Ecriture></EcritureFigee>
}

function Carte({ question: q, test, aEcrire, valider, continuer, passer, passerEcoute }: Proprietes) {
  const [choix] = useState(() => q.ordre?.map((i) => q.choix[i]) ?? melanger(q.choix))
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  /** À l'écoute, on ne répond pas avant d'avoir lancé le dialogue. */
  const [lance, setLance] = useState(!q.audio)
  const pret = useDelai(corrige)
  const { motsParId } = useApplication()
  const bon = q.choix[0]
  const juste = choisi === bon
  const mot = q.lien?.startsWith('mot:') ? motsParId.get(q.lien.slice(4)) : undefined
  const [lectures] = useState(() => (aEcrire && !test && mot && q.type === 'lecture_kanji' ? lecturesDeQuestion(q, mot) : null))
  const { bloque, retracer } = useRetracer(!corrige || juste || test ? null
    : q.type === 'orthographe' ? { bon: aRetracer(bon, mot), choisi, mot }
      : q.type === 'lecture_kanji' && mot ? { bon: mot.ecriture, mot } : null, continuer)
  // Révéler les passages entendus sous les commandes pour ne pas déplacer les choix.
  const phraseEntendue = q.type.startsWith('ecoute_')
  const choixEntendus = !!q.ordre

  const repondre = async (reponse: string | null) => {
    if (corrige || !pret() || !await valider(reponse === bon)) return
    setChoisi(reponse)
    setCorrige(true)
  }
  /** Une autre lecture juste vaut la bonne réponse. */
  const ecrire = async (saisie: string | null) => {
    if (corrige || !pret()) return
    const reussi = saisie !== null && lectureJuste(saisie, lectures!)
    if (!await valider(reussi, reussi)) return
    setChoisi(reussi ? bon : saisie && enHiragana(saisie).trim())
    setCorrige(true)
  }
  const suite = () => { if (pret() && !bloque) continuer() }
  useTouches(corrige ? { continuer: suite } : {
    repondre: (rang) => { if (!lectures && lance && rang < choix.length) void repondre(choix[rang]) },
    passer: () => void (lectures ? ecrire(null) : repondre(null)),
  })

  return (
    <>
      <div data-role="question" data-question={q.type}>
        <p data-role="consigne">{CONSIGNES[q.type]}</p>
        {q.situation && <p data-role="situation">{q.situation}</p>}
        {q.texte && <TexteALire preuves={corrige ? preuves(q) : undefined}>{q.texte}</TexteALire>}
        {q.audio && <Dialogue key={String(corrige)} nom={q.audio} test={test} corrige={corrige} lancer={() => setLance(true)} passer={corrige ? continuer : passer} />}
        {!phraseEntendue && <Phrase>{q.avecKanji?.phrase ?? q.phrase}</Phrase>}
      </div>
      {lectures ? <SaisieLecture corrige={corrige} juste={juste} inconnue={choisi === null} bloque={bloque} repondre={(s) => void ecrire(s)} continuer={suite} /> : <>
      <fieldset data-role="choix" data-entendus={choixEntendus || undefined} data-attente={!lance || undefined} disabled={corrige || !lance}>
        <legend className="masque">Réponses</legend>
        <Ecriture appui={false}>
        {choix.map((c, i) => (
          <button key={c} type="button" onClick={() => void repondre(c)} data-choisi={(corrige && c === choisi) || undefined}
            data-etat={corrige ? (c === bon ? 'juste' : c === choisi ? 'faux' : 'autre') : undefined}>
            <span data-role="numero">{i + 1}</span>{!choixEntendus && <> <span lang="ja"><Japonais>{choixAvecKanji(q, c)}</Japonais></span></>}
          </button>
        ))}
        </Ecriture>
      </fieldset>
      <div data-role="reponses">
        <button type="button" data-role={corrige ? 'action-principale' : 'ne-sait-pas'} disabled={bloque}
          onClick={corrige ? suite : () => void repondre(null)}>
          {corrige ? 'Continuer' : 'Je ne sais pas'}
        </button>
        {corrige && (
          <span role="status" data-verdict={juste ? 'juste' : 'faux'}>
            {juste && <svg className="validation" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <path d="M5 12l5 5 9-10" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>}
            {juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}
          </span>
        )}
      </div>
      </>}
      {q.audio && !corrige && <PasDEcoute passer={() => { if (pret()) passerEcoute() }} />}
      {retracer}
      {corrige && (
        <section data-role="correction" data-resultat={juste ? 'juste' : 'faux'} aria-label="Correction">
          <Correction question={q} choix={choix} choisi={choisi} ecrite={!!lectures} />
        </section>
      )}
      {corrige && <Signaler cle={q.id} choisi={choisi ?? ''} choix={lectures ?? q.choix} />}
    </>
  )
}
