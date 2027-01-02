import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { commencer, corriger, ecouter, fichierOral, finie, repondre, type PartieOrale } from '../../logique/oral/moteur'
import n4 from '../../logique/oral/n4'
import n5 from '../../logique/oral/n5'
import type { EvaluationOrale as Evaluation } from '../../logique/oral/types'
import { Ecriture } from '../Ecriture'
import { useRetour } from '../navigation'
import { useDelai, useTouches } from '../reponse'
import { Japonais, Texte } from '../Texte'

const TOUTES = [...n5, ...n4]

interface Proprietes { id: string; retour: string; fermer: () => void; evaluations?: Evaluation[] }

/** Un autre dialogue sur le thème du chapitre, sans texte ni aide. Facultatif : rien n'est enregistré. */
export default function EvaluationOrale({ id, retour, fermer, evaluations = TOUTES }: Proprietes) {
  const evaluation = evaluations.find(e => e.id === id)
  useRetour(true, fermer)
  return <div className="lecon mj oral" data-lecon="en-cours">
    <nav aria-label="Test d’écoute"><button type="button" onClick={fermer}>‹ {retour}</button><span>Entraînement libre</span></nav>
    {/* Chaque lecture reste visible, et toucher un mot n'écrit rien dans le journal. */}
    <Ecriture mode="lu" appui={false}>
      {evaluation ? <Test evaluation={evaluation} retour={retour} fermer={fermer} />
        : <><h1>Tester mon écoute</h1><p role="status">Le test d’écoute de ce chapitre n’est pas encore disponible.</p></>}
    </Ecriture>
  </div>
}

/** Un nouvel écran se lit depuis le haut, au clavier et au lecteur d'écran aussi. */
function useDebut<T extends HTMLElement>() {
  const debut = useRef<T>(null)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    debut.current?.focus({ preventScroll: true })
  }, [])
  return debut
}

/** Reçoit le focus à l'ouverture et quand on refait le test. */
function Titre() {
  return <h1 ref={useDebut<HTMLHeadingElement>()} tabIndex={-1}>Tester mon écoute</h1>
}

function Test({ evaluation, retour, fermer }: { evaluation: Evaluation; retour: string; fermer: () => void }) {
  const [partie, changer] = useState(() => commencer(evaluation))
  const lecteur = useLecteur(fichierOral(evaluation.id), () => changer(ecouter))
  const fini = finie(partie), rang = partie.reponses.length
  const { arreter } = lecteur
  useEffect(() => { if (fini) arreter() }, [fini])
  const refaire = () => { arreter(); changer(commencer(evaluation)) }
  const son = <Lecteur {...lecteur} ecoute={partie.ecoute} />
  return fini
    ? <Correction partie={partie} son={son} refaire={refaire} retour={retour} fermer={fermer} />
    : <>
      <Titre />
      <p>Le texte et le corrigé apparaîtront après tes deux réponses.</p>
      {son}
      <p className="mj-note" role="status">{partie.ecoute ? 'Tu peux répondre. Réécoute autant de fois que tu veux.' : 'Écoute le dialogue jusqu’au bout pour pouvoir répondre.'}</p>
      <Question key={rang} partie={partie} repondre={choisi => changer(p => repondre(p, rang, choisi))} />
    </>
}

type EtatSon = 'charge' | 'pret' | 'joue' | 'pause' | 'fini' | 'erreur'

/** Le fichier est lu en entier d'abord : il marche ainsi hors ligne, iPhone compris. */
function useLecteur(nom: string, auBout: () => void) {
  const [etat, setEtat] = useState<EtatSon>('charge')
  const [essai, reessayer] = useState(0)
  const son = useRef<HTMLAudioElement | null>(null)
  const garde = useRef(auBout)
  garde.current = auBout
  useEffect(() => {
    let url = '', actif = true
    setEtat('charge')
    fetch(import.meta.env.BASE_URL + 'contenu/audio/' + nom + '.mp3')
      .then(r => { if (!r.ok) throw Error(String(r.status)); return r.blob() })
      .then(b => {
        if (!actif) return
        const a = new Audio(url = URL.createObjectURL(b))
        a.onplay = () => setEtat('joue')
        // Un appel ou un autre son peut aussi couper la lecture.
        a.onpause = () => { if (!a.ended) setEtat(a.currentTime > 0 ? 'pause' : 'pret') }
        a.onended = () => { setEtat('fini'); garde.current() }
        a.onerror = () => setEtat('erreur')
        son.current = a
        setEtat('pret')
      })
      .catch(() => { if (actif) setEtat('erreur') })
    return () => {
      actif = false
      const a = son.current
      if (a) { a.onplay = a.onpause = a.onended = a.onerror = null; a.pause() }
      son.current = null
      if (url) URL.revokeObjectURL(url)
    }
  }, [nom, essai])
  return {
    etat,
    jouer: (duDebut = false) => {
      const a = son.current
      if (!a) return
      if (duDebut || a.ended) a.currentTime = 0
      a.play().catch(e => { if (e.name !== 'AbortError' && son.current === a) setEtat('erreur') })
    },
    pause: () => son.current?.pause(),
    arreter: () => {
      const a = son.current
      if (!a) return
      a.pause()
      a.currentTime = 0
      setEtat(e => e === 'erreur' ? e : 'pret')
    },
    reessayer: () => reessayer(n => n + 1),
  }
}

/** Exporté pour les tests. */
export function Lecteur({ etat, jouer, pause, reessayer, ecoute }: Omit<ReturnType<typeof useLecteur>, 'arreter'> & { ecoute: boolean }) {
  return <div className="oral-lecteur">
    {etat === 'erreur'
      ? <p role="alert">Le dialogue ne se lance pas. <button type="button" className="mj-lien" onClick={reessayer}>Réessayer</button></p>
      : <button type="button" className="oral-ecouter" disabled={etat === 'charge'} onClick={() => etat === 'joue' ? pause() : jouer()}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d={etat === 'joue' ? 'M5 3h3.5v14H5zM11.5 3H15v14h-3.5z' : 'M5 3l12 7-12 7z'} /></svg>
        {etat === 'charge' ? 'Chargement…' : etat === 'joue' ? 'Mettre en pause' : etat === 'pause' ? 'Reprendre l’écoute' : ecoute ? 'Réécouter le dialogue' : 'Écouter le dialogue'}
      </button>}
    {etat === 'pause' && <button type="button" className="mj-encore" onClick={() => jouer(true)}>Reprendre au début</button>}
    <div className="mj-credit mj-centre">Voix du dialogue · VOICEVOX Nemo</div>
  </div>
}

/** Une question, sans aucun signe de ce qui est juste. Exportée pour les tests. */
export function Question({ partie, repondre: donner }: { partie: PartieOrale; repondre: (choisi: number | null) => void }) {
  const rang = partie.reponses.length, total = partie.evaluation.questions.length
  const question = partie.evaluation.questions[rang], ordre = partie.ordres[rang]
  const [choisi, choisir] = useState<number>()
  const pret = useDelai(rang)
  const titre = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    // La première question attend l'écoute : le focus reste alors en haut, sur le titre.
    if (!rang) return
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [rang])
  const bloque = !partie.ecoute
  const valider = () => { if (!bloque && choisi !== undefined && pret()) donner(choisi) }
  const passer = () => { if (!bloque && pret()) donner(null) }
  useTouches(bloque ? {} : { repondre: i => { if (ordre[i] !== undefined) choisir(ordre[i]) }, passer, continuer: choisi === undefined ? undefined : valider })
  return <section className="oral-question" aria-labelledby="oral-demande">
    <p className="oral-rang">Question {rang + 1} sur {total}</p>
    <h2 id="oral-demande" ref={titre} tabIndex={-1}><Texte>{question.demande}</Texte></h2>
    <div role="group" aria-labelledby="oral-demande">
      {ordre.map((i, place) => <button key={i} type="button" className="mj-reponse" disabled={bloque} aria-pressed={choisi === i} onClick={() => choisir(i)}>
        <span aria-hidden="true">{place + 1}</span><span><Texte>{question.choix[i]}</Texte></span>
      </button>)}
    </div>
    <button type="button" className="mj-aller" disabled={bloque || choisi === undefined} onClick={valider}>Valider</button>
    <button type="button" className="mj-passer" disabled={bloque} onClick={passer}>Je ne sais pas</button>
  </section>
}

const VOIX = { F: 'Femme', M: 'Homme' }
const enumerer = (rangs: number[]) => new Intl.ListFormat('fr').format(rangs.map(i => String(i + 1)))

/** Exportée pour les tests. */
export function Correction({ partie, son, refaire, retour, fermer }: {
  partie: PartieOrale; son: ReactNode; refaire: () => void; retour: string; fermer: () => void
}) {
  const titre = useDebut<HTMLHeadingElement>()
  const pret = useDelai('correction')
  const bilan = corriger(partie)
  if (!bilan) return null
  return <>
    <h1 ref={titre} tabIndex={-1}>{bilan.justes} sur {bilan.lignes.length}</h1>
    <p className="mj-note">Ce résultat ne change ni ta leçon ni tes révisions.</p>
    {son}
    {bilan.lignes.map(({ question: q, choisi, juste }, i) => <section key={i} className="oral-corrige">
      <h2><span className="oral-rang">Question {i + 1} · <b data-juste={juste}>{juste ? 'Juste' : choisi === null ? 'Sans réponse' : 'Faux'}</b></span><Texte>{q.demande}</Texte></h2>
      <dl>
        <div><dt>Ta réponse</dt><dd><Texte>{choisi === null ? 'Je ne sais pas' : q.choix[choisi]}</Texte></dd></div>
        {!juste && <div><dt>Bonne réponse</dt><dd><Texte>{q.choix[q.juste]}</Texte></dd></div>}
      </dl>
      <p><Texte>{q.explication}</Texte></p>
      {q.preuves.length > 0 && <p className="mj-note">À entendre dans {q.preuves.length > 1 ? 'les répliques' : 'la réplique'} {enumerer(q.preuves)}.</p>}
    </section>)}
    <h2>Le dialogue</h2>
    {bilan.repliques.map(({ replique, questions }, i) => <article key={i} className="oral-replique" data-preuve={questions.length > 0 || undefined}>
      <p className="oral-rang"><b>Réplique {i + 1} · {VOIX[replique.qui]}</b>{questions.length > 0 && <span>Réponse {questions.length > 1 ? 'aux questions' : 'à la question'} {enumerer(questions)}</span>}</p>
      <p lang="ja" className="oral-jp"><Japonais>{replique.jp}</Japonais></p>
      <p><Texte>{replique.fr}</Texte></p>
    </article>)}
    <button type="button" className="mj-aller" onClick={() => { if (pret()) fermer() }}>{retour}</button>
    <button type="button" className="mj-encore" onClick={() => { if (pret()) refaire() }}>Refaire le test</button>
  </>
}
