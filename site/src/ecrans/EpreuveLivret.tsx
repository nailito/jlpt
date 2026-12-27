import { useEffect, useRef, useState } from 'react'
import { chrono, lancerLeSon } from '../logique/examen'
import { LIVRETS, pageAuMoment, pageDe, type PageLivret, type Paquet, type QuestionLivret } from '../logique/livrets'
import { CINQ_MINUTES, Confirmer, Entete, useChrono, useEcranAllume, type Proprietes } from './Epreuve'

/** Une épreuve d'un livret officiel : ses pages telles quelles, et la feuille de réponses à côté. */
export function EpreuveLivret({ examen, epreuve, modifier, rendre, paquet }: Proprietes & { paquet: Paquet }) {
  const maintenant = useChrono(examen, rendre)
  useEcranAllume()
  const [confirmer, setConfirmer] = useState(false)
  const haut = useRef<HTMLDivElement>(null)
  const feuille = useRef<HTMLDivElement>(null)
  const vue = useRef(examen.position)
  const questions = LIVRETS[paquet.nom][epreuve]
  const { pages } = paquet.epreuves[epreuve]
  const position = Math.min(examen.position, pages.length - 1)
  const page = pages[position]
  const vides = questions.filter((q) => examen.reponses[q.id] === undefined).length
  const reste = examen.fin! - maintenant
  const [de, a] = page.questions.length ? page.questions : page.avec ?? []

  // Page tournée par un bouton ou par le son : on repart du haut.
  useEffect(() => {
    if (vue.current === position) return
    vue.current = position
    haut.current?.scrollIntoView({ block: 'start' })
    feuille.current?.scrollTo(0, 0)
  }, [position])

  const aller = (n: number) => { setConfirmer(false); modifier({ position: n }) }
  const demander = () => (vides ? setConfirmer(true) : void rendre())
  return (
    <div className="epreuve livret" data-examen="en-cours" data-epreuve={epreuve}>
      <Entete examen={examen} epreuve={epreuve} maintenant={maintenant} perte={examen.son ? 'Le son continue sans toi.' : undefined}>
        <span role="timer" aria-label="Temps restant" data-presse={(epreuve !== 'ecoute' && reste < CINQ_MINUTES) || undefined}>{chrono(examen.fin!, maintenant)}</span>
      </Entete>
      <div ref={haut} className="cote-page"><Page paquet={paquet} pages={pages} position={position} /></div>
      <div ref={feuille} className="cote-feuille">
        {epreuve === 'ecoute' && <Son examen={examen} paquet={paquet} modifier={modifier} rendre={rendre} />}
        {de !== undefined && questions.slice(de - 1, a).map((q) => (
          <fieldset key={q.id} data-role="choix" data-entendus>
            <legend>{nomQuestion(q)}</legend>
            {q.choix.map((c, i) => (
              <label key={c}>
                <input type="radio" name={q.id} checked={examen.reponses[q.id] === i + 1} onChange={() => modifier({ reponses: { ...examen.reponses, [q.id]: i + 1 } })} />
                <span data-role="numero">{c}</span>
              </label>
            ))}
          </fieldset>
        ))}
        {confirmer ? <Confirmer vides={vides} continuer={() => setConfirmer(false)} rendre={rendre} /> : (
          <nav aria-label="Pages du livret">
            <button type="button" className="secondaire" disabled={position === 0} onClick={() => aller(position - 1)}>Précédent</button>
            {position < pages.length - 1
              ? <button type="button" data-role={epreuve === 'ecoute' ? undefined : 'action-principale'} className={epreuve === 'ecoute' ? 'secondaire' : undefined} onClick={() => aller(position + 1)}>Suivant</button>
              : <button type="button" data-role={epreuve === 'ecoute' ? undefined : 'action-principale'} className={epreuve === 'ecoute' ? 'secondaire' : undefined} onClick={demander}>Rendre la copie</button>}
          </nav>
        )}
        <details>
          <summary>Feuille de réponses ({questions.length - vides} / {questions.length})</summary>
          {(epreuve === 'ecoute' ? [...new Set(questions.map((q) => q.exercice))] : [0]).map((x) => (
            <div key={x}>
              {x > 0 && <p>Exercice {x}</p>}
              <ol className="feuille">
                {questions.flatMap((q, i) => (x && q.exercice !== x ? [] : [(
                  <li key={q.id}>
                    <button type="button" data-fait={examen.reponses[q.id] !== undefined} aria-current={de !== undefined && i + 1 >= de && i + 1 <= a! ? 'page' : undefined} aria-label={`${nomQuestion(q)}, ${examen.reponses[q.id] ? `réponse ${examen.reponses[q.id]}` : 'sans réponse'}`} onClick={() => aller(pageDe(pages, i + 1))}>{q.numero}</button>
                  </li>
                )]))}
              </ol>
            </div>
          ))}
          {!confirmer && <button type="button" onClick={demander}>Rendre la copie maintenant</button>}
        </details>
      </div>
    </div>
  )
}

export const nomQuestion = (q: QuestionLivret) => (q.id.includes('-e') ? `Exercice ${q.exercice}, question ${q.numero}` : `Question ${q.numero}`)

/** Une page du livret. « Agrandir » la double : on la fait alors glisser dans son cadre. */
export function Page({ paquet, pages, position }: { paquet: Paquet; pages: PageLivret[]; position: number }) {
  const [url, setUrl] = useState('')
  const [grand, setGrand] = useState(false)
  const cadre = useRef<HTMLDivElement>(null)
  const { image } = pages[position]
  useEffect(() => {
    const u = URL.createObjectURL(paquet.fichiers[image])
    setUrl(u)
    cadre.current?.scrollTo(0, 0)
    return () => URL.revokeObjectURL(u)
  }, [paquet, image])
  return (
    <figure className="page-livret">
      <div ref={cadre} data-grand={grand || undefined} tabIndex={grand ? 0 : undefined}>{url && <img src={url} alt={`Page ${position + 1} du livret`} />}</div>
      <figcaption>
        <span>Page {position + 1} / {pages.length}</span>
        <button type="button" aria-pressed={grand} onClick={() => setGrand(!grand)}>{grand ? 'Réduire' : 'Agrandir'}</button>
      </figcaption>
    </figure>
  )
}

/** Le son du livret passe en une fois, comme le jour de l'examen. Après une coupure, il reprend à l'heure qu'il est. */
function Son({ examen, paquet, modifier, rendre }: Omit<Proprietes, 'epreuve'> & { paquet: Paquet }) {
  const contenu = paquet.epreuves.ecoute
  const lecteur = useRef<HTMLAudioElement | null>(null)
  const passe = () => (examen.son ? (Date.now() - examen.son) / 1000 : 0)
  const [phase, setPhase] = useState<'attente' | 'joue' | 'fini'>(() => (examen.son && passe() >= contenu.duree ? 'fini' : 'attente'))
  const page = useRef(-1)
  const suivre = useRef(modifier)
  suivre.current = modifier

  useEffect(() => {
    const url = URL.createObjectURL(paquet.fichiers[contenu.son])
    const a = new Audio(url)
    a.preload = 'auto'
    a.onended = () => setPhase('fini')
    a.onpause = () => { if (!a.ended) setPhase('attente') }
    a.onerror = () => setPhase('attente')
    a.ontimeupdate = () => {
      if (a.muted) return
      // La page tourne avec le son, puis on reste libre d'en changer jusqu'à la suivante.
      const p = pageAuMoment(contenu, a.currentTime)
      if (p !== page.current) { page.current = p; suivre.current({ position: p }) }
    }
    lecteur.current = a
    return () => { a.onpause = null; a.onerror = null; a.ontimeupdate = null; a.pause(); URL.revokeObjectURL(url) }
  }, [paquet, contenu])

  const lancer = () => {
    const a = lecteur.current!
    const debut = passe()
    if (examen.son && debut >= contenu.duree) { setPhase('fini'); return }
    // Muet le temps d'aller au bon endroit : le début ne repasse pas.
    a.muted = debut > 0
    a.play().then(() => {
      if (!examen.son) modifier(lancerLeSon(contenu.duree, Date.now()))
      else a.currentTime = passe()
      a.muted = false
      setPhase('joue')
    }, () => setPhase('attente'))
  }
  if (phase === 'joue') return <p role="status" className="son">Écoute en cours</p>
  if (phase === 'fini') return <div className="son"><p>L’écoute est finie.</p><button type="button" data-role="action-principale" onClick={() => void rendre()}>Rendre la copie</button></div>
  return (
    <div className="son">
      <p>{examen.son ? 'Le son s’est arrêté, mais le temps passe.' : 'Mets le son, puis lance l’écoute. Elle dure jusqu’au bout, sans pause.'}</p>
      <button type="button" data-role="action-principale" onClick={lancer}>{examen.son ? 'Reprendre l’écoute' : 'Lancer l’écoute'}</button>
    </div>
  )
}
