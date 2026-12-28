import { Fragment, type ReactNode } from 'react'
import { autresChoix, kanjiExpliques, lireExplication, morceauxEnOrdre } from '../logique/explication'
import type { Question } from '../logique/types'
import { useApplication } from './contexte'
import { RegleSimple } from './Regle'
import { Japonais, Texte } from './Texte'
import { useFichesKanji } from './useLecons'
import './explication.css'

/** Le sens du mot ou la phrase entière, puis la traduction. */
export function Explication({ question }: { question: Question }) {
  const { lignes, traduction } = lireExplication(question)
  return (
    <div data-role="explication">
      {lignes.map((l) => <p key={l}><Texte>{l}</Texte></p>)}
      {traduction && <p><span className="etiquette">Traduction :</span> <Texte>{traduction}</Texte></p>}
    </div>
  )
}

interface Proprietes {
  question: Question
  choisi: string | null
  /** Après une bonne réponse, le détail reste fermé. */
  replie?: boolean
  /** Quand chaque choix est déjà expliqué ailleurs. */
  sansAutres?: boolean
  /** Hors d'un exercice en cours : la règle mène à sa leçon. */
  versLecon?: boolean
}

/** Pourquoi c'est la bonne réponse, et pourquoi les autres sont fausses. */
export function Details({ question: q, choisi, replie, sansAutres, versLecon }: Proprietes) {
  const { grammaireParId, motsParId, kanji: fiches } = useApplication()
  const { contenu: lecons } = useFichesKanji()
  const kanji = kanjiExpliques(q, lecons ?? [], motsParId, fiches)
  const mot = q.lien?.startsWith('mot:') ? motsParId.get(q.lien.slice(4)) : undefined
  const point = q.lien?.startsWith('gram:') ? grammaireParId.get(q.lien.slice(5)) : undefined
  // Une phrase à remettre en ordre est montrée en entier.
  const autres = !sansAutres && q.type !== 'ordre' && autresChoix(q, choisi).length > 0
  if (!kanji.length && !mot?.pourquoi && !point && !autres) return null
  const contenu = (
    <div className="details-correction">
      {kanji.length > 0 && (
        <section>
          <h2>{kanji.length > 1 ? 'Les kanji' : 'Le kanji'}</h2>
          <ul>
            {kanji.map(({ fiche: f, autre, ici }) => (
              <li key={f.kanji} className="kanji-explique">
                <span lang="ja" className="signe">{f.kanji}</span>
                <div>
                  <p>{f.sens}</p>
                  {ici && <p>Ici, se lit <strong lang="ja">{ici}</strong></p>}
                  <p>{ici ? 'Se lit aussi' : 'Se lit'} <span lang="ja">{[...f.kun, ...f.on].join('、')}</span></p>
                  {autre && <p>Aussi dans <span lang="ja"><Japonais>{`｛${autre.ecriture}|${autre.lecture}｝`}</Japonais></span> : {autre.sens[0]}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {mot?.pourquoi && (
        <section>
          <h2>Pourquoi ces kanji ?</h2>
          <p><span lang="ja"><Japonais>{`｛${mot.ecriture}|${mot.lecture}｝`}</Japonais></span> : <Texte>{mot.pourquoi}</Texte></p>
        </section>
      )}
      {point && (
        <section>
          <h2>La règle</h2>
          <p><span lang="ja"><Japonais>{point.titre}</Japonais></span> : {point.sens}</p>
          <RegleSimple point={point} lien={versLecon} />
        </section>
      )}
      {autres && <AutresChoix choix={q.choix} raisons={q.raisons} choisi={choisi} />}
    </div>
  )
  return replie ? <details><summary>Voir l’explication</summary>{contenu}</details> : contenu
}

/** Ce qui ne va pas dans les mauvais choix que l'élève n'a pas pris. */
export function AutresChoix({ choix, raisons, choisi }: Pick<Question, 'choix' | 'raisons'> & { choisi: string | null }) {
  const autres = autresChoix({ choix, raisons }, choisi)
  if (!autres.length) return null
  return (
    <section>
      <h2>{choisi && choisi !== choix[0] ? 'Les autres choix' : 'Pourquoi pas les autres'}</h2>
      <ul>
        {autres.map(({ choix: l, raison }) => (
          <li key={raison}>
            {l.map((c, i) => <Fragment key={c}>{i > 0 && ' ; '}<Texte>{c}</Texte></Fragment>)} : <Texte>{raison}</Texte>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Les morceaux d'une phrase remis dans l'ordre, avec la place de ★. */
export function MorceauxEnOrdre({ question }: { question: Question }) {
  return (
    <ol className="morceaux-en-ordre">
      {morceauxEnOrdre(question).map(({ morceau, etoile }) => (
        <li key={morceau} lang="ja" data-etoile={etoile || undefined}>{etoile && <span aria-hidden="true">★ </span>}<Japonais>{morceau}</Japonais></li>
      ))}
    </ol>
  )
}

/** Un choix et ce qu'on en montre. */
export interface Choix { cle: string; vue: ReactNode }

/** Chaque choix proposé, avec ce qu'il veut dire et pourquoi il va ou non. Après une bonne réponse, seulement le bon. */
export function PhrasesExpliquees({ choix, pourquoi, choisi }: { choix: Choix[]; pourquoi: string[]; choisi: string | null }) {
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
