import { useEffect, useRef, useState, type ReactNode } from 'react'
import { melanger, phrasesDe } from '../logique/blocs'
import { cleGrammaire } from '../logique/cartes'
import { raisonsKanji, raisonsMot } from '../logique/explication'
import { aBesoinDunePhrase, lectureJuste, lecturesDuMot } from '../logique/lecture'
import type { KanjiLecon, Lecon } from '../logique/lecons'
import { lectureDonnee } from '../logique/niveaux'
import { enHiragana } from '../logique/production'
import { sensCourt } from '../logique/proches'
import { questionsMot, type QuestionsMot } from '../logique/tri'
import type { Mot, PointGrammaire, Question } from '../logique/types'
import { useApplication, useVise } from './contexte'
import { CorrectionRegle } from './CorrectionRegle'
import { Ecriture } from './Ecriture'
import { AutresChoix, type Choix } from './Explication'
import { FicheMot } from './FicheMot'
import { PasDEcoute } from './PauseEcoute'
import { useDelai, useTouches } from './reponse'
import { useRetracer } from './Retracer'
import { SaisieLecture } from './SaisieLecture'
import { Signaler } from './Signaler'
import { Exemple, Japonais, MotEcrit, Phrase, Texte } from './Texte'
import { useVoixMot } from './voixMot'

/** Le site ne demande jamais « Tu le savais ? » : il pose une question, et la réponse note la carte. */
interface Commandes {
  /** Enregistre dès la réponse. « lecture » : juste ou non, quand elle a été écrite. Faux si l'enregistrement a échoué. */
  noter: (juste: boolean, lecture?: boolean) => Promise<boolean>
  continuer: () => void
}

/** Une question d'une carte. Le premier choix est le bon. « raisons » : ce qu'était chaque mauvais choix, dans l'ordre. */
export interface Etape {
  consigne: string
  choix: Choix[]
  raisons?: string[]
  /** Réponse à écrire, sans choix : toutes les lectures acceptées. */
  saisie?: string[]
  /** Les lectures de la même écriture dans un autre sens, avec ce sens : 一日 lu いちにち, « une journée ». */
  homographes?: Map<string, string>
}

const enChoix = (textes: string[], lang?: 'ja'): Choix[] => textes.map((t) => ({ cle: t, vue: <span lang={lang}>{t}</span> }))

/** Pour un mot : comment il se lit, puis ce qu'il veut dire. « aEcrire » : sa lecture est à écrire (voir lecture.ts). */
export const etapesMot = (mot: Mot, { lectures, sens }: QuestionsMot, mots: Mot[], aEcrire = false): Etape[] => [
  ...(lectures && aEcrire ? [{ consigne: 'Comment se lit ce mot ?', choix: enChoix([mot.lecture], 'ja'), saisie: lecturesDuMot(mot),
    homographes: new Map(mots.filter((m) => m.ecriture === mot.ecriture && m.id !== mot.id).map((m) => [m.lecture, sensCourt(m)])) }]
    : lectures ? [{ consigne: 'Comment se lit ce mot ?', choix: enChoix(lectures, 'ja'), raisons: raisonsMot('lecture', mot, lectures, mots) }] : []),
  { consigne: 'Que veut dire ce mot ?', choix: enChoix(sens), raisons: raisonsMot('sens', mot, sens, mots) },
]
export const etapesKanji = (fiche: KanjiLecon, sens: string[], lecons: Lecon[]): Etape[] =>
  [{ consigne: 'Que veut dire ce kanji ?', choix: enChoix(sens), raisons: raisonsKanji(fiche, sens, lecons) }]

/** Une carte sur un mot, écrit ou entendu. */
export function TestMot({ mot, oreille, indice, aEcrire, passerEcoute, ...commandes }: Commandes & { mot: Mot; oreille?: boolean; indice?: boolean; aEcrire?: boolean; passerEcoute?: () => void }) {
  const { mots } = useApplication()
  const vise = useVise()
  const dire = useVoixMot(mot)
  const [lu] = useState(() => lectureDonnee(mot, vise))
  const [etapes] = useState(() => etapesMot(mot, questionsMot(mot, mots, vise, { oreille }), mots, aEcrire))
  useEffect(() => { if (oreille) dire() }, [])
  return (
    <Ecriture mode="lu"><CarteTest {...commandes} etapes={etapes} passerEcoute={oreille ? passerEcoute : undefined} retrace={oreille ? undefined : { bon: mot.ecriture, mot }} cle={`${oreille ? 'ecoute' : 'mot'}:${mot.id}`} correction={<FicheMot mot={mot} />}>
      {({ rang }) => (
        <div data-role="question" data-question="test">
          <p data-role="consigne" aria-live="polite">{etapes[rang].consigne}</p>
          {oreille
            ? <button type="button" data-role="ecouter" onClick={dire}>Écouter</button>
            : <p data-role="mot" lang="ja">{mot.affixe && '～'}<MotEcrit mot={mot} lu={lu} /></p>}
          {/* La ligne est réservée dès la première question : les choix ne bougent pas. */}
          {etapes.length > 1 && <p data-role="lecture" lang="ja">{rang > 0 ? mot.lecture : '\u00a0'}</p>}
          {/* Les lectures de la phrase diraient celle du mot : seulement quand elle est déjà donnée. */}
          {!oreille && (indice || (etapes[0].saisie && aBesoinDunePhrase(mot))) && mot.phrase && <p data-role="indice" lang="ja">{lu ? <Exemple de={mot.phrase} /> : mot.phrase.jp}</p>}
        </div>
      )}
    </CarteTest></Ecriture>
  )
}

/** Compléter une phrase. Sa correction est CorrectionRegle. */
export const etapeTrou = (q: Question): Etape => ({
  consigne: 'Quelle forme complète la phrase ?',
  choix: q.choix.map((c) => ({ cle: c, vue: <span lang="ja"><Japonais>{c}</Japonais></span> })),
})

/** Une phrase à trou sur une règle. */
export function TestGrammaire({ point, ...commandes }: Commandes & { point: PointGrammaire }) {
  const { questions } = useApplication()
  const [q] = useState<Question>(() => melanger(phrasesDe(cleGrammaire(point.id), questions))[0])
  return (
    <CarteTest {...commandes} etapes={[etapeTrou(q)]} cle={q.id} correction={(choisi) => <CorrectionRegle question={q} choisi={choisi} />}>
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
  /** Sous le verdict. Une fonction reçoit la réponse donnée, null après « Je ne sais pas », et le rang de la question. */
  correction?: ReactNode | ((choisi: string | null, rang: number) => ReactNode)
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
export function CarteTest({ etapes, cle: signale, correction, retrace, passerEcoute, children, noter, continuer }: Proprietes) {
  const [ordres] = useState(() => etapes.map((e) => melanger(e.choix.map((c) => c.cle))))
  const [rang, setRang] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null)
  const [corrige, setCorrige] = useState(false)
  const pret = useDelai(corrige ? -1 : rang)
  /** Gardée jusqu'à la fin de la carte : elle est notée avec le sens. */
  const lecture = useRef<boolean>(undefined)
  const { choix, raisons, saisie, homographes } = etapes[rang]
  const bon = choix[0].cle
  const juste = choisi === bon
  const repondre = async (cle: string | null) => {
    if (corrige || !pret()) return
    if (saisie) lecture.current = cle === bon
    if (cle === bon && rang + 1 < etapes.length) {
      setRang(rang + 1)
      return
    }
    if (!await noter(cle === bon, lecture.current)) return
    setChoisi(cle)
    setCorrige(true)
  }
  /** Une autre lecture juste vaut la bonne réponse. */
  const ecrire = (reponse: string | null) => void repondre(reponse === null ? null : lectureJuste(reponse, saisie!) ? bon : enHiragana(reponse).trim())
  const { bloque, retracer } = useRetracer(corrige && !juste && retrace ? retrace : null, continuer)
  const suite = () => { if (pret() && !bloque) continuer() }
  useTouches(corrige ? { continuer: suite } : {
    repondre: (n) => { if (!saisie && n < ordres[rang].length) void repondre(ordres[rang][n]) },
    passer: () => void repondre(null),
  })
  const raison = raisons?.[choix.findIndex((c) => c.cle === choisi) - 1]

  return (
    <>
      {children({ rang, corrige })}
      {saisie ? <SaisieLecture corrige={corrige} juste={juste} inconnue={choisi === null} bloque={bloque} repondre={ecrire} continuer={suite} /> : <>
      <div className="choix-lecon">
        {ordres[rang].map((cle) => (
          <button key={`${rang}-${cle}`} type="button" aria-disabled={corrige} onClick={() => void repondre(cle)}
            data-etat={!corrige ? undefined : cle === bon ? 'juste' : cle === choisi ? 'faux' : 'autre'}>
            <Ecriture appui={false}>{choix.find((c) => c.cle === cle)!.vue}</Ecriture>
          </button>
        ))}
      </div>
      <div data-role="reponses">
        <button type="button" data-role={corrige ? 'action-principale' : 'ne-sait-pas'} disabled={bloque} onClick={corrige ? suite : () => void repondre(null)}>
          {corrige ? 'Continuer' : 'Je ne sais pas'}
        </button>
      </div>
      </>}
      {passerEcoute && !corrige && <PasDEcoute passer={() => { if (pret()) passerEcoute() }} />}
      {!saisie && <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : choisi === null ? 'À apprendre' : 'Faux'}</strong></span>}
      </p>}
      {corrige && !juste && saisie && <p data-role="raison">{choisi !== null && <>Ta réponse : <span lang="ja">{choisi}</span>{homographes?.has(choisi) && `, l’autre lecture, pour « ${homographes.get(choisi)} »`}. </>}Bonne lecture : <span lang="ja">{saisie.join('、')}</span></p>}
      {corrige && raison && <p data-role="raison"><Texte>{choisi!}</Texte> : <Texte>{raison}</Texte></p>}
      {retracer}
      {corrige && !juste && raisons && <div className="details-correction"><AutresChoix choix={choix.map((c) => c.cle)} raisons={raisons} choisi={choisi} /></div>}
      {corrige && (typeof correction === 'function' ? correction(choisi, rang) : correction)}
      {corrige && <Signaler cle={signale} choisi={choisi ?? ''} choix={saisie ?? choix.map((c) => c.cle)} />}
    </>
  )
}
