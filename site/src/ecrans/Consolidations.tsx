import { useLayoutEffect, useRef, useState } from 'react'
import { avancer, bilan, commencer, completer, finie, phrasesJustes, repondre, repondue, TAILLE, tirerMelange, type Partie as TPartie } from '../logique/consolidations/moteur'
import n4 from '../logique/consolidations/n4'
import n5 from '../logique/consolidations/n5'
import type { CasConsolidation, OptionConsolidation, SerieConsolidation } from '../logique/consolidations/types'
import { pluriel } from './contexte'
import { Ecriture } from './Ecriture'
import { Avancement } from './Etapes'
import { useRetour } from './navigation'
import { Partie } from './PartiesCorrection'
import { useDelai, useTouches } from './reponse'
import { Japonais, Phrase, Texte } from './Texte'
import { Fleche } from './Transitions'
import './explication.css'
import './consolidations.css'

type Niveau = SerieConsolidation['niveau']
const TOUTES = [...n5, ...n4]

interface Proprietes { niveau: Niveau; fermer: (niveau: Niveau) => void; series?: SerieConsolidation[] }

/** Des situations à compléter, hors progression : tout reste en mémoire le temps de la série. */
export default function Consolidations({ niveau: initial, fermer, series = TOUTES }: Proprietes) {
  const [niveau, setNiveau] = useState(initial)
  const [cours, setCours] = useState<{ titre: string; cas: CasConsolidation[]; essai: number } | null>(null)
  useRetour(true, () => { if (cours) setCours(null); else fermer(niveau) })
  const ouvrir = (titre: string, cas: CasConsolidation[]) => setCours({ titre, cas, essai: 0 })
  return (
    // Chaque lecture reste visible, et toucher un mot n'écrit rien dans le journal.
    <Ecriture mode="lu" appui={false}>
      {cours
        ? <Serie key={cours.essai} titre={cours.titre} cas={cours.cas} quitter={() => setCours(null)} recommencer={() => setCours({ ...cours, essai: cours.essai + 1 })} />
        : <Choisir series={series.filter((s) => s.niveau === niveau)} niveau={niveau} changer={setNiveau} ouvrir={ouvrir} fermer={() => fermer(niveau)} />}
    </Ecriture>
  )
}

/** Un nouvel écran se lit depuis le haut, au clavier et au lecteur d'écran aussi. */
function useDebut<T extends HTMLElement>(vue: number | string) {
  const debut = useRef<T>(null)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    debut.current?.focus({ preventScroll: true })
  }, [vue])
  return debut
}

interface ProprietesChoisir { series: SerieConsolidation[]; niveau: Niveau; changer: (n: Niveau) => void; ouvrir: (titre: string, cas: CasConsolidation[]) => void; fermer: () => void }

function Choisir({ series, niveau, changer, ouvrir, fermer }: ProprietesChoisir) {
  const titre = useDebut<HTMLHeadingElement>('liste')
  const nombre = series.reduce((n, s) => n + s.questions.length, 0)
  return (
    <div className="consolidation">
      <button type="button" className="retour" onClick={fermer}>Retour aux leçons</button>
      <h1 ref={titre} tabIndex={-1}>En situation</h1>
      <p className="consigne">Lis une situation et complète la phrase japonaise. Cet entraînement libre ne change ni tes leçons ni tes révisions.</p>
      <div className="niveaux-situations" role="group" aria-label="Niveau">
        {([5, 4] as const).map((n) => <button key={n} type="button" aria-pressed={n === niveau} onClick={() => changer(n)}>N{n}</button>)}
      </div>
      {nombre === 0 && <p role="status">Aucune situation pour ce niveau.</p>}
      <ul className="series-situations">
        {nombre >= TAILLE && (
          <li><button type="button" onClick={() => ouvrir('Situations mélangées', tirerMelange(series))}>
            <span><strong>Situations mélangées</strong><span>{TAILLE} questions tirées au hasard</span></span><Fleche />
          </button></li>
        )}
        {series.filter((s) => s.questions.length).map((s) => (
          <li key={s.id}><button type="button" onClick={() => ouvrir(s.titre, s.questions)}>
            <span><strong><Texte>{s.titre}</Texte></strong><span>{pluriel(s.questions.length, 'question', 'questions')}</span></span><Fleche />
          </button></li>
        ))}
      </ul>
    </div>
  )
}

interface ProprietesSerie { titre: string; cas: CasConsolidation[]; quitter: () => void; recommencer: () => void }

function Serie({ titre, cas, quitter, recommencer }: ProprietesSerie) {
  const [partie, setPartie] = useState(() => commencer(cas))
  if (finie(partie)) return <Fin titre={titre} partie={partie} quitter={quitter} recommencer={recommencer} />
  return <Question titre={titre} partie={partie} quitter={quitter}
    repondre={(c) => setPartie((p) => repondre(p, c))} continuer={() => setPartie(avancer)} />
}

interface ProprietesQuestion { titre: string; partie: TPartie; quitter: () => void; repondre: (choisi: OptionConsolidation | null) => void; continuer: () => void }

/** Une question, puis son corrigé au même endroit. Exporté pour les tests. */
export function Question({ titre, partie, quitter, repondre: donner, continuer }: ProprietesQuestion) {
  const posee = partie.file[partie.rang], { cas, choix, reprise } = posee
  const corrige = repondue(partie)
  const choisi = corrige ? partie.reponses[partie.rang] : null
  const juste = !!choisi?.juste
  const pret = useDelai(`${partie.rang} ${corrige}`)
  const situation = useDebut<HTMLParagraphElement>(partie.rang)
  const suivant = useRef<HTMLButtonElement>(null)
  // Les choix deviennent inactifs : la suite reçoit le focus sans déplacer la page.
  useLayoutEffect(() => { if (corrige) suivant.current?.focus({ preventScroll: true }) }, [corrige])
  const repondre = (c: OptionConsolidation | null) => { if (!corrige && pret()) donner(c) }
  const suite = () => { if (corrige && pret()) continuer() }
  useTouches(corrige ? { continuer: suite } : { repondre: (i) => { if (choix[i]) repondre(choix[i]) }, passer: () => repondre(null) })

  const premieres = partie.file.filter((q) => !q.reprise).length
  const rang = reprise ? partie.rang - premieres : partie.rang
  const total = reprise ? partie.file.length - premieres : premieres
  const nom = reprise ? 'Reprise' : 'Question'
  const justes = corrige ? phrasesJustes(posee, choisi) : []
  return (
    <div className="consolidation" data-lecon="en-cours">
      <div className="haut-situation">
        <button type="button" className="retour" onClick={quitter}>Quitter</button>
        <span className="compteur">{nom} {rang + 1} sur {total}</span>
      </div>
      <Avancement rang={rang} total={total} nom={nom} />
      <h1 className="titre-situation"><Texte>{titre}</Texte></h1>
      <p ref={situation} tabIndex={-1} className="texte-situation"><Texte>{cas.situation}</Texte></p>
      <div data-role="question" data-question="situation"><Phrase>{cas.phrase}</Phrase></div>
      <p className="consigne">Choisis une réponse. S’il y a plusieurs possibilités, une seule suffit.</p>
      <fieldset data-role="choix" disabled={corrige}>
        <legend className="masque">Réponses</legend>
        {choix.map((c, i) => {
          const etat = !corrige ? undefined : c.juste ? 'juste' : c === choisi ? 'faux' : 'autre'
          return (
            <button key={c.texte} type="button" onClick={() => repondre(c)} data-choisi={(corrige && c === choisi) || undefined} data-etat={etat}>
              <span data-role="numero">{i + 1}</span><span lang="ja"><Japonais>{c.texte}</Japonais></span>
              {corrige && (c.juste || c === choisi) && <small>{c === choisi ? 'Ta réponse' : juste ? 'Juste aussi' : 'Bonne réponse'}</small>}
            </button>
          )
        })}
      </fieldset>
      <div data-role="reponses">
        {corrige
          ? <button key="suite" ref={suivant} type="button" data-role="action-principale" onClick={suite}>Continuer</button>
          : <button key="passer" type="button" data-role="ne-sait-pas" onClick={() => repondre(null)}>Je ne sais pas</button>}
        <span role="status" data-verdict={corrige ? (juste ? 'juste' : 'faux') : undefined}>{corrige && (juste ? 'Juste' : choisi ? 'Faux' : 'Sans réponse')}</span>
      </div>
      {corrige && (
        <section data-role="correction" data-resultat={juste ? 'juste' : 'faux'} aria-label="Correction">
          <div className="details-correction correction-en-parties">
            {choisi && !juste && (
              <Partie titre="Ta réponse">
                <p lang="ja" className="phrase-expliquee"><Japonais>{completer(cas.phrase, choisi.texte)}</Japonais></p>
                <p><Texte>{choisi.retour}</Texte></p>
              </Partie>
            )}
            <Partie titre={justes.length > 1 ? 'Les phrases justes' : 'La phrase juste'}>
              {justes.map((jp) => <p key={jp} lang="ja" className="phrase-expliquee"><Japonais>{jp}</Japonais></p>)}
              <p className="traduction"><Texte>{cas.traduction}</Texte></p>
              {choisi?.juste && <p><Texte>{choisi.retour}</Texte></p>}
            </Partie>
            <Partie titre="Pourquoi"><p><Texte>{cas.explication}</Texte></p></Partie>
          </div>
        </section>
      )}
    </div>
  )
}

/** Exporté pour les tests. */
export function Fin({ titre, partie, quitter, recommencer }: { titre: string; partie: TPartie; quitter: () => void; recommencer: () => void }) {
  const debut = useDebut<HTMLHeadingElement>('fin')
  const { premier, reprise } = bilan(partie)
  return (
    <div className="consolidation" data-lecon="en-cours">
      <p className="consigne"><Texte>{titre}</Texte></p>
      <h1 ref={debut} tabIndex={-1}>{premier.justes} sur {premier.total} du premier coup</h1>
      <p>{reprise.total === 0 ? 'Aucune question à reprendre.' : `À la reprise : ${pluriel(reprise.justes, 'bonne réponse', 'bonnes réponses')} sur ${reprise.total}.`}</p>
      <div className="commandes">
        <button type="button" className="secondaire" onClick={recommencer}>Recommencer</button>
        <button type="button" data-role="action-principale" onClick={quitter}>Choisir une autre série</button>
      </div>
    </div>
  )
}
