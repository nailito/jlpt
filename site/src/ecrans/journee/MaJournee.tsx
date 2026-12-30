import { useLayoutEffect, useRef, useState } from 'react'
import { cleGrammaire } from '../../logique/cartes'
import { apresLecon } from '../../logique/guide'
import { estJuste, exemples, fileJournee, reprendre, resultats, series, titres, type Reponses, type SessionJournee } from '../../logique/journee'
import { prochaineGrammaire } from '../../logique/lecon-ratee'
import { cleLecon, etatsLecons } from '../../logique/lecons'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { useAcquis, useApplication, useProgression } from '../contexte'
import { Avancement } from '../Etapes'
import { Guide, GuideBravo } from '../Guide'
import { Remplace, sortirVers, Sortie, useRetour, useTitre } from '../navigation'
import { TouteLaRegle } from '../Regle'
import { Texte } from '../Texte'
import { ADRESSES, ecrirePlace, lireToutesPlaces } from '../useLecons'
import { Conversation, Ecoute, Phrase } from './Ecoute'
import { Exemples } from './Exemples'
import { Pratique } from './Pratique'
import './journee.css'

const adresse = '#/lecon/g5-1'
const liste = ADRESSES.grammaire
const parcours = 3
const libres: Record<string, [number, number, string]> = {
  regles: [2, 13, 'Grammaire'],
  dialogue: [14, 14, 'Dialogue'],
  comprehension: [15, 15, 'Compréhension'],
  exercices: [16, 16, 'Exercices'],
}

function Accueil({ page, ancienne }: { page?: number; ancienne: boolean }) {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal } = useProgression()
  const etat = etatsLecons(journal).get('g5-1')
  const [erreur, echec] = useState(false)
  const reactiver = async () => {
    try {
      await progression.ajouter({ bloc: crypto.randomUUID(), typeBloc: 'grammaire', element: cleLecon('g5-1'), resultat: 'a_apprendre', duree: 0 })
      echec(false)
      void synchroniserMaintenant()
    } catch { echec(true) }
  }
  return <div className="lecon mj mj-accueil">
    <Sortie direct className="retour" vers={liste}>Toutes les leçons</Sortie>
    <p className="compteur">Grammaire N5 · Page 1 / 17{etat && (etat === 'faite' ? ' · Leçon faite' : ' · Déjà su')}</p>
    <h1>Ma journée</h1>
    <p>Une collègue te demande de raconter ta matinée. Apprends à lui répondre en japonais.</p>
    <blockquote>« Je me lève à sept heures. Je bois un café. Je vais au bureau à vélo. »</blockquote>
    <ol>{Object.values(libres).map(([, , nom], i) => <li key={nom}>{nom}{i === 0 && <span lang="ja">を　に　で</span>}</li>)}<li>Bilan</li></ol>
    {ancienne && <p className="compteur">Le parcours a changé. Tu reprendras aux premières explications. Tes anciens résultats sont conservés.</p>}
    <a data-role="action-principale" data-guide-cible="commencer" href={adresse + '/suivre/debut'}>
      {page ? 'Reprendre · Page ' + page : etat ? 'Refaire la leçon' : 'Commencer la leçon'}
    </a>
    {page && <p className="compteur"><Texte>{titres[page]}</Texte></p>}
    <details>
      <summary>Autres options</summary>
      {page && <a className="lien" href={adresse + '/suivre/debut'} onClick={() => ecrirePlace('g5-1', null)}>Recommencer au début</a>}
      {!etat && <><a className="lien" href={adresse + '/test'}>Passer le test</a><p>Une faute permise pour valider la leçon comme « Déjà su ».</p></>}
      <h2>S’entraîner sans enregistrement</h2>
      <div className="commandes">{Object.entries(libres).map(([cle, [, , nom]]) =>
        <a key={cle} className="secondaire" href={adresse + '/' + cle}>{nom}</a>)}</div>
      <h2>Consulter les règles</h2>
      {['o', 'ni', 'de'].map((id, i) => <div key={id} className="mj-ligne"><strong lang="ja">{'をにで'[i]}</strong><TouteLaRegle id={id} /></div>)}
      {etat === 'sue' && <button className="lien" onClick={reactiver}>Réactiver la leçon</button>}
      {erreur && <p role="alert">Le changement n’a pas été enregistré. Réessaie.</p>}
    </details>
    <Guide lieu="lecon" />
  </div>
}

interface Props { lecon: LeconGrammaire; lecons: LeconGrammaire[] }
export default function MaJournee({ action, debut, ...props }: Props & { action: string; debut?: string }) {
  const { reglages } = useProgression()
  useTitre(props.lecon.titre)
  const [place] = useState(() => lireToutesPlaces(reglages.repartirDe)[props.lecon.id])
  const ancienne = !!place && place.parcours !== parcours
  const libre = Object.hasOwn(libres, action) ? libres[action] : undefined
  const session = reprendre(place?.detail)
  if (!libre && (action !== 'suivre' || (!debut && (!place || ancienne)))) {
    return <Accueil page={place && !ancienne ? session.page : undefined} ancienne={ancienne} />
  }
  return <Parcours key={action} {...props} libre={libre} initial={session} blocInitial={ancienne ? undefined : place?.bloc} />
}

const suitePage: Record<number, string> = {
  3: 'Passer au mini-test', 4: 'Découvrir に', 9: 'Passer au mini-test', 10: 'Découvrir で',
  12: 'Passer au mini-test', 13: 'Écouter le dialogue', 14: 'Passer aux questions', 15: 'Exercices finaux', 16: 'Voir le bilan',
}

function Resultats({ lignes }: { lignes: ReturnType<typeof resultats> }) {
  return <ul className="mj-resultats">{lignes.map(x => <li key={x.id}>
    <span>{x.nom}</span><b data-acquis={x.acquis}>{x.juste ? 'Du premier coup' : x.acquis ? 'Après reprise' : 'À retravailler'}</b>
  </li>)}</ul>
}

function Bilan({ reponses, reprendreErreur }: { reponses: Reponses; reprendreErreur: (id: string) => void }) {
  const lignes = resultats(reponses).filter(x => reponses[x.id])
  const manques = lignes.filter(x => !x.acquis)
  return <>
    <p data-guide-cible="bravo" className="mj-score"><strong>{lignes.filter(x => x.juste).length} / {lignes.length}</strong> du premier coup</p>
    <p>Réussites après reprise · {lignes.filter(x => x.acquis && !x.juste).length}</p>
    {manques.length > 0 && <section><h2>À retravailler</h2>
      {manques.map(x => <button key={x.id} className="mj-erreur" onClick={() => reprendreErreur(x.id)}>{x.nom} · p. {x.page}<span>Réessayer ›</span></button>)}
    </section>}
    <section><h2>Détail par étape</h2>
      {Array.from(new Set(lignes.map(x => x.page))).map(p => {
        const groupe = lignes.filter(x => x.page === p)
        return <details key={p}><summary><Texte>{titres[p]}</Texte> · {groupe.filter(x => x.acquis).length} / {groupe.length}</summary><Resultats lignes={groupe} /></details>
      })}
    </section>
    {reponses['16.5'] && <section><h2>Ta matinée en japonais</h2>
      {series[16].slice(-3).map(({ question }) => <div className="mj-modele" key={question.phrase}>
        <Phrase jp={question.phrase} /><p>{question.demande}</p>
      </div>)}
    </section>}
  </>
}

interface Depart extends Props { initial: SessionJournee; blocInitial?: string; libre?: [number, number, string] }

function Parcours({ lecon, lecons, initial, libre, blocInitial }: Depart) {
  const { progression, synchroniserMaintenant, guide } = useApplication()
  const { journal } = useProgression()
  const acquis = useAcquis()
  const [bloc] = useState(() => blocInitial ?? crypto.randomUUID())
  const [etat, modifier] = useState<SessionJournee>(() => libre ? { page: libre[0], rang: 0, reponses: {} } : initial)
  // Un nouveau tour est libre. Les réponses et la position du parcours restent intactes.
  const [repetition, rejouer] = useState<SessionJournee>()
  const { page, rang, reponses } = repetition ?? etat
  const [bravo, feliciter] = useState(false)
  const [erreur, echec] = useState(false)
  const [fin, terminer] = useState(false)
  const [revision, revoir] = useState('')
  const [essai, reessayer] = useState<string[]>()
  const [relecture, relire] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)
  const verrou = useRef(false)
  const fini = page === 17
  const tous = resultats(reponses)
  const cible = tous.find(x => x.id === revision)
  const numero = relecture ? 14 : cible?.page ?? page
  const file = fileJournee(numero, reponses)
  const actuel = cible ? { ...cible, question: cible.reprise ?? cible.question } : file[rang]
  const rep = cible ? essai : actuel && reponses[actuel.id]
  const question = actuel?.question
  const preuve = rep && question?.type === 'choix' ? question.preuve : undefined
  const etape = numero <= 4 ? 'を · 1 / 3' : numero <= 10 ? 'に · 2 / 3' : numero <= 13 ? 'で · 3 / 3'
    : ['Dialogue', 'Compréhension', 'Exercices', 'Bilan'][numero - 14]
  const derniere = numero === (libre?.[1] ?? 16)
  const serie = tous.filter(x => x.page === numero)
  const miniTest = [4, 10, 13, 15, 16].includes(numero)
  const prochain = libre && derniere ? 'Terminer' : suitePage[numero] ?? 'Continuer'
  useRetour(fini, () => {
    if (revision) revoir('')
    else if (relecture) relire(false)
    else sortirVers(libre ? adresse : liste)
  })

  useLayoutEffect(() => {
    if (libre || fini || repetition) return
    ecrirePlace(lecon.id, { bloc, date: new Date().toISOString(), etape: page - 1, parcours, detail: etat })
  }, [etat, bloc, libre, fini, lecon.id, page, repetition])
  useLayoutEffect(() => {
    titre.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [numero, rang, revision])

  function aller(p: number, r = 0) {
    if (repetition) {
      rejouer(p === page ? { ...repetition, rang: r } : undefined)
      return
    }
    modifier({ page: p, rang: r, reponses })
  }
  async function suivant() {
    if (relecture) return relire(false)
    if (repetition) return rejouer(undefined)
    if (!derniere) return aller(page + 1)
    if (verrou.current) return
    verrou.current = true
    terminer(true)
    try {
      if (!libre) {
        await progression.ajouter({ bloc, typeBloc: 'grammaire', element: cleLecon(lecon.id), resultat: 'termine', duree: 0 })
        ecrirePlace(lecon.id, null)
        if (apresLecon(guide.phase) !== guide.phase) {
          guide.changer(apresLecon(guide.phase))
          feliciter(true)
        }
        void synchroniserMaintenant()
      }
      echec(false)
      aller(17)
    } catch { echec(true); verrou.current = false; terminer(false) }
  }
  async function valider(saisie: string[], duree: number) {
    if (cible) {
      reessayer(saisie)
      modifier({ ...etat, reponses: { ...reponses, [revision + 'r']: saisie } })
      return
    }
    if (rep) return
    if (repetition) {
      rejouer({ ...repetition, reponses: { ...reponses, [actuel.id]: saisie } })
      return
    }
    if (!libre && actuel.regle && !actuel.id.endsWith('r')) {
      await progression.ajouter({ bloc, typeBloc: 'grammaire', element: cleGrammaire(actuel.regle),
        resultat: estJuste(question, saisie) ? 'su' : 'rate', duree: Math.min(60_000, duree) })
    }
    modifier({ ...etat, reponses: { ...reponses, [actuel.id]: saisie } })
  }
  const prochaine = fini && !libre && prochaineGrammaire(lecons, journal, acquis)
  const finSerie = rang + 1 === file.length
  const bouton = <button data-role="action-principale" disabled={fin && !relecture} onClick={() => void suivant()}>
    {relecture ? 'Retour au bilan' : repetition ? 'Retour aux résultats' : erreur ? 'Réessayer' : prochain}
  </button>
  return <div className="lecon mj" data-lecon="en-cours" data-journee={numero}>
    <header className="entete-lecon">
      {repetition ? <button onClick={() => rejouer(undefined)}>‹ Résultats</button>
        : fini || numero === libre?.[0] || numero === 2
        ? <Sortie direct vers={adresse}>Ma journée</Sortie>
        : <button onClick={() => aller(page - 1)}>‹ Précédent</button>}
      <span className="compteur">{libre ? 'Entraînement' : 'Page ' + numero + ' / 17'}</span>
      <Sortie direct vers={libre ? adresse : liste}>Quitter</Sortie>
    </header>
    <Avancement nom="Page" rang={numero - 1} total={17} fait={numero - 1} />
    <p className="compteur">{cible ? 'Reprise ciblée' : libre || repetition ? 'Sans enregistrement' : etape}</p>
    <h1 ref={titre} tabIndex={-1}><Texte>{titres[numero]}</Texte></h1>
    <Ecoute key={numero === 15 ? 'ecoute' : numero + '-' + rang}>
      {numero === 17 ? <>
        {libre && !Object.keys(reponses).length ? <p>Dialogue terminé.</p>
          : <Bilan reponses={reponses} reprendreErreur={id => { reessayer(undefined); revoir(id) }} />}
        <button className="secondaire" onClick={() => relire(true)}>Réécouter le dialogue</button>
        <div className="commandes">
          {prochaine && <Remplace className="secondaire" vers={'#/lecon/' + prochaine.id + '/suivre'}>Leçon suivante</Remplace>}
          <Sortie direct data-role="action-principale" vers={libre ? adresse : liste}>{libre ? 'Retour à la leçon' : 'Toutes les leçons'}</Sortie>
        </div>
        {bravo && <GuideBravo />}
      </> : <>
        {!cible && exemples[numero] && <Exemples page={numero} />}
        {(numero === 14 || (numero === 15 && actuel)) && <Conversation lecon={lecon} questions={numero === 15} preuve={preuve} />}
        {actuel ? <>
          {!cible && <p className="compteur">{actuel.id.endsWith('r') ? 'Nouvel exemple' : 'À toi'}{file.length > 1 && ' · ' + (rang + 1) + ' / ' + file.length}</p>}
          <Pratique key={actuel.id} id={cible?.reprise ? cible.id + 'r' : actuel.id} question={question} reponse={rep} valider={valider}
            corriger={cible || actuel.reprise ? undefined : saisie => modifier({ ...etat, reponses: { ...reponses, [actuel.id + 'r']: saisie } })}
            suivant={cible ? 'Retour au bilan' : !finSerie ? 'Question suivante' : miniTest ? 'Voir les résultats' : prochain}
            suite={() => cible ? revoir('') : !finSerie || miniTest ? aller(page, rang + 1) : void suivant()} />
        </> : <>
          {miniTest && <>
            <h2>{serie.filter(x => x.juste).length} sur {serie.length} du premier coup</h2>
            <Resultats lignes={serie} />
          </>}
          {bouton}
          {miniTest && !repetition && <button onClick={() => rejouer({ page, rang: 0, reponses: {} })}>Refaire cette étape sans enregistrement</button>}
        </>}
        {erreur && <p role="alert">La fin de la leçon n’a pas été enregistrée. Réessaie.</p>}
      </>}
    </Ecoute>
  </div>
}
