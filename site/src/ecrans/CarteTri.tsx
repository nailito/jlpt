import { useEffect, useState, type ReactNode } from 'react'
import { melanger, phrasesDe } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { raisonsKanji, raisonsMot } from '../logique/explication'
import type { KanjiLecon, Lecon } from '../logique/lecons'
import { lectureDonnee } from '../logique/niveaux'
import { questionsMot, type QuestionsMot } from '../logique/tri'
import type { Mot, PointGrammaire, Question } from '../logique/types'
import { FicheGrammaire } from './CarteGrammaire'
import { useApplication, useVise } from './contexte'
import { AutresChoix } from './Explication'
import { FicheMot } from './FicheMot'
import { PasDEcoute } from './PauseEcoute'
import { useDelai, useTouches } from './reponse'
import { useRetracer } from './Retracer'
import { Signaler } from './Signaler'
import { Exemple, Japonais, MotEcrit, Phrase, Texte } from './Texte'
import { useVoixMot } from './voixMot'

/** Le site ne demande jamais « Tu le savais ? » : il pose une question, et la réponse note la carte. */
interface Commandes {
  /** Enregistre dès la réponse. Faux si l'enregistrement a échoué. */
  noter: (juste: boolean) => Promise<boolean>
  continuer: () => void
}

interface Choix { cle: string; vue: ReactNode }

/** Une question d'une carte. Le premier choix est le bon. « raisons » : ce qu'était chaque mauvais choix, dans l'ordre. « pourquoi » : l'explication du bon ; chaque phrase a alors la sienne, écrite en entier. */
export interface Etape { consigne: string; choix: Choix[]; raisons?: string[]; pourquoi?: string }

const enChoix = (textes: string[], lang?: 'ja'): Choix[] => textes.map((t) => ({ cle: t, vue: <span lang={lang}>{t}</span> }))

/** Pour un mot : comment il se lit, puis ce qu'il veut dire. */
export const etapesMot = (mot: Mot, { lectures, sens }: QuestionsMot, mots: Mot[]): Etape[] => [
  ...(lectures ? [{ consigne: 'Comment se lit ce mot ?', choix: enChoix(lectures, 'ja'), raisons: raisonsMot('lecture', mot, lectures, mots) }] : []),
  { consigne: 'Que veut dire ce mot ?', choix: enChoix(sens), raisons: raisonsMot('sens', mot, sens, mots) },
]
export const etapesKanji = (fiche: KanjiLecon, sens: string[], lecons: Lecon[]): Etape[] =>
  [{ consigne: 'Que veut dire ce kanji ?', choix: enChoix(sens), raisons: raisonsKanji(fiche, sens, lecons) }]

/** Une carte sur un mot, écrit ou entendu. */
export function TestMot({ mot, oreille, indice, passerEcoute, ...commandes }: Commandes & { mot: Mot; oreille?: boolean; indice?: boolean; passerEcoute?: () => void }) {
  const { mots } = useApplication()
  const vise = useVise()
  const dire = useVoixMot(mot)
  const [lu] = useState(() => lectureDonnee(mot, vise))
  const [etapes] = useState(() => etapesMot(mot, questionsMot(mot, mots, vise, { oreille }), mots))
  useEffect(() => { if (oreille) dire() }, [])
  return (
    <CarteTest {...commandes} etapes={etapes} passerEcoute={oreille ? passerEcoute : undefined} retrace={oreille ? undefined : { bon: mot.ecriture, mot }} cle={`${oreille ? 'ecoute' : 'mot'}:${mot.id}`} correction={<FicheMot mot={mot} />}>
      {({ rang }) => (
        <div data-role="question" data-question="test">
          <p data-role="consigne" aria-live="polite">{etapes[rang].consigne}</p>
          {oreille
            ? <button type="button" data-role="ecouter" onClick={dire}>Écouter</button>
            : <p data-role="mot" lang="ja">{mot.affixe && '～'}<MotEcrit mot={mot} lu={lu} /></p>}
          {/* La ligne est réservée dès la première question : les choix ne bougent pas. */}
          {etapes.length > 1 && <p data-role="lecture" lang="ja">{rang > 0 ? mot.lecture : '\u00a0'}</p>}
          {/* Les lectures de la phrase diraient celle du mot : seulement quand elle est déjà donnée. */}
          {!oreille && indice && mot.phrase && <p data-role="indice" lang="ja">{lu ? <Exemple de={mot.phrase} /> : mot.phrase.jp}</p>}
        </div>
      )}
    </CarteTest>
  )
}

/** Compléter une phrase : chaque mauvais choix a sa raison. */
export const etapeTrou = (q: Question): Etape => ({
  consigne: 'Quelle forme complète la phrase ?',
  choix: q.choix.map((c) => ({ cle: c, vue: <span lang="ja"><Japonais>{c}</Japonais></span> })),
  raisons: q.raisons,
})

/** Une phrase à trou sur une règle. */
export function TestGrammaire({ point, ...commandes }: Commandes & { point: PointGrammaire }) {
  const { questions } = useApplication()
  const [q] = useState<Question>(() => melanger(phrasesDe(cleGrammaire(point.id), questions))[0])
  return (
    <CarteTest {...commandes} etapes={[etapeTrou(q)]} cle={q.id} correction={<FicheGrammaire point={point} exemples={[q.explication]} />}>
      {() => (
        <div data-role="question" data-question="test">
          <p data-role="consigne">Quelle forme complète la phrase ?</p>
          <Phrase>{q.phrase}</Phrase>
        </div>
      )}
    </CarteTest>
  )
}

interface Proprietes extends Commandes {
  /** Posées l'une après l'autre. Une erreur arrête la carte. */
  etapes: Etape[]
  correction?: ReactNode
  /** Une règle entière, longue : sous le bouton pour signaler. */
  rappel?: ReactNode
  /** Ce qui est posé, pour le signaler. */
  cle: string
  /** Ce qu'il faut retracer après une erreur. Absent si la carte ne montre pas de kanji à apprendre. */
  retrace?: { bon: string; mot?: Mot }
  /** Met l'écoute en pause. Absent si la carte se fait sans le son. */
  passerEcoute?: () => void
  /** Ce qui est demandé, au-dessus des choix. */
  children: (etat: { rang: number; corrige: boolean }) => ReactNode
}

/** Quatre choix, « Je ne sais pas », puis la correction sous les boutons : rien ne bouge au-dessus. */
export function CarteTest({ etapes, cle: signale, correction, rappel, retrace, passerEcoute, children, noter, continuer }: Proprietes) {
  const [ordres] = useState(() => etapes.map((e) => melanger(e.choix.map((c) => c.cle))))
  const [rang, setRang] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  const pret = useDelai(corrige ? -1 : rang)
  const { choix, raisons, pourquoi } = etapes[rang]
  const bon = choix[0].cle
  const juste = choisi === bon
  const repondre = async (cle: string | null) => {
    if (corrige || !pret()) return
    if (cle === bon && rang + 1 < etapes.length) {
      setRang(rang + 1)
      return
    }
    if (!await noter(cle === bon)) return
    setChoisi(cle)
    setCorrige(true)
  }
  const { bloque, retracer } = useRetracer(corrige && !juste && retrace ? retrace : null, continuer)
  const suite = () => { if (pret() && !bloque) continuer() }
  useTouches(corrige ? { continuer: suite } : {
    repondre: (n) => { if (n < ordres[rang].length) void repondre(ordres[rang][n]) },
    passer: () => void repondre(null),
  })
  const raison = raisons?.[choix.findIndex((c) => c.cle === choisi) - 1]

  return (
    <>
      {children({ rang, corrige })}
      <div className="choix-lecon">
        {ordres[rang].map((cle) => (
          <button key={`${rang}-${cle}`} type="button" aria-disabled={corrige} onClick={() => void repondre(cle)}
            data-etat={!corrige ? undefined : cle === bon ? 'juste' : cle === choisi ? 'faux' : 'autre'}>
            {choix.find((c) => c.cle === cle)!.vue}
          </button>
        ))}
      </div>
      <div data-role="reponses">
        <button type="button" data-role={corrige ? 'action-principale' : 'ne-sait-pas'} disabled={bloque} onClick={corrige ? suite : () => void repondre(null)}>
          {corrige ? 'Continuer' : 'Je ne sais pas'}
        </button>
      </div>
      {passerEcoute && !corrige && <PasDEcoute passer={() => { if (pret()) passerEcoute() }} />}
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}</strong></span>}
      </p>
      {corrige && pourquoi && <PhrasesExpliquees choix={choix} pourquoi={[pourquoi, ...(raisons ?? [])]} choisi={choisi} />}
      {corrige && !pourquoi && raison && <p data-role="raison"><Texte>{choisi!}</Texte> : <Texte>{raison}</Texte></p>}
      {retracer}
      {corrige && !pourquoi && !juste && raisons && <div className="details-correction"><AutresChoix choix={choix.map((c) => c.cle)} raisons={raisons} choisi={choisi} /></div>}
      {corrige && correction}
      {corrige && <Signaler cle={signale} choisi={choisi ?? ''} choix={choix.map((c) => c.cle)} />}
      {corrige && rappel}
    </>
  )
}

/** Chaque phrase proposée, avec ce qu'elle veut dire et pourquoi elle va ou non. Après une bonne réponse, seulement la bonne. */
function PhrasesExpliquees({ choix, pourquoi, choisi }: { choix: Choix[]; pourquoi: string[]; choisi: string | null }) {
  const prise = choix.findIndex((c) => c.cle === choisi)
  const autres = choix.map((_, i) => i).filter((i) => i > 0 && i !== prise)
  const parties = [
    ...(prise > 0 ? [{ titre: 'Ta réponse', rangs: [prise] }] : []),
    { titre: 'La bonne réponse', rangs: [0] },
    ...(prise === 0 ? [] : [{ titre: autres.length > 1 ? 'Les autres choix' : 'L’autre choix', rangs: autres }]),
  ]
  return (
    <div className="details-correction phrases-expliquees">
      {parties.map(({ titre, rangs }) => (
        <section key={titre}>
          <h2>{titre}</h2>
          {rangs.map((i) => (
            <div key={i}>
              <p className="phrase-expliquee">{choix[i].vue}</p>
              <p><Texte>{pourquoi[i]}</Texte></p>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
