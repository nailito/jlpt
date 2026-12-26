import { useEffect, useState, type ReactNode } from 'react'
import { melanger, phrasesDe } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { choixTri, type ChoixTri } from '../logique/tri'
import type { Mot, PointGrammaire, Question } from '../logique/types'
import { FicheGrammaire } from './CarteGrammaire'
import { parler, useApplication, useProgression } from './contexte'
import { FicheMot } from './FicheMot'
import { Japonais, Phrase, Texte } from './Texte'

/** Le site ne demande jamais « Tu le savais ? » : il pose une question, et la réponse note la carte. */
interface Commandes {
  /** Enregistre dès la réponse. Faux si l'enregistrement a échoué. */
  noter: (juste: boolean) => Promise<boolean>
  continuer: () => void
}
interface Signalable { signaler: () => Promise<void> }

export interface Choix { cle: string; vue: ReactNode; raison?: ReactNode }

export const enChoix = (choix: ChoixTri[]): Choix[] => choix.map((c) => ({
  cle: `${c.lecture ?? ''}|${c.sens}`,
  vue: <>{c.lecture && <span lang="ja">{c.lecture}</span>}<span>{c.sens}</span></>,
}))

/** Une question sur un mot, écrit ou entendu. */
export function TestMot({ mot, oreille, indice, signaler, ...commandes }: Commandes & Signalable & { mot: Mot; oreille?: boolean; indice?: boolean }) {
  const { mots, voix } = useApplication()
  const [choix] = useState(() => choixTri(mot, mots, { oreille }))
  useEffect(() => { if (oreille && voix) parler(mot.lecture, voix) }, [])
  return (
    <CarteTest {...commandes} choix={enChoix(choix)} correction={<><FicheMot mot={mot} /><Signaler signaler={signaler} /></>}>
      <div data-role="question" data-question="test">
        <p data-role="consigne">{choix[0].lecture ? 'Lecture et sens de ce mot ?' : 'Que veut dire ce mot ?'}</p>
        {oreille
          ? <button type="button" data-role="ecouter" disabled={!voix} onClick={() => voix && parler(mot.lecture, voix)}>Écouter</button>
          : <p data-role="mot" lang="ja">{mot.affixe && '～'}{mot.ecriture}</p>}
        {!oreille && indice && mot.phrase && <p data-role="indice" lang="ja">{mot.phrase.jp}</p>}
      </div>
    </CarteTest>
  )
}

/** Une phrase à trou sur une règle. */
export function TestGrammaire({ point, signaler, ...commandes }: Commandes & Signalable & { point: PointGrammaire }) {
  const { questions } = useApplication()
  const { journal } = useProgression()
  const [q] = useState<Question>(() => {
    const cle = cleGrammaire(point.id), sures = phrasesDe(cle, questions, journal)
    // Toutes signalées : la carte reste à réviser, on en reprend une.
    return melanger(sures.length ? sures : phrasesDe(cle, questions, []))[0]
  })
  return (
    <CarteTest {...commandes} choix={q.choix.map((c, i) => ({
      cle: c,
      vue: <span lang="ja"><Japonais>{c}</Japonais></span>,
      raison: i > 0 ? <><span lang="ja"><Japonais>{c}</Japonais></span> : <Texte>{q.raisons[i - 1]}</Texte></> : undefined,
    }))} correction={<><FicheGrammaire point={point} exemples={[q.explication]} /><Signaler signaler={signaler} /></>}>
      <div data-role="question" data-question="test">
        <p data-role="consigne">Quelle forme complète la phrase ?</p>
        <Phrase>{q.phrase}</Phrase>
      </div>
    </CarteTest>
  )
}

interface Proprietes extends Commandes {
  /** Le premier est le bon. */
  choix: Choix[]
  correction?: ReactNode
  /** Ce qui est demandé. Une fonction peut changer d'aspect une fois la réponse donnée. */
  children: ReactNode | ((corrige: boolean) => ReactNode)
}

/** Quatre choix, « Je ne sais pas », puis la correction sous les boutons : rien ne bouge au-dessus. */
export function CarteTest({ choix, correction, children, noter, continuer }: Proprietes) {
  const [ordre] = useState(() => melanger(choix.map((c) => c.cle)))
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  const bon = choix[0].cle
  const juste = choisi === bon
  const repondre = async (cle: string | null) => {
    if (corrige) return
    if (!await noter(cle === bon)) return
    setChoisi(cle)
    setCorrige(true)
  }
  const raison = choix.find((c) => c.cle === choisi)?.raison

  return (
    <>
      {typeof children === 'function' ? children(corrige) : children}
      <div className="choix-lecon choix-tri">
        {ordre.map((cle) => (
          <button key={cle} type="button" aria-disabled={corrige} onClick={() => void repondre(cle)}
            data-etat={!corrige ? undefined : cle === bon ? 'juste' : cle === choisi ? 'faux' : 'autre'}>
            {choix.find((c) => c.cle === cle)!.vue}
          </button>
        ))}
      </div>
      <div data-role="reponses">
        <button type="button" data-role={corrige ? 'action-principale' : 'ne-sait-pas'} onClick={corrige ? continuer : () => void repondre(null)}>
          {corrige ? 'Continuer' : 'Je ne sais pas'}
        </button>
      </div>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}</strong></span>}
      </p>
      {corrige && raison && <p data-role="raison">{raison}</p>}
      {corrige && correction}
    </>
  )
}

export function Signaler({ signaler }: Signalable) {
  const [signalee, setSignalee] = useState(false)
  return signalee
    ? <p role="status">Signalé ✓</p>
    : <button type="button" data-role="signaler" onClick={() => void signaler().then(() => setSignalee(true))}>Signaler une erreur</button>
}
