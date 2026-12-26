import { useCallback, useEffect, useRef, useState } from 'react'
import { creerExamen, epreuveSuivante, noter, ouvrirEpreuve, PLAN, rendreCopie, resultatsExamens, type ExamenEnCours } from '../logique/examen'
import { EPREUVES, NOMS_EPREUVES, type Epreuve } from '../logique/epreuves'
import type { Niveau } from '../logique/niveaux'
import { niveauDe, useApplication, useProgression } from './contexte'
import { Ecoute, EpreuveEcrite } from './Epreuve'
import { ResultatExamen } from './ResultatExamen'
import { useAdresse } from './useLecons'

/** L'écoute avance toute seule : elle finit avant l'heure limite. */
const duree = (niveau: Niveau, e: Epreuve) => (e === 'ecoute' ? 'environ 20 min' : `${PLAN[niveau][e].minutes} min`)

/** #/examen : passer un examen. #/examen/<id> : son résultat. */
export function Examen() {
  const [, id = ''] = useAdresse()
  const { progression, questions, questionsParId, synchroniserMaintenant } = useApplication()
  const { cartes, journal, reglages } = useProgression()
  const [examen, setExamen] = useState<ExamenEnCours | null | undefined>(undefined)
  const [niveau, setNiveau] = useState<Niveau>(() => niveauDe(reglages))
  const [abandon, setAbandon] = useState(false)
  const [erreur, setErreur] = useState('')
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

  const rendre = async () => {
    const x = actuel.current
    const e = x && epreuveSuivante(x)
    if (!x || !e || occupe.current) return
    occupe.current = true
    try {
      const suite = { ...x, rendues: [...x.rendues, e], fin: null, position: 0 }
      const fait = await progression.rendreCopie(rendreCopie(x, e, questionsParId, cartes, Date.now()), suite)
      montrer(fait ? suite : await progression.lireExamen())
      setErreur('')
      window.scrollTo(0, 0)
      if (suite.rendues.length === EPREUVES.length) location.hash = `#/examen/${x.id}`
      void synchroniserMaintenant()
    } catch {
      setErreur('La copie n’a pas été enregistrée. Réessaie.')
    } finally {
      occupe.current = false
    }
  }

  if (examen === undefined) return <p role="status">Chargement…</p>
  if (id) return <ResultatExamen id={id} examen={examen} />

  const enCours = examen && examen.rendues.length < EPREUVES.length ? examen : null
  const suivante = enCours ? epreuveSuivante(enCours)! : 'vocabulaire'
  const alerte = erreur && <p role="alert">{erreur}</p>
  if (enCours && (enCours.fin !== null)) {
    const p = { examen: enCours, epreuve: suivante, modifier, rendre }
    return <>{suivante === 'ecoute' ? <Ecoute {...p} /> : <EpreuveEcrite key={suivante} {...p} />}{alerte}</>
  }

  const commencer = () => {
    window.scrollTo(0, 0)
    changer(ouvrirEpreuve(enCours ?? creerExamen(questions, journal, niveau, reglages.repartirDe), Date.now()))
  }
  const n = enCours?.niveau ?? niveau
  const passes = resultatsExamens(questions, journal).filter((x) => x.id !== enCours?.id)
  return (
    <div className="examen">
      <h1>Examen blanc N{n}</h1>
      <ol className="epreuves">
        {EPREUVES.map((e) => (
          <li key={e} data-etat={enCours?.rendues.includes(e) ? 'rendue' : e === suivante ? 'suivante' : undefined}>
            <span>{NOMS_EPREUVES[e]}</span>
            <span>{enCours?.rendues.includes(e) ? 'Rendue ✓' : duree(n, e)}</span>
          </li>
        ))}
      </ol>
      <p>{enCours ? 'Fais une pause si tu veux. ' : ''}Une épreuve commencée ne se met pas en pause, même si tu quittes la page.{suivante === 'ecoute' && ' Chaque dialogue passe une seule fois.'}</p>
      <button type="button" data-role="action-principale" onClick={commencer}>{enCours ? `Commencer : ${NOMS_EPREUVES[suivante]}` : 'Commencer'}</button>
      {!enCours && (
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
      {passes.length > 0 && (
        <section>
          <h2>Résultats</h2>
          <ul className="passes">
            {passes.map((x) => (
              <li key={x.id}>
                <a href={`#/examen/${x.id}`}>
                  <span>N{x.niveau}, {new Date(x.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  <span>{noter(x)?.total ?? '–'} / 180</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <a href="#/aujourdhui">Retour</a>
    </div>
  )
}
