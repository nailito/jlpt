import { useLayoutEffect, useRef, useState } from 'react'
import { cleGrammaire } from '../../logique/cartes'
import { apresLecon } from '../../logique/guide'
import { estJuste, exemples, fileJournee, reprendre, resultats, series, titreNu, titres, type Reponses, type SessionJournee } from '../../logique/journee'
import { prochaineGrammaire } from '../../logique/lecon-ratee'
import { cleLecon, etatsLecons } from '../../logique/lecons'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { useAcquis, useApplication, useProgression } from '../contexte'
import { Guide, GuideBravo } from '../Guide'
import { Remplace, sortirVers, Sortie, useRetour, useTitre } from '../navigation'
import { TouteLaRegle } from '../Regle'
import { Texte } from '../Texte'
import { ADRESSES, ecrirePlace, lireToutesPlaces } from '../useLecons'
import { Conversation, Ecoute, Phrase, Riche } from './Ecoute'
import { Exemples, Pourquoi } from './Exemples'
import { Pratique } from './Pratique'
import './journee.css'

const adresse = '#/lecon/g5-1'
const liste = ADRESSES.grammaire
const parcours = 3
const libres: Record<string, readonly [number, number, string, string]> = {
  regles: [2, 13, 'Grammaire', 'Apprends à utiliser に, を et で en contexte.'],
  dialogue: [14, 14, 'Dialogue', 'Écoute la conversation entre deux collègues.'],
  comprehension: [15, 15, 'Compréhension', 'Repère l’heure du réveil et le lieu du déjeuner.'],
  exercices: [16, 16, 'Exercices', 'Construis tes propres phrases sur ta journée.'],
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
  const actuelle = page ? Object.values(libres).findIndex(([, fin]) => page <= fin) : 0
  return <div className="lecon mj mj-accueil">
    <div className="mj-haut">
      <Sortie direct vers={liste}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M7 2l-6 6 6 6M1 8h14" /></svg>Toutes les leçons</Sortie>
      <span>{etat ? (etat === 'faite' ? 'Leçon faite' : 'Déjà su') + ' · N5' : 'Grammaire · N5'}</span>
    </div>
    <h1>Ma journée</h1>
    <p>Une collègue te demande de raconter ta matinée. Apprends à lui répondre en japonais.</p>
    <blockquote><Texte>« Je me lève à sept heures. Je bois un café. Je vais au bureau à vélo. »</Texte></blockquote>
    <h2>Les 5 étapes</h2>
    <ol>{[...Object.values(libres), [0, 0, 'Bilan', 'Vois ce que tu sais et ce qu’il reste à travailler.'] as const].map(([, , nom, but], i) =>
      <li key={nom} aria-current={i === actuelle ? 'step' : undefined}><i>{i + 1}</i><div><b>{nom}</b><small><Texte>{but}</Texte></small></div></li>)}</ol>
    {ancienne && <p className="mj-note">Le parcours a changé. Tu reprendras aux premières explications. Tes anciens résultats sont conservés.</p>}
    <a className="mj-aller" data-guide-cible="commencer" href={adresse + '/suivre/debut'}>
      {page ? 'Reprendre · Page ' + page : etat ? 'Refaire la leçon' : 'Commencer la leçon'}
    </a>
    <details>
      <summary>Autres options</summary>
      {page && <a href={adresse + '/suivre/debut'} onClick={() => ecrirePlace('g5-1', null)}><b>Recommencer au début</b>Ta place actuelle, page {page}, sera oubliée.</a>}
      {!etat && <a href={adresse + '/test'}><b>Passer le test</b>Une erreur maximum pour valider la leçon directement.</a>}
      <div><b>Travailler une seule étape</b>Sans modifier ta progression.
        <span className="mj-etapes">{Object.entries(libres).map(([cle, [, , nom]]) => <a key={cle} href={adresse + '/' + cle}>{nom}</a>)}</span></div>
      <div><b>Consulter les règles</b>Ouvrir les fiches des trois particules.
        {['o', 'ni', 'de'].map((id, i) => <div key={id} className="mj-regle"><strong lang="ja">{'をにで'[i]}</strong><TouteLaRegle id={id} /></div>)}</div>
      {etat === 'sue' && <button className="mj-lien" onClick={reactiver}>Réactiver la leçon</button>}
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
const exemplesEtapes: Record<number, string> = { 6: 'Et si tu quittais l’école ?', 8: 'Autre exemple avec un vélo', 11: 'Essayer à la gare' }

function Resultats({ lignes }: { lignes: ReturnType<typeof resultats> }) {
  return <>{lignes.map(x => <div className="mj-bilan" key={x.id}>
    <span><Texte>{x.nom}</Texte></span><b data-acquis={x.acquis}>{x.juste ? 'Du premier coup' : !x.acquis ? 'À retravailler' : x.page < 12 ? 'Au second essai' : 'Réussi après reprise'}</b>
  </div>)}</>
}

function Bilan({ reponses, reprendreErreur }: { reponses: Reponses; reprendreErreur: (id: string) => void }) {
  const toutes = resultats(reponses), lignes = toutes.filter(x => reponses[x.id])
  const manques = lignes.filter(x => !x.acquis)
  return <>
    <p data-guide-cible="bravo" className="mj-score"><strong>{lignes.filter(x => x.juste).length} / {lignes.length}</strong> du premier coup</p>
    <p className="mj-note">Questions traitées · {lignes.length} sur {toutes.length}<br />Réussites après reprise · {lignes.filter(x => x.acquis && !x.juste).length}</p>
    {manques.length > 0 && <h2>À retravailler</h2>}
    {manques.map(x => <button key={x.id} className="mj-bilan" onClick={() => reprendreErreur(x.id)}><span><Texte>{x.nom}</Texte></span><b>Réessayer ›</b></button>)}
    <div className="mj-detail">{Array.from(new Set(lignes.map(x => x.page))).map(p => {
      const groupe = lignes.filter(x => x.page === p)
      return <details key={p}><summary><Texte>{titreNu(p)}</Texte> · {groupe.filter(x => x.acquis).length} / {groupe.length}</summary><Resultats lignes={groupe} /></details>
    })}</div>
    {reponses['16.5'] && <>
      <h2>Ta matinée en japonais</h2>
      <p className="mj-note">Une formulation possible pour les trois phrases de départ.</p>
      {series[16].slice(-3).map(({ question }) => <Phrase key={question.phrase} jp={question.phrase} />)}
    </>}
    {manques[0] && <button className="mj-aller" onClick={() => reprendreErreur(manques[0].id)}>Reprendre les erreurs</button>}
  </>
}

interface Depart extends Props { initial: SessionJournee; blocInitial?: string; libre?: (typeof libres)[string] }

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
  const vu = useRef<HTMLHeadingElement>(null)
  const verrou = useRef(false)
  const fini = page === 17
  const tous = resultats(reponses)
  const cible = tous.find(x => x.id === revision)
  const numero = relecture ? 14 : cible?.page ?? page
  const file = fileJournee(numero, reponses)
  const actuel = cible ? { ...cible, question: cible.reprise ?? cible.question } : file[rang]
  const rep = cible ? essai : actuel && reponses[actuel.id]
  const question = actuel?.question
  const derniere = numero === (libre?.[1] ?? 16)
  const serie = tous.filter(x => x.page === numero)
  const bilanSerie = !actuel && serie.length > 0
  const reussis = serie.filter(x => x.juste).length
  const rate = !!actuel && actuel.id.endsWith('r')
  const [variante, varier] = useState([0, 0])
  const indice = variante[0] === numero ? variante[1] : 0
  const [partie, choisirPartie] = useState(0)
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
    // Deuxième question sous la même règle : on reste devant l'exercice.
    if (exemples[numero] && rang && !revision && titre.current === vu.current) return
    vu.current = titre.current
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
  const finSerie = rang + 1 >= file.length

  // L'en-tête et ses segments : les trois règles, ou les questions de la série.
  const regle = numero <= 3 ? 0 : numero < 10 && numero !== 4 ? 1 : numero === 11 || numero === 12 ? 2 : -1
  const compte = regle >= 0 || numero === 14 ? 3 : serie.length
  const place = regle >= 0 ? regle : numero === 14 ? partie : cible ? serie.findIndex(x => x.id === cible.id) : rang
  // Dans une série, chaque trait garde le résultat du premier essai. Pour les règles, il dit seulement où on en est.
  const etatSegment = (i: number) => {
    const x = regle < 0 && numero !== 14 && !cible ? serie[i] : undefined
    return x && reponses[x.id] ? x.juste ? 'juste' : 'faux' : i === place ? 'ici' : i < place ? 'fait' : undefined
  }
  const reprises = file.length - serie.length
  const ou = cible ? 'Reprise ciblée' : regle >= 0 ? 'Règle ' + (regle + 1) + ' sur 3' : numero === 14 ? 'Dialogue' : fini ? 'Bilan'
    : bilanSerie ? numero <= 10 ? 'Bilan' : 'Résultats'
      : rate ? 'Nouvel essai ' + (rang - serie.length + 1) + ' sur ' + reprises : 'Question ' + (rang + 1) + ' sur ' + serie.length
  const nomTitre = bilanSerie && numero !== 4 ? reussis + ' sur ' + serie.length + ' du premier coup'
      : question?.titre ?? (numero === 15 && actuel ? actuel.nom : numero === 16 && question?.type === 'construire' ? rate ? 'Autre phrase' : 'À toi de raconter'
        : numero === 8 && indice ? 'Où est le sac ?' : titres[numero])
  const apres = cible ? 'Retour au bilan'
    : !finSerie ? exemplesEtapes[numero] ?? (rang + 1 === serie.length ? numero === 4 ? 'Passer aux nouveaux exemples' : numero === 10 ? 'Passer au second essai' : 'Essayer les nouvelles questions' : 'Continuer')
      : numero === 4 || numero === 10 ? 'Voir le bilan' : numero === 13 || numero === 15 ? 'Voir mes résultats' : repetition ? 'Retour aux résultats' : prochain
  const pratique = (lire?: (i: number) => void) => actuel && <Pratique key={actuel.id} page={numero} id={cible?.reprise ? cible.id + 'r' : actuel.id} question={question!} reponse={rep} valider={valider}
    corriger={cible || repetition || actuel.reprise ? undefined : saisie => modifier({ ...etat, reponses: { ...reponses, [actuel.id + 'r']: saisie } })}
    objectif={numero !== 16 || question!.type !== 'construire' ? undefined : rate ? 'Nouvel essai' : cible ? 'Reprise ciblée' : 'Objectif de départ · ' + (rang - 2) + ' sur 3'}
    dialogue={lecon.dialogue} lire={lire} suivant={apres}
    suite={() => cible ? revoir('') : !finSerie || [4, 10, 13, 15].includes(numero) ? aller(page, rang + 1) : void suivant()} />
  const bouton = <button className="mj-aller" disabled={fin && !relecture} onClick={() => void suivant()}>
    <Texte>{relecture ? 'Retour au bilan' : repetition ? 'Retour aux résultats' : erreur ? 'Réessayer' : prochain}</Texte>
  </button>
  return <div className="lecon mj" data-lecon="en-cours" data-journee={numero}>
    <nav aria-label="Pages de la leçon">
      {repetition ? <button onClick={() => rejouer(undefined)}>‹ Résultats</button>
        : cible || relecture ? <button onClick={() => { revoir(''); relire(false) }}>‹ Bilan</button>
        : fini || numero === libre?.[0] || numero === 2 ? <Sortie direct vers={adresse}>‹ Accueil</Sortie>
        : <button onClick={() => aller(page - 1)}>‹ Précédent</button>}
      <span>{libre || repetition ? 'Sans enregistrement' : 'Page ' + numero + ' / 17'}</span>
      <Sortie direct vers={libre ? adresse : liste}>Quitter</Sortie>
    </nav>
    <header><span>Ma journée · {numero === 10 ? 'Mini-test' : numero < 12 ? 'Grammaire' : 'N5'}</span><span>{ou}</span></header>
    {compte > 0 && <div className="mj-segments" aria-hidden="true">{Array.from({ length: compte }, (_, i) =>
      <i key={i} data-etat={etatSegment(i)} />)}</div>}
    <Ecoute page={numero} key={numero === 15 || exemples[numero] ? numero : numero + '-' + rang}>
      <h1 ref={titre} tabIndex={-1}><Riche>{nomTitre}</Riche></h1>
      {numero === 17 ? <>
        {libre && !Object.keys(reponses).length ? <p>Dialogue terminé.</p>
          : <Bilan reponses={reponses} reprendreErreur={id => { reessayer(undefined); revoir(id) }} />}
        <button className={tous.some(x => reponses[x.id] && !x.acquis) ? 'mj-encore' : 'mj-aller'} onClick={() => relire(true)}>Réécouter le dialogue</button>
        <div className="mj-sorties">
          {prochaine && <Remplace vers={'#/lecon/' + prochaine.id + '/suivre'}>Leçon suivante</Remplace>}
          <Sortie direct vers={libre ? adresse : liste}>{libre ? 'Retour à la leçon' : 'Toutes les leçons'}</Sortie>
        </div>
        {bravo && <GuideBravo />}
      </> : numero === 14 || (numero === 15 && actuel) ? <>
        {numero === 14 && <p>Deux collègues discutent. Repère l’heure du réveil, le trajet et le déjeuner.</p>}
        <Conversation lecon={lecon} texte={numero === 14} partie={partie} choisir={choisirPartie}>{numero === 15 ? pratique : undefined}</Conversation>
        {numero === 14 && <>{bouton}<div className="mj-credit mj-centre">Voix du dialogue · VOICEVOX Nemo</div></>}
      </> : actuel ? <>
        {!cible && exemples[numero] ? <>
          <Exemples page={numero} indice={indice} choisir={i => varier([numero, i])} />
          <section className="mj-atoi"><h2>À toi</h2>{pratique()}</section>
        </> : pratique()}
        {numero === 7 && !cible && <Pourquoi />}
      </> : <>
        {numero === 4 && <p className="mj-demande">{reussis} sur 3 du premier coup</p>}
        <div className="mj-lignes"><Resultats lignes={serie} /></div>
        {bouton}
        {!repetition && <button className="mj-encore" onClick={() => rejouer({ page, rang: 0, reponses: {} })}>{numero === 4 ? 'Refaire les trois questions' : numero === 10 ? 'Refaire le mini-test' : 'Refaire cette étape'}</button>}
      </>}
      {erreur && <p role="alert">La fin de la leçon n’a pas été enregistrée. Réessaie.</p>}
    </Ecoute>
  </div>
}
