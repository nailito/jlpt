import { useState } from 'react'
import { melanger, phrasesDe } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { choixTri } from '../logique/tri'
import type { Mot, PointGrammaire, Question } from '../logique/types'
import { FicheGrammaire } from './CarteGrammaire'
import { useApplication, useProgression } from './contexte'
import { FicheMot } from './FicheMot'
import { Japonais, Phrase, Texte } from './Texte'

interface Commandes {
  /** Range la carte dès la réponse. Faux si l'enregistrement a échoué. */
  ranger: (connu: boolean) => Promise<boolean>
  continuer: () => void
  signaler: () => Promise<void>
}

/** Une question sur un mot : juste, il est connu ; faux, il est à apprendre. */
export function TriMot({ mot, ...commandes }: Commandes & { mot: Mot }) {
  const { mots } = useApplication()
  const [choix] = useState(() => choixTri(mot, mots))
  return (
    <CarteTri {...commandes} choix={choix.map((c) => ({
      cle: `${c.lecture ?? ''}|${c.sens}`,
      vue: <>{c.lecture && <span lang="ja">{c.lecture}</span>}<span>{c.sens}</span></>,
    }))} correction={<FicheMot mot={mot} />} signalement="Le mot apparaît dans Progrès.">
      <p data-role="consigne">{choix[0].lecture ? 'Lecture et sens de ce mot ?' : 'Que veut dire ce mot ?'}</p>
      <p data-role="mot" lang="ja">{mot.affixe && '～'}{mot.ecriture}</p>
    </CarteTri>
  )
}

/** Une phrase à trou sur une règle. */
export function TriGrammaire({ point, ...commandes }: Commandes & { point: PointGrammaire }) {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const [q] = useState<Question>(() => melanger(phrasesDe(cleGrammaire(point.id), questions, journal))[0])
  return (
    <CarteTri {...commandes} choix={q.choix.map((c, i) => ({
      cle: c,
      vue: <span lang="ja"><Japonais>{c}</Japonais></span>,
      raison: i > 0 ? <><span lang="ja"><Japonais>{c}</Japonais></span> : <Texte>{q.raisons[i - 1]}</Texte></> : undefined,
    }))} correction={<FicheGrammaire point={point} exemples={[q.explication]} />} signalement="Le point apparaît dans Erreurs.">
      <p data-role="consigne">Quelle forme complète la phrase ?</p>
      <Phrase>{q.phrase}</Phrase>
    </CarteTri>
  )
}

interface Choix { cle: string; vue: React.ReactNode; raison?: React.ReactNode }
/** Le premier choix est le bon. */
interface Proprietes extends Commandes { choix: Choix[]; correction: React.ReactNode; signalement: string; children: React.ReactNode }

function CarteTri({ choix, correction, signalement, children, ranger, continuer, signaler }: Proprietes) {
  const [ordre] = useState(() => melanger(choix.map((c) => c.cle)))
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  const [signalee, setSignalee] = useState(false)
  const bon = choix[0].cle
  const juste = choisi === bon
  const repondre = async (cle: string | null) => {
    if (corrige) return
    if (!await ranger(cle === bon)) return
    setChoisi(cle)
    setCorrige(true)
  }
  const raison = choix.find((c) => c.cle === choisi)?.raison

  return (
    <>
      <div data-role="question" data-question="tri">{children}</div>
      <div className="choix-lecon choix-tri">
        {ordre.map((cle) => (
          <button key={cle} type="button" aria-disabled={corrige} onClick={() => void repondre(cle)}
            data-etat={!corrige ? undefined : cle === bon ? 'juste' : cle === choisi ? 'faux' : 'autre'}>
            {choix.find((c) => c.cle === cle)!.vue}
          </button>
        ))}
      </div>
      {/* Un seul bouton : la correction ne déplace rien au-dessus d'elle. */}
      <div data-role="reponses">
        <button type="button" data-role={corrige ? 'action-principale' : 'ne-sait-pas'} onClick={corrige ? continuer : () => void repondre(null)}>
          {corrige ? 'Continuer' : 'Je ne sais pas'}
        </button>
      </div>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}</strong> {juste ? 'Rangé dans « Connu ».' : choisi === null ? 'Tu le verras bientôt en leçon.' : 'Rangé dans « À apprendre ».'}</span>}
      </p>
      {corrige && raison && <p data-role="raison">{raison}</p>}
      {corrige && correction}
      {corrige && (signalee
        ? <p role="status">Signalé. {signalement}</p>
        : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Signaler une erreur</button>)}
    </>
  )
}
