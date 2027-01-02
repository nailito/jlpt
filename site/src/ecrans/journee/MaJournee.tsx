import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cleGrammaire } from '../../logique/cartes'
import { apresLecon } from '../../logique/guide'
import { cleNouvelEssai, estJuste, type Reponses, type SessionJournee } from '../../logique/journee'
import { prochaineGrammaire } from '../../logique/lecon-ratee'
import { cleLecon, etatsLecons } from '../../logique/lecons'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { parcoursPour, seancesDe } from '../../logique/parcours/moteur'
import { placesDuParcours, seancesAnterieures, versionParcours } from '../../logique/parcours/reprise'
import { sensAppris } from '../../logique/sens-appris'
import { chapitreCommence, motsAvantLecon } from '../../logique/vocabulaire-grammaire'
import { useAcquis, useApplication, useProgression } from '../contexte'
import { Guide, GuideBravo } from '../Guide'
import { Remplace, sortirVers, Sortie, useRetour, useTitre } from '../navigation'
import { TouteLaRegle } from '../Regle'
import { Japonais, Texte } from '../Texte'
import { ADRESSES, ecrirePlace, lireToutesPlaces } from '../useLecons'
import AvantLecon from './AvantLecon'
import { Conversation, Ecoute, Phrase, Riche } from './Ecoute'
import { Exemples, Pourquoi } from './Exemples'
import { Corriges, Pratique } from './Pratique'
import './journee.css'
import './oral.css'

const liste = ADRESSES.grammaire

type ParcoursLecon = ReturnType<typeof parcoursPour>
type Seance = ReturnType<typeof seancesDe>[number]
type Libres = Record<string, readonly [number, number, string, string]>

/** Les quatre étapes, qu'on peut aussi travailler seules. Le bilan suit les exercices. */
function etapesDe({ pilote, titres }: ParcoursLecon): Libres {
  const dialogue = titres.length - 4
  const buts = pilote?.etapes ?? ['Apprends à utiliser に, を et で en contexte.', 'Écoute la conversation entre deux collègues.',
    'Repère l’heure du réveil et le lieu du déjeuner.', 'Construis tes propres phrases sur ta journée.']
  return {
    regles: [2, dialogue - 1, 'Grammaire', buts[0]],
    dialogue: [dialogue, dialogue, 'Dialogue', buts[1]],
    comprehension: [dialogue + 1, dialogue + 1, 'Compréhension', buts[2]],
    exercices: [dialogue + 2, dialogue + 2, 'Exercices', buts[3]],
  }
}

function TestOral(p: { id: string; retour: string; fermer: () => void }) {
  const [module, charger] = useState<typeof import('./EvaluationOrale') | null>()
  const [essai, reessayer] = useState(0)
  useEffect(() => {
    let actif = true
    import('./EvaluationOrale').then(m => { if (actif) charger(m) }, () => { if (actif) charger(null) })
    return () => { actif = false }
  }, [essai])
  useRetour(!module, p.fermer)
  if (module) return <module.default {...p} />
  return <div className="lecon mj" data-lecon="en-cours">
    <button className="mj-lien" onClick={p.fermer}>‹ {p.retour}</button>
    {module === null
      ? <p role="alert">Le test n’a pas pu se charger. <button className="mj-lien" onClick={() => { charger(undefined); reessayer(n => n + 1) }}>Réessayer</button></p>
      : <p role="status">Chargement…</p>}
  </div>
}

/** L'entrée du test d'écoute, toujours facultatif : un lien depuis le résumé, un bouton depuis le parcours. */
const EntreeOrale = ({ children }: { children: ReactNode }) =>
  <div className="oral-entree"><p>Écoute un autre dialogue et réponds à deux questions avant de lire le texte.</p>{children}</div>

function Accueil({ lecon, page, ancienne, dejaFaites }: { lecon: LeconGrammaire; page?: number; ancienne: boolean; dejaFaites: string[] }) {
  const { progression, synchroniserMaintenant, grammaireParId } = useApplication()
  const { journal } = useProgression()
  const P = parcoursPour(lecon.id), { pilote } = P, libres = etapesDe(P)
  const adresse = '#/lecon/' + lecon.id, niveau = 'N' + lecon.niveau
  const etats = etatsLecons(journal)
  const etat = etats.get(lecon.id)
  const [erreur, echec] = useState(false)
  const reactiver = async () => {
    try {
      await progression.ajouter({ bloc: crypto.randomUUID(), typeBloc: 'grammaire', element: cleLecon(lecon.id), resultat: 'a_apprendre', duree: 0 })
      echec(false)
      void synchroniserMaintenant()
    } catch { echec(true) }
  }
  const seances = seancesDe(lecon.id)
  const faite = (s: Seance) => !!etat || etats.has(s.cle) || dejaFaites.includes(s.cle)
  const active = seances.find(s => page && page >= s.debut && page <= s.fin) ?? seances.find(s => !faite(s)) ?? seances[0]
  const recommencer = () => {
    // Réinitialiser la page sans effacer le fait que le chapitre a déjà été ouvert.
    const debut = active?.debut ?? 2
    const position = { bloc: crypto.randomUUID(), date: new Date().toISOString(), etape: debut - 1,
      parcours: versionParcours(lecon.id), detail: { page: debut, rang: 0, reponses: {} } }
    ecrirePlace(lecon.id, position)
    if (active) ecrirePlace(active.cle, position)
  }
  const actuelle = page ? Object.values(libres).findIndex(([, fin]) => page <= fin) : 0
  return <div className="lecon mj mj-accueil" data-pilote={pilote?.id}>
    <div className="mj-haut">
      <Sortie direct vers={liste}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M7 2l-6 6 6 6M1 8h14" /></svg>Toutes les leçons</Sortie>
      <span>{etat ? (etat === 'faite' ? 'Leçon faite' : 'Déjà su') + ' · ' + niveau : 'Grammaire · ' + niveau}</span>
    </div>
    <h1>{lecon.titre}</h1>
    <p><Texte>{pilote?.introduction ?? 'Une collègue te demande de raconter ta matinée. Apprends à lui répondre en japonais.'}</Texte></p>
    <blockquote><Texte>{pilote?.objectif ?? '« Je me lève à sept heures. Je bois un café. Je vais au bureau à vélo. »'}</Texte></blockquote>
    {pilote ? <>
      <h2>{seances.length} séances</h2>
      <ol>{seances.map((s, i) => <li key={s.cle} aria-current={active === s ? 'step' : undefined}>
        <i>{faite(s) ? '✓' : i + 1}</i>
        <a className="mj-seance" href={adresse + '/suivre/' + s.numero}>
          <b>{s.titre}</b><small>{faite(s) ? 'Terminée · ' : ''}{s.fin - s.debut + 2} pages · {i === seances.length - 1 ? 'Écoute et construction' : 'Mini-test et bilan'}</small>
        </a>
      </li>)}</ol>
    </> : <><h2>Les 5 étapes</h2>
    <ol>{[...Object.values(libres), [0, 0, 'Bilan', 'Vois ce que tu sais et ce qu’il reste à travailler.'] as const].map(([, , nom, but], i) =>
      <li key={nom} aria-current={i === actuelle ? 'step' : undefined}><i>{i + 1}</i><div><b>{nom}</b><small><Texte>{but}</Texte></small></div></li>)}</ol></>}
    {ancienne && <p className="mj-note">Le parcours a changé. Tu reprendras aux premières explications. Tes anciens résultats sont conservés.</p>}
    <a className="mj-aller" data-guide-cible="commencer" href={adresse + '/suivre/debut'}>
      {active ? (page ? 'Reprendre' : etat ? 'Refaire' : 'Commencer') + ' la séance ' + (seances.indexOf(active) + 1)
        : page ? 'Reprendre · Page ' + page : etat ? 'Refaire la leçon' : 'Commencer la leçon'}
    </a>
    <EntreeOrale><a href={adresse + '/oral'}>Tester mon écoute</a></EntreeOrale>
    <details>
      <summary>Autres options</summary>
      {page && <a href={adresse + '/suivre/' + (active?.numero ?? 'debut')} onClick={recommencer}><b>Recommencer au début</b>Ta place actuelle sera oubliée.</a>}
      {!etat && <a href={adresse + '/test'}><b>Passer le test</b>Une erreur maximum pour valider la leçon directement.</a>}
      <div><b>Travailler une seule étape</b>Sans modifier ta progression.
        <span className="mj-etapes">{Object.entries(libres).map(([cle, [, , nom]]) => <a key={cle} href={adresse + '/' + cle}>{nom}</a>)}</span></div>
      <div><b>Consulter les règles</b>{pilote ? 'Ouvrir les fiches des règles.' : 'Ouvrir les fiches des trois particules.'}
        {P.regles.map((id, i) => <div key={id} className="mj-regle"><strong lang="ja">{pilote ? <Japonais>{grammaireParId.get(id)?.titre ?? id}</Japonais> : 'をにで'[i]}</strong><TouteLaRegle id={id} /></div>)}</div>
      {etat === 'sue' && <button className="mj-lien" onClick={reactiver}>Réactiver la leçon</button>}
      {erreur && <p role="alert">Le changement n’a pas été enregistré. Réessaie.</p>}
    </details>
    <Guide lieu="lecon" />
  </div>
}

interface Props { lecon: LeconGrammaire; lecons: LeconGrammaire[] }
export default function MaJournee({ action, debut, ...props }: Props & { action: string; debut?: string }) {
  const { reglages, journal } = useProgression()
  const { progression } = useApplication()
  useTitre(props.lecon.titre)
  const [places] = useState(() => placesDuParcours(props.lecon.id, lireToutesPlaces(reglages.repartirDe)))
  // Un ajout au journal ne doit pas faire changer de séance pendant le bilan.
  const [auDepart] = useState(() => etatsLecons(journal))
  const place = places[props.lecon.id]
  // Le premier découpage n'avait qu'une place par leçon : ce qui y était fini compte comme des séances faites.
  const [dejaFaites] = useState(() => auDepart.has(props.lecon.id) ? [] : seancesAnterieures(props.lecon.id, place).filter(cle => !auDepart.has(cle)))
  const notees = useRef(false)
  useEffect(() => {
    if (action === 'oral' || notees.current || !place) return
    notees.current = true
    for (const cle of dejaFaites) {
      // Un échec d'enregistrement sera repris à la prochaine ouverture.
      void progression.ajouter({ bloc: place.bloc, typeBloc: 'grammaire', element: cleLecon(cle), resultat: 'termine', duree: 0 }).catch(() => {})
    }
  }, [action, dejaFaites, place, progression])
  const P = parcoursPour(props.lecon.id), libres = etapesDe(P)
  if (action === 'oral') return <TestOral id={props.lecon.id} retour="Retour au chapitre" fermer={() => sortirVers('#/lecon/' + props.lecon.id)} />
  const ancienne = !!place && place.parcours !== versionParcours(props.lecon.id)
  const libre = Object.hasOwn(libres, action) ? libres[action] : undefined
  const session = P.reprendre(ancienne ? undefined : place?.detail)
  if (!libre && (action !== 'suivre' || (!debut && (!place || ancienne)))) {
    return <Accueil lecon={props.lecon} page={place && !ancienne ? session.page : undefined} ancienne={ancienne} dejaFaites={dejaFaites} />
  }
  const seances = seancesDe(props.lecon.id)
  if (!libre && seances.length) {
    const enCours = place && !ancienne && seances.find(s => session.page >= s.debut && session.page <= s.fin)
    const seance = seances.find(s => s.numero === Number(debut)) ?? (enCours || seances.find(s => !auDepart.has(s.cle) && !dejaFaites.includes(s.cle)) || seances[0])
    const gardee = enCours === seance ? place : places[seance.cle]
    const sauvegarde = gardee?.parcours === versionParcours(props.lecon.id) ? gardee : undefined
    const debutSeance = P.reprendre(sauvegarde?.detail)
    const initial = debutSeance.page >= seance.debut && debutSeance.page <= seance.fin
      ? debutSeance : { page: seance.debut, rang: 0, reponses: {} }
    return <Demarrer places={places} {...props} seance={seance} initial={initial} blocInitial={sauvegarde?.bloc} />
  }
  return <Demarrer key={action} places={places} {...props} libre={libre} initial={session} blocInitial={ancienne ? undefined : place?.bloc} />
}

/** Ma journée : les boutons et les titres écrits page par page. */
const suitePage: Record<number, string> = {
  3: 'Passer au mini-test', 4: 'Découvrir に', 9: 'Passer au mini-test', 10: 'Découvrir で',
  12: 'Passer au mini-test', 13: 'Écouter le dialogue', 14: 'Passer aux questions', 15: 'Exercices finaux', 16: 'Voir le bilan',
}
const exemplesEtapes: Record<number, string> = { 6: 'Et si tu quittais l’école ?', 8: 'Autre exemple avec un vélo', 11: 'Essayer à la gare' }

type Ligne = Pick<ReturnType<ParcoursLecon['resultats']>[number], 'page' | 'juste' | 'acquis' | 'corrige'>
/** `reprise` : première page dont les erreurs se rejouent autrement qu'en fin de série. */
const statut = (x: Ligne, reprise: number) =>
  x.juste ? 'Du premier coup' : x.corrige ? 'Corrigé, à revoir' : !x.acquis ? 'À retravailler' : x.page < reprise ? 'Au second essai' : 'Réussi après reprise'

function Resultats({ lignes, reprise }: { lignes: ReturnType<ParcoursLecon['resultats']>; reprise: number }) {
  return <>{lignes.map(x => <div className="mj-bilan" key={x.id}>
    <span><Texte>{x.nom}</Texte></span><b data-acquis={x.corrige ? undefined : x.acquis}>{statut(x, reprise)}</b>
  </div>)}</>
}

function Bilan({ P, reponses, reprendreErreur, seance }: { seance?: Seance; P: ParcoursLecon; reponses: Reponses; reprendreErreur: (id: string) => void }) {
  const { pilote, titres, titreNu } = P
  const fin = titres.length - 2, reprise = pilote ? titres.length - 4 : 12
  const toutes = P.resultats(reponses).filter(x => !seance || (x.page >= seance.debut && x.page <= seance.fin)), lignes = toutes.filter(x => reponses[x.id])
  // Une question corrigée n'est pas réussie, mais la reposer encore n'apprendrait rien de plus : les révisions s'en chargent.
  const manques = lignes.filter(x => !x.acquis && !x.corrige), corriges = lignes.filter(x => x.corrige).length
  // Les dernières phrases à construire réalisent l'objectif annoncé au début.
  const finales = toutes.filter(x => x.page === fin && x.question.type === 'construire').slice(-(pilote?.nbObjectifs ?? 3))
  const derniere = finales.at(-1)
  return <>
    <p data-guide-cible="bravo" className="mj-score"><strong>{lignes.filter(x => x.juste).length} / {lignes.length}</strong> du premier coup</p>
    <p className="mj-note">Questions traitées · {lignes.length} sur {toutes.length}<br />Réussites sur une autre question · {lignes.filter(x => x.acquis && !x.juste).length}{corriges > 0 && <><br />Corrigées, à revoir · {corriges}</>}</p>
    {manques.length > 0 && <h2>À retravailler</h2>}
    {manques.map(x => <button key={x.id} className="mj-bilan" onClick={() => reprendreErreur(x.id)}><span><Texte>{x.nom}</Texte></span><b>Réessayer ›</b></button>)}
    <div className="mj-detail">{Array.from(new Set(lignes.map(x => x.page))).map(p => {
      const groupe = lignes.filter(x => x.page === p)
      return <details key={p}><summary><Texte>{titreNu(p)}</Texte> · {groupe.filter(x => x.acquis).length} / {groupe.length}</summary><Resultats lignes={groupe} reprise={reprise} /></details>
    })}</div>
    {derniere && reponses[derniere.id] && <>
      <h2>{pilote ? 'Ton objectif en japonais' : 'Ta matinée en japonais'}</h2>
      <p className="mj-note">{pilote ? <Texte>{pilote.objectif}</Texte> : 'Une formulation possible pour les trois phrases de départ.'}</p>
      {finales.map(({ question }) => <Phrase key={question.phrase} jp={question.phrase} />)}
    </>}
    {manques[0] && <button className="mj-aller" onClick={() => reprendreErreur(manques[0].id)}>Reprendre les erreurs</button>}
  </>
}

interface Depart extends Props { seance?: Seance; initial: SessionJournee; blocInitial?: string; libre?: Libres[string] }

/** Le parcours écrit sa place dès son montage. Attendre la fin de la préparation
 * pour que quitter entre deux mots ne marque pas le chapitre comme commencé. */
function Demarrer({ places, ...props }: Depart & { places: ReturnType<typeof lireToutesPlaces> }) {
  const { journal } = useProgression()
  const { mots, questions } = useApplication()
  const [aApprendre, definirMots] = useState(() => {
    if (props.libre || chapitreCommence(props.lecon.id, journal, places)) return []
    // Ici chaque mot doit avoir été réussi. Ni la fin d'une leçon de kanji ni
    // un niveau global ne prouvent qu'on a déjà trouvé le sens de ce mot.
    return motsAvantLecon(props.lecon, mots, sensAppris({ journal, mots, questions }))
  })
  // Garder le groupe stable pendant une correction. À la prochaine ouverture
  // on le recalcule à partir des réussites déjà enregistrées.
  if (aApprendre.length) return <AvantLecon lecon={props.lecon} mots={aApprendre} fini={() => definirMots([])} />
  return <Parcours {...props} />
}

function Parcours({ lecon, lecons, initial, libre, blocInitial, seance }: Depart) {
  const P = parcoursPour(lecon.id), { pilote, titres, exemples } = P
  const adresse = '#/lecon/' + lecon.id
  // Les quatre dernières pages : dialogue, compréhension, exercices, bilan.
  const bilan = titres.length - 1, final = bilan - 1, questions = bilan - 2, scene = bilan - 3
  const { journal, reglages } = useProgression()
  const seances = seancesDe(lecon.id)
  const etats = etatsLecons(journal)
  const restantes = seances.filter(s => s.cle !== seance?.cle && !etats.has(s.cle))
  const prochaineSeance = seance && (restantes.find(s => s.debut > seance.fin) ?? restantes[0])
  const miniTest = (p: number) => { const x = pilote?.pages[p - 2]; return !!x && !('exemples' in x) }
  // Les séries qui finissent sur leur propre bilan.
  const bilanEtape = (p: number) => pilote ? miniTest(p) && p !== seance?.fin : p === 4 || p === 10
  const bilanResultats = (p: number) => pilote ? p === questions : p === 13 || p === questions
  const { progression, synchroniserMaintenant, guide } = useApplication()
  const acquis = useAcquis()
  const [bloc] = useState(() => blocInitial ?? crypto.randomUUID())
  const [etat, modifier] = useState<SessionJournee>(() => libre ? { page: libre[0], rang: 0, reponses: {} } : initial)
  // Un nouveau tour est libre. Les réponses et la position du parcours restent intactes.
  const [repetition, rejouer] = useState<SessionJournee>()
  const { page, reponses } = repetition ?? etat
  const [bravo, feliciter] = useState(false)
  const [erreur, echec] = useState(false)
  const [fin, terminer] = useState(false)
  const [revision, revoir] = useState('')
  const [essai, reessayer] = useState<string[]>()
  const [relecture, relire] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)
  const vu = useRef<HTMLHeadingElement>(null)
  const verrou = useRef(false)
  // Le test d'écoute prend la place de la page : l'ancien dialogue et ses aides disparaissent, le reste du parcours attend.
  const [oral, tester] = useState(false)
  const quittee = useRef<number | null>(null)
  const entreeOrale = useRef<HTMLButtonElement>(null)
  const fini = page === bilan
  const tous = P.resultats(reponses).filter(x => !seance || (x.page >= seance.debut && x.page <= seance.fin))
  const cible = tous.find(x => x.id === revision)
  const numero = relecture ? scene : cible?.page ?? page
  const file = P.fileJournee(numero, reponses)
  // À l'écoute, une réplique sert souvent à plusieurs questions : on répond à toutes, variantes comprises, avant de voir les corrigés.
  const enchaine = numero === questions && !cible
  const rang = enchaine ? P.aRepondre(numero, reponses) : (repetition ?? etat).rang
  const actuel = cible ? { ...cible, question: cible.reprise ?? cible.question } : file[rang]
  const rep = cible ? essai : actuel && reponses[actuel.id]
  const question = actuel?.question
  const derniere = numero === (libre?.[1] ?? seance?.fin ?? final)
  const serie = tous.filter(x => x.page === numero)
  const bilanSerie = !actuel && serie.length > 0
  const reussis = serie.filter(x => x.juste).length
  const rate = !!actuel && actuel.id.endsWith('r')
  const [variante, varier] = useState([0, 0])
  const indice = variante[0] === numero ? variante[1] : 0
  const [partie, choisirPartie] = useState(0)
  const suivantDe = !pilote ? suitePage[numero]
    : numero === final ? 'Voir le bilan' : numero === questions ? 'Exercices finaux' : numero === scene ? 'Passer aux questions'
      : numero === scene - 1 ? 'Écouter le dialogue' : miniTest(numero + 1) ? 'Passer au mini-test' : undefined
  const prochain = seance && derniere ? 'Voir le bilan' : libre && derniere ? 'Terminer' : suivantDe ?? 'Continuer'
  useRetour(fini, () => {
    if (revision) revoir('')
    else if (relecture) relire(false)
    else sortirVers(libre || seance ? adresse : liste)
  })

  useLayoutEffect(() => {
    if (libre || fini || repetition) return
    const position = { bloc, date: new Date().toISOString(), etape: page - 1, parcours: versionParcours(lecon.id), detail: etat }
    ecrirePlace(lecon.id, position)
    if (seance) ecrirePlace(seance.cle, position)
  }, [etat, bloc, libre, fini, lecon.id, page, repetition])
  useLayoutEffect(() => {
    // Deuxième question sous la même règle : on reste devant l'exercice.
    if (exemples[numero] && rang && !revision && titre.current === vu.current) return
    vu.current = titre.current
    titre.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [numero, rang, revision])
  useLayoutEffect(() => {
    if (oral || quittee.current === null) return
    window.scrollTo(0, quittee.current)
    entreeOrale.current?.focus({ preventScroll: true })
    quittee.current = null
  }, [oral])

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
        const finir = (id: string) => progression.ajouter({ bloc, typeBloc: 'grammaire', element: cleLecon(id), resultat: 'termine', duree: 0 })
        if (seance) await finir(seance.cle)
        if (!seance || !restantes.length) await finir(lecon.id)
        if (seance) ecrirePlace(seance.cle, null)
        const places = placesDuParcours(lecon.id, lireToutesPlaces(reglages.repartirDe))
        const autre = seances.map(s => places[s.cle]).filter(p => p?.parcours === versionParcours(lecon.id)).sort((a, b) => b.date.localeCompare(a.date))[0]
        ecrirePlace(lecon.id, autre ?? null)
        if (apresLecon(guide.phase) !== guide.phase) {
          guide.changer(apresLecon(guide.phase))
          feliciter(true)
        }
        void synchroniserMaintenant()
      }
      echec(false)
      aller(bilan)
    } catch { echec(true); verrou.current = false; terminer(false) }
  }
  async function valider(saisie: string[], duree: number) {
    if (cible) {
      reessayer(saisie)
      modifier({ ...etat, reponses: { ...reponses, [cleNouvelEssai(cible, reponses)]: saisie } })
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
  const prochaine = fini && !libre && !prochaineSeance && prochaineGrammaire(lecons, journal, acquis)
  const finSerie = rang + 1 >= file.length

  // L'en-tête et ses segments : les règles, ou les questions de la série.
  const nbRegles = lecon.regles.length
  const pageRegle = pilote?.pages[numero - 2]
  const regle = pilote ? pageRegle && 'exemples' in pageRegle ? P.regles.indexOf(pageRegle.exercices[0]?.regle ?? '') : -1
    : numero <= 3 ? 0 : numero < 10 && numero !== 4 ? 1 : numero === 11 || numero === 12 ? 2 : -1
  const compte = regle >= 0 ? nbRegles : numero === scene ? pilote?.dialogue.onglets.length ?? 3 : serie.length
  const place = regle >= 0 ? regle : numero === scene ? partie : cible ? serie.findIndex(x => x.id === cible.id) : rang
  // Dans une série, chaque trait garde le résultat du premier essai. Pour les règles et l'écoute en cours, il dit seulement où on en est.
  const etatSegment = (i: number) => {
    const x = regle < 0 && numero !== scene && !cible && !(enchaine && actuel) ? serie[i] : undefined
    return x && reponses[x.id] ? x.juste ? 'juste' : 'faux' : i === place ? 'ici' : i < place ? 'fait' : undefined
  }
  const reprises = file.length - serie.length
  const ou = cible ? 'Reprise ciblée' : regle >= 0 ? 'Règle ' + (regle + 1) + ' sur ' + nbRegles : numero === scene ? 'Dialogue' : fini ? 'Bilan'
    : bilanSerie ? bilanResultats(numero) ? 'Résultats' : 'Bilan'
      : rate ? 'Nouvel essai ' + (rang - serie.length + 1) + ' sur ' + reprises : 'Question ' + (rang + 1) + ' sur ' + serie.length
  const rubrique = (pilote ? miniTest(numero) : numero === 10) ? 'Mini-test' : (pilote ? numero < scene : numero < 12) ? 'Grammaire' : 'N' + lecon.niveau
  const nomTitre = fini && seance && !cible && !relecture ? seance.titre : bilanSerie && (pilote || numero !== 4) ? reussis + ' sur ' + serie.length + ' du premier coup'
      : question?.titre ?? (numero === questions && actuel ? actuel.nom : !pilote && numero === final && question?.type === 'construire' ? rate ? 'Autre phrase' : 'À toi de raconter'
        : !pilote && numero === 8 && indice ? 'Où est le sac ?' : titres[numero])
  const apres = cible ? 'Retour au bilan'
    : !finSerie ? (pilote ? undefined : exemplesEtapes[numero]) ?? (rang + 1 !== serie.length ? 'Continuer'
      : !pilote && numero === 4 ? 'Passer aux nouveaux exemples' : miniTest(numero) || bilanEtape(numero) ? 'Passer au second essai' : 'Essayer les nouvelles questions')
      : bilanEtape(numero) ? 'Voir le bilan' : bilanResultats(numero) ? 'Voir mes résultats' : repetition ? 'Retour aux résultats' : prochain
  // La place de la phrase parmi celles qui réalisent l'objectif.
  const nbObjectifs = pilote?.nbObjectifs ?? 3
  const objectifs = serie.filter(x => x.question.type === 'construire').slice(-nbObjectifs)
  const rangObjectif = objectifs.findIndex(x => x.id === actuel?.id) + 1
  const pratique = (lire?: (i: number) => void) => actuel && <Pratique key={actuel.id} page={numero} regle={actuel.regle} id={cible?.reprise ? cible.id + 'r' : actuel.id} question={question!} reponse={rep} valider={valider}
    corriger={cible || repetition || actuel.reprise ? undefined : (saisie, variante) => {
      // Une réussite sur une autre question reste acquise.
      if (!actuel.acquis) modifier({ ...etat, reponses: { ...reponses, [cleNouvelEssai(actuel, reponses, variante)]: saisie } })
    }}
    objectif={numero !== final || question!.type !== 'construire' ? undefined : rate ? 'Nouvel essai' : cible ? 'Reprise ciblée'
      : rangObjectif ? 'Objectif de départ · ' + rangObjectif + ' sur ' + objectifs.length : undefined}
    enchaine={enchaine} dialogue={lecon.dialogue} lire={lire} suivant={apres}
    suite={() => cible ? revoir('') : !finSerie || bilanEtape(numero) || bilanResultats(numero) ? aller(page, rang + 1) : void suivant()} />
  const bouton = <button className="mj-aller" disabled={fin && !relecture} onClick={() => void suivant()}>
    <Texte>{relecture ? 'Retour au bilan' : repetition ? 'Retour aux résultats' : erreur ? 'Réessayer' : prochain}</Texte>
  </button>
  const refaire = !repetition && <button className="mj-encore" onClick={() => rejouer({ page, rang: 0, reponses: {} })}>{!pilote && numero === 4 ? 'Refaire les trois questions' : bilanEtape(numero) ? 'Refaire le mini-test' : 'Refaire cette étape'}</button>
  const boutonOral = <EntreeOrale><button ref={entreeOrale} type="button" onClick={() => { quittee.current = window.scrollY; tester(true) }}>Tester mon écoute</button></EntreeOrale>
  if (oral) return <TestOral id={lecon.id} retour={fini ? 'Retour au bilan' : 'Retour aux résultats'} fermer={() => tester(false)} />
  return <div className="lecon mj" data-lecon="en-cours" data-pilote={pilote?.id} data-journee={pilote ? undefined : numero}>
    <nav aria-label="Pages de la leçon">
      {repetition ? <button onClick={() => rejouer(undefined)}>‹ Résultats</button>
        : cible || relecture ? <button onClick={() => { revoir(''); relire(false) }}>‹ Bilan</button>
        : fini || numero === libre?.[0] || numero === seance?.debut || numero === 2 ? <Sortie direct vers={adresse}>‹ Accueil</Sortie>
        : <button onClick={() => aller(page - 1)}>‹ Précédent</button>}
      <span>{libre || repetition ? 'Sans enregistrement' : seance
        ? 'Page ' + ((numero === bilan ? seance.fin + 1 : numero) - seance.debut + 1) + ' / ' + (seance.fin - seance.debut + 2)
        : 'Page ' + numero + ' / ' + bilan}</span>
      <Sortie direct vers={libre || seance ? adresse : liste}>Quitter</Sortie>
    </nav>
    <header><span>{lecon.titre} · {rubrique}</span><span>{ou}</span></header>
    {compte > 0 && <div className="mj-segments" aria-hidden="true">{Array.from({ length: compte }, (_, i) =>
      <i key={i} data-etat={etatSegment(i)} />)}</div>}
    <Ecoute lecon={lecon} page={numero} key={numero === questions || exemples[numero] ? numero : numero + '-' + rang}>
      <h1 ref={titre} tabIndex={-1}><Riche>{nomTitre}</Riche></h1>
      {numero === bilan ? <>
        {libre && !Object.keys(reponses).length ? <p>Dialogue terminé.</p>
          : <Bilan seance={seance} P={P} reponses={reponses} reprendreErreur={id => { reessayer(undefined); revoir(id) }} />}
        {(!seance || seance.fin === final) && <button className={tous.some(x => reponses[x.id] && !x.acquis && !x.corrige) ? 'mj-encore' : 'mj-aller'} onClick={() => relire(true)}>Réécouter le dialogue</button>}
        {(!seance || seance.fin === final) && boutonOral}
        <div className="mj-sorties">
          {prochaineSeance && <Remplace vers={'#/lecon/' + lecon.id + '/suivre/' + prochaineSeance.numero}>Suite · {prochaineSeance.titre}</Remplace>}
          {prochaine && <Remplace vers={'#/lecon/' + prochaine.id + '/suivre'}>Leçon suivante</Remplace>}
          <Sortie direct vers={libre || seance ? adresse : liste}>{libre || seance ? 'Retour à la leçon' : 'Toutes les leçons'}</Sortie>
        </div>
        {bravo && <GuideBravo />}
      </> : numero === scene || numero === questions ? <>
        {numero === scene && <p><Texte>{pilote?.dialogue.consigne ?? 'Deux collègues discutent. Repère l’heure du réveil, le trajet et le déjeuner.'}</Texte></p>}
        <Conversation lecon={lecon} texte={numero === scene} partie={partie} choisir={choisirPartie}>{numero === scene ? undefined : actuel ? pratique : lire =>
          <Corriges page={numero} lignes={serie} reponses={reponses} statut={x => statut(x, pilote ? scene : 12)} dialogue={lecon.dialogue} lire={lire} />}</Conversation>
        {numero === questions && !actuel && <>{bouton}{refaire}{boutonOral}</>}
        {numero === scene && <>{bouton}<div className="mj-credit mj-centre">Voix du dialogue · VOICEVOX Nemo</div></>}
      </> : actuel ? <>
        {!cible && exemples[numero] ? <>
          <Exemples id={lecon.id} page={numero} indice={indice} choisir={i => varier([numero, i])} />
          <section className="mj-atoi"><h2>À toi</h2>{pratique()}</section>
        </> : pratique()}
        {!pilote && numero === 7 && !cible && <Pourquoi />}
      </> : <>
        {!pilote && numero === 4 && <p className="mj-demande">{reussis} sur 3 du premier coup</p>}
        <div className="mj-lignes"><Resultats lignes={serie} reprise={pilote ? scene : 12} /></div>
        {bouton}
        {refaire}
      </>}
      {erreur && <p role="alert">La fin de la leçon n’a pas été enregistrée. Réessaie.</p>}
    </Ecoute>
  </div>
}
