import { useCallback, useEffect, useRef, useState } from 'react'
import { lireLivret } from '../donnees/livrets'
import { client } from '../donnees/supabase'
import { avisTempsEcoule, creerExamen, epreuveSuivante, estFinie, minutesDe, noter, ouvrirEpreuve, rendreCopie, resultatsExamens, titreExamen, type ExamenEnCours } from '../logique/examen'
import { EPREUVES, NOMS_EPREUVES, type Epreuve } from '../logique/epreuves'
import { bonneReponse, estLivret, niveauLivret, type NomLivret, type Paquet } from '../logique/livrets'
import type { Niveau } from '../logique/niveaux'
import { niveauDe, useApplication, useProgression } from './contexte'
import { Ecoute, EpreuveEcrite } from './Epreuve'
import { EpreuveLivret } from './EpreuveLivret'
import { Livrets, useLivrets } from './Livrets'
import { remplacer, Sortie, useVue } from './navigation'
import { ResultatExamen } from './ResultatExamen'
import { useAdresse } from './useLecons'

/** L'écoute avance toute seule : elle finit avant l'heure limite. */
const duree = (niveau: Niveau, e: Epreuve, livret?: NomLivret) =>
  (e !== 'ecoute' ? `${minutesDe({ niveau, livret }, e)} min` : `environ ${livret ? minutesDe({ niveau, livret }, e) : 20} min`)

/** #/examen : passer un examen. #/examen/2018-n3 : un livret officiel. #/examen/livrets : les ajouter. #/examen/<id> : un résultat. */
export function Examen() {
  const [, id = ''] = useAdresse()
  const { progression, questions, questionsParId, synchroniserMaintenant } = useApplication()
  const { cartes, journal, reglages } = useProgression()
  const [examen, setExamen] = useState<ExamenEnCours | null | undefined>(undefined)
  const [niveau, setNiveau] = useVue<Niveau>('niveau', niveauDe(reglages))
  const [abandon, setAbandon] = useState(false)
  const [erreur, setErreur] = useState('')
  /** Copie partie toute seule : expliqué jusqu'à l'épreuve suivante. */
  const [ecoule, setEcoule] = useState<{ examen: string; texte: string } | null>(null)
  const [paquet, setPaquet] = useState<Paquet | null>(null)
  const [chargement, setChargement] = useState(false)
  const { livrets, relire } = useLivrets()
  const actuel = useRef<ExamenEnCours | null>(null)
  const occupe = useRef(false)

  const montrer = useCallback((x: ExamenEnCours | null) => { actuel.current = x; setExamen(x) }, [])
  useEffect(() => { void progression.lireExamen().then(montrer, () => montrer(null)) }, [progression, reglages.repartirDe, montrer])

  /** Garde chaque réponse sur l'appareil : fermer la page ne perd rien. */
  const changer = useCallback((x: ExamenEnCours | null) => {
    montrer(x)
    progression.ecrireExamen(x).then(() => setErreur(''), () => setErreur('L’appareil n’enregistre pas tes réponses. Ne ferme pas la page.'))
  }, [progression, montrer])
  const modifier = useCallback((plus: Partial<ExamenEnCours>) => { if (actuel.current) changer({ ...actuel.current, ...plus }) }, [changer])

  const charger = useCallback(async (nom: NomLivret) => {
    setChargement(true)
    setErreur('')
    try {
      const p = await lireLivret(progression.base, client, nom)
      setPaquet(p)
      return p
    } catch (e) {
      setErreur((e as Error).message)
      return null
    } finally { setChargement(false) }
  }, [progression])
  // Page rouverte pendant une épreuve : le livret est déjà sur l'appareil.
  const manque = examen?.livret && examen.fin !== null && paquet?.nom !== examen.livret ? examen.livret : null
  useEffect(() => { if (manque) void charger(manque) }, [manque, charger])

  const rendre = async () => {
    const x = actuel.current
    const e = x && epreuveSuivante(x)
    if (!x || !e || occupe.current || (x.livret && paquet?.nom !== x.livret)) return
    occupe.current = true
    const trop = estFinie(x, Date.now())
    try {
      const suite = { ...x, rendues: [...x.rendues, e], fin: null, son: undefined, position: 0 }
      const fait = await progression.rendreCopie(rendreCopie(x, e, questionsParId, cartes, Date.now(), x.livret ? (q) => bonneReponse(paquet!, q) : undefined), suite)
      montrer(fait ? suite : await progression.lireExamen())
      if (fait && trop) setEcoule({ examen: x.id, texte: avisTempsEcoule(x, e) })
      setErreur('')
      window.scrollTo(0, 0)
      if (suite.rendues.length === EPREUVES.length) {
        // Depuis la page d'un livret, le résultat prend sa place : retour mène à la page de l'examen.
        if (id) remplacer(`#/examen/${x.id}`)
        else location.hash = `#/examen/${x.id}`
      }
      void synchroniserMaintenant()
    } catch {
      setErreur('La copie n’a pas été enregistrée. Réessaie.')
    } finally {
      occupe.current = false
    }
  }

  if (examen === undefined) return <p role="status">Chargement…</p>
  if (id === 'livrets') return <Livrets livrets={livrets} relire={relire} />
  if (id && !estLivret(id)) return <ResultatExamen id={id} examen={examen} avis={ecoule?.examen === id && <p role="status">{ecoule.texte}</p>} />

  const enCours = examen && examen.rendues.length < EPREUVES.length ? examen : null
  const suivante = enCours ? epreuveSuivante(enCours)! : 'vocabulaire'
  const alerte = erreur && <p role="alert">{erreur}</p>
  if (enCours && (enCours.fin !== null)) {
    const p = { examen: enCours, epreuve: suivante, modifier, rendre }
    if (manque) return <>{chargement || !erreur ? <p role="status">Chargement du livret…</p> : <><p role="alert">{erreur}</p><button type="button" data-role="action-principale" onClick={() => void charger(manque)}>Réessayer</button></>}</>
    if (enCours.livret) return <><EpreuveLivret key={suivante} {...p} paquet={paquet!} />{alerte}</>
    return <>{suivante === 'ecoute' ? <Ecoute {...p} /> : <EpreuveEcrite key={suivante} {...p} />}{alerte}</>
  }

  const livret = enCours ? enCours.livret : estLivret(id) ? id : undefined
  const commencer = async () => {
    // Le temps ne part qu'une fois le livret chargé.
    if (livret && paquet?.nom !== livret && !await charger(livret)) return
    window.scrollTo(0, 0)
    setEcoule(null)
    changer(ouvrirEpreuve(enCours ?? creerExamen(questions, journal, n, reglages.repartirDe, livret), Date.now()))
  }
  const n = enCours?.niveau ?? (livret ? niveauLivret(livret) : niveau)
  const passes = resultatsExamens(questions, journal).filter((x) => x.id !== enCours?.id)
  const dernier = (l: NomLivret) => passes.find((x) => x.livret === l)
  return (
    <div className="examen">
      <h1>{titreExamen({ niveau: n, livret })}</h1>
      {enCours && ecoule?.examen === enCours.id && <p role="status">{ecoule.texte}</p>}
      <ol className="epreuves">
        {EPREUVES.map((e) => (
          <li key={e} data-etat={enCours?.rendues.includes(e) ? 'rendue' : e === suivante ? 'suivante' : undefined}>
            <span>{NOMS_EPREUVES[e]}</span>
            <span>{enCours?.rendues.includes(e) ? 'Rendue ✓' : duree(n, e, livret)}</span>
          </li>
        ))}
      </ol>
      <p>{enCours ? 'Fais une pause si tu veux. ' : ''}Une épreuve commencée ne se met pas en pause, même si tu quittes la page.{suivante === 'ecoute' && ' Chaque dialogue passe une seule fois.'}</p>
      {livret && !enCours && <p>{dernier(livret) ? 'Tu as déjà passé ce livret : tu risques de reconnaître les questions.' : 'Il n’y a que deux livrets par niveau. Garde-le pour une vraie répétition.'}</p>}
      <button type="button" data-role="action-principale" disabled={chargement} onClick={() => void commencer()}>{chargement ? 'Chargement du livret…' : enCours ? `Commencer : ${NOMS_EPREUVES[suivante]}` : 'Commencer'}</button>
      {!enCours && !livret && (
        <div className="autres">
          {([5, 4, 3] as const).filter((x) => x !== n).map((x) => <button key={x} type="button" className="secondaire" onClick={() => setNiveau(x)}>Voir le N{x}</button>)}
        </div>
      )}
      {enCours && !abandon && <button type="button" onClick={() => setAbandon(true)}>Abandonner cet examen</button>}
      {enCours && abandon && (
        <div role="group" aria-labelledby="abandon" className="confirmer">
          <p id="abandon">Abandonner ? Les épreuves rendues restent dans tes résultats.</p>
          <button type="button" className="secondaire" onClick={() => setAbandon(false)}>Non, continuer</button>
          <button type="button" className="secondaire" data-role="danger" onClick={() => { setAbandon(false); changer(null) }}>Abandonner</button>
        </div>
      )}
      {alerte}
      {!enCours && !livret && livrets?.some((l) => niveauLivret(l.nom) === n) && (
        <section>
          <h2>Livrets officiels</h2>
          <ul className="passes">
            {livrets.filter((l) => niveauLivret(l.nom) === n).map((l) => {
              const x = dernier(l.nom)
              return <li key={l.nom}><a href={`#/examen/${l.nom}`}><span>Livret de {l.nom.slice(0, 4)}</span><span>{x ? `${noter(x)?.total ?? '–'} / 180` : 'Jamais passé'}</span></a></li>
            })}
          </ul>
        </section>
      )}
      {!livret && passes.length > 0 && (
        <section>
          <h2>Résultats</h2>
          <ul className="passes">
            {passes.map((x) => (
              <li key={x.id}>
                <a href={`#/examen/${x.id}`}>
                  <span>{x.livret ? `Livret N${x.niveau} de ${x.livret.slice(0, 4)}` : `N${x.niveau}`}, {new Date(x.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  <span>{noter(x)?.total ?? '–'} / 180</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Sortie vers={livret && !enCours ? '#/examen' : '#/lecons'}>Retour</Sortie>
    </div>
  )
}
