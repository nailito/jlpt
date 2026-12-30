import { useEffect, useRef, useState, type ReactNode } from 'react'
import { autresHeures, autresPersonnes, dialogueFr, estJuste, retourDe, sansLectures, sensDe, solution, type QuestionJournee } from '../../logique/journee'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { Signaler } from '../Signaler'
import { Texte } from '../Texte'
import { Aide, Lecture, Mots, Phrase, Riche, Son } from './Ecoute'

type Props = {
  id: string
  page: number
  question: QuestionJournee
  reponse?: string[]
  valider: (rep: string[], duree: number) => Promise<void>
  suite: () => void
  suivant: string
  /** Rang de la phrase à construire, page 16. */
  objectif?: string
  corriger?: (rep: string[]) => void
  dialogue?: LeconGrammaire['dialogue']
  lire?: (i: number) => void
}
/** Sur ces pages, la question tient toute la place et sa correction prend le titre. */
export const pleine = (page: number) => page === 4 || page === 10
const cite = (fr: string) => <Texte>{'« ' + fr + ' »'}</Texte>

type Saisie = { question: QuestionJournee; page: number; saisie: string[]; changer: (rep: string[]) => void; repondre: (rep: string[]) => void }

/** Toucher un endroit de la phrase : la réponse part aussitôt. Après la réponse, la bonne particule est en couleur. */
function Pointer({ question: q, page, repondre, fini }: { question: Extract<QuestionJournee, { type: 'pointer' }>; page: number; repondre?: (rep: string[]) => void; fini?: boolean }) {
  let i = -1
  return <>{q.phrase.split(/(?<=。)/).map((phrase, n) => {
    const morceaux = phrase.split(/\[([^\]]*)\]/)
    const ligne = morceaux.map((partie, k) => {
      if (k % 2 === 0) return partie && <Mots key={k} jp={partie} />
      const rang = ++i, bon = rang === q.juste
      return <button key={k} className="mj-case" lang={partie ? 'ja' : 'fr'} disabled={fini} data-bonne={fini && bon} data-numero={!partie}
        aria-label={(partie || 'Position') + ' ' + (rang + 1)} onClick={() => repondre?.([String(rang)])}>{fini && bon ? q.cible : partie || rang + 1}</button>
    })
    const son = page === 9 ? fini && q.correction.split(/(?<=。)/)[n] : morceaux[1] && phrase.replace(/[[\]]/g, '')
    return <div key={n} className={page === 9 ? 'mj-ligne' : undefined}>
      {page === 9 && <span className="mj-numero">{n + 1}</span>}
      <div lang="ja" className="mj-jp mj-exercice">{ligne}{son && <Son jp={son} />}</div>
    </div>
  })}</>
}

function Trous({ question: q, page, saisie, changer }: Saisie & { question: Extract<QuestionJournee, { type: 'trous' }> }) {
  const [actif, choisir] = useState(0)
  function remplir(mot: string) {
    const valeurs = q.choix.map((_, i) => i === actif ? mot : saisie[i] ?? '')
    changer(valeurs)
    const vide = valeurs.indexOf('')
    if (vide !== -1) choisir(vide)
  }
  let i = -1
  const phrases = q.phrase.split(/(?<=。)/), sens = q.demande.split(/(?<=\.) /)
  return <>
    {phrases.map((phrase, n) => <div key={n}>
      <div className="mj-jp mj-exercice" lang="ja">{phrase.split(/\[([^\]]*)\]/).map((partie, k, tout) => {
        if (k % 2 === 0) return partie !== '。' && <Mots key={k} jp={partie} />
        const rang = ++i, mot = saisie[rang]
        return <span key={k} className="mj-uni"><button className="mj-trou" data-large={q.choix[rang][0].length > 1} lang={mot && mot !== 'Rien' ? 'ja' : 'fr'}
          aria-label={'Case ' + (rang + 1) + ', ' + (mot || 'vide')} aria-pressed={actif === rang} onClick={() => choisir(rang)}>{mot && mot !== 'Rien' ? mot : <small>{mot || rang + 1}</small>}</button>{tout[k + 1] === '。' && '。'}</span>
      })}</div>
      {phrases.length > 1 && <div className="mj-petit-sens">{sens[n]}</div>}
    </div>)}
    {page >= 10 && page !== 11 && page !== 12 && <Aide />}
    <div className="mj-choix">{q.choix[actif].map(mot =>
      <button key={mot} lang={mot === 'Rien' ? 'fr' : 'ja'} aria-pressed={mot === saisie[actif]} onClick={() => remplir(mot)}><span><Lecture mot={mot} /></span></button>)}</div>
  </>
}

function Composer({ question: q, page, saisie, changer }: Saisie & { question: Extract<QuestionJournee, { type: 'construire' }> }) {
  return <>
    <div className="mj-jp mj-construite" lang="ja" aria-live="polite">{saisie.length
      ? <Mots jp={saisie.join('') + (saisie.length === q.mots.length ? '。' : '')} /> : <span lang="fr">Ta phrase</span>}</div>
    <button className="mj-encore" disabled={!saisie.length} onClick={() => changer(saisie.slice(0, -1))}>{page === 4 ? 'Retirer le dernier morceau' : 'Retirer le dernier mot'}</button>
    <div className="mj-tuiles">{q.mots.map(mot => <button key={mot} disabled={saisie.includes(mot)} onClick={() => changer([...saisie, mot])}>
      <span lang="ja"><Lecture mot={mot} /></span><small>{'にをへで'.includes(mot) ? 'particule' : sensDe(page, mot)}</small></button>)}</div>
  </>
}

function decrire(q: QuestionJournee, rep: string[]) {
  if (!rep.length) return ''
  if (q.type === 'choix') return q.choix[Number(rep[0])]
  if (q.type === 'pointer') {
    const n = Number(rep[0]) + 1
    return q.phrase.indexOf('。') < q.phrase.length - 1 ? 'Phrase ' + n : 'Position ' + n
  }
  if (q.type === 'trous') {
    let i = 0
    return q.phrase.replace(/\[[^\]]+\]/g, () => {
      const mot = rep[i++]
      return mot === 'Rien' ? '' : mot
    })
  }
  return rep.join('')
}

/** « Refaire » : à la page 5 l'heure change, à la page 9 la personne. Le premier essai reste celui qui compte. */
export function Pratique(props: Props) {
  const [tour, recommencer] = useState(0)
  const [nouvelle, repondre] = useState<string[]>()
  const { page, question, corriger } = props
  const autres = !corriger ? [] : page === 5 ? autresHeures : page === 9 ? autresPersonnes : []
  const rang = autres.length ? tour % (autres.length + 1) : 0
  const q = rang ? autres[rang - 1] : question
  const rep = tour ? nouvelle : props.reponse
  const valider = async (saisie: string[]) => {
    repondre(saisie)
    // À la page 9, la bonne réponse change de place d'une série à l'autre.
    if (page !== 9) corriger?.(saisie)
    else if (estJuste(q, saisie) && question.type === 'pointer') corriger?.([String(question.juste)])
  }
  const refaire = !rep || !corriger ? '' : page === 5 ? 'Essayer avec une autre heure' : page === 9 ? 'Essayer une autre série'
    : [2, 3, 7].includes(page) ? 'Refaire l’exercice' : estJuste(q, rep) ? '' : 'Réessayer'
  return <Tentative key={tour} {...props} id={rang ? props.id + 'b' + (rang - 1) : props.id} question={q} reponse={rep} valider={tour ? valider : props.valider}
    encore={refaire && <button className="mj-encore" onClick={() => { repondre(undefined); recommencer(tour + 1) }}>{refaire}</button>} />
}

function Tentative({ id, page, question: q, reponse, valider, suite, suivant, encore, objectif, dialogue, lire }: Props & { encore: ReactNode }) {
  const [saisie, changer] = useState<string[]>([])
  const [enCours, attendre] = useState(false)
  const [erreur, echec] = useState(false)
  const [debut] = useState(Date.now)
  const verrou = useRef(false), aRepondu = useRef(false)
  const correction = useRef<HTMLDivElement>(null)
  useEffect(() => { if (reponse && aRepondu.current) correction.current?.focus({ preventScroll: true }) }, [reponse])
  async function repondre(rep: string[]) {
    if (verrou.current) return
    verrou.current = aRepondu.current = true
    attendre(true)
    try { await valider(rep, Date.now() - debut) }
    catch { echec(true); verrou.current = false; attendre(false) }
  }
  const regle = page < 10 && page !== 4 || page === 11
  if (!reponse) {
    const champ = { page, saisie, changer, repondre }
    const complet = q.type === 'trous' ? q.choix.every((_, i) => saisie[i]) : page === 4 ? saisie.length === 3 : saisie.length > 0
    const phrase = q.type === 'choix' && q.phrase && <><Phrase jp={q.phrase} /><Aide /></>
    return <fieldset className="mj-pratique" disabled={enCours}>
      {q.type === 'choix' ? <>
        {page === 10 && <p className="mj-indication">{q.demande}</p>}
        {(page === 4 || page === 10) && phrase}
        {page !== 10 && <p className={page === 4 ? 'mj-demande' : 'mj-cible'}><Texte>{q.demande}</Texte></p>}
        {page > 10 && phrase}
        {q.choix.map((texte, i) => <button key={texte} className="mj-reponse" onClick={() => void repondre([String(i)])}><Texte>{texte}</Texte></button>)}
      </> : q.type === 'pointer' ? <>
        {[2, 4, 7].includes(page) && <p className={page === 4 ? 'mj-demande' : undefined}>{cite(q.traduction!)}</p>}
        {page !== 4 && <p><Riche>{q.demande}</Riche></p>}
        <Pointer question={q} page={page} repondre={rep => void repondre(rep)} />
        {page === 4 && <><Aide /><p>{q.demande}</p></>}
      </> : q.type === 'trous' ? <>
        {page === 10 && <p className="mj-indication">{q.consigne}</p>}
        {page !== 11 && <p className={page === 10 ? 'mj-cible' : undefined}>{cite(q.demande)}</p>}
        {page !== 10 && <p className={page === 11 ? undefined : 'mj-note'}><Texte>{q.consigne!}</Texte></p>}
        <Trous question={q} {...champ} />
      </> : <>
        {objectif && <p className="mj-note">{objectif}</p>}
        <p className={page === 4 ? 'mj-demande' : 'mj-cible'}>{cite(q.demande)}</p>
        <p>{page === 4 ? 'Touche les morceaux dans le bon ordre.' : 'Remets les mots en ordre. Laisse les particules inutiles de côté.'}</p>
        <Composer question={q} {...champ} />
      </>}
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
      {(q.type === 'trous' || q.type === 'construire') && <button className="mj-aller" disabled={!complet} onClick={() => void repondre(saisie)}>Vérifier</button>}
      <button className="mj-passer" onClick={() => void repondre([])}>Je ne sais pas</button>
    </fieldset>
  }
  const juste = estJuste(q, reponse)
  const jp = solution(q, reponse)
  const choisi = decrire(q, reponse)
  const attendu = q.type === 'choix' ? q.choix[q.juste] : q.type === 'pointer' ? decrire(q, [String(q.juste)]) : jp
  const { titre = juste ? 'Bonne réponse' : page >= 12 && !reponse.length ? 'La réponse expliquée' : 'La bonne réponse', notes } = retourDe(q, reponse)
  const fr = q.traduction ?? q.demande, sens = fr.split(/(?<=\.) /)
  const preuve = q.type === 'choix' ? q.preuve : undefined
  return <section className="mj-pratique">
    {regle ? <>
      {page !== 3 && page !== 9 && page !== 11 && <p>{cite(q.traduction ?? q.demande)}</p>}
      {(page === 3 || page === 7) && <p><Riche>{q.demande}</Riche></p>}
      {page === 9 && <p>Après correction</p>}
      {page === 11 && <p>Les deux phrases complètes</p>}
      {q.type === 'pointer' && (page === 3 || page === 9) ? <Pointer question={q} page={page} fini />
        : jp.split(/(?<=。)/).map((phrase, i, tout) => <div key={phrase}><Phrase jp={phrase} />{tout.length > 1 && <div className="mj-petit-sens">{sens[i]}</div>}</div>)}
      <div ref={correction} tabIndex={-1} role="status" className="mj-resultat" data-juste={juste}>
        {page < 4 ? <p><b><Texte>{titre}</Texte></b> <Texte>{notes[0]}</Texte></p>
          : <><b><Texte>{titre}</Texte></b>{notes.map(n => <p key={n}><Texte>{n}</Texte></p>)}</>}
      </div>
    </> : pleine(page) ? <>
      <Phrase jp={jp} />
      <div className="mj-sens"><Texte>{fr}</Texte></div>
      <div ref={correction} tabIndex={-1} role="status" className="mj-resultat mj-separe" data-juste={juste}><Texte>{notes[0]}</Texte></div>
    </> : <div ref={correction} tabIndex={-1} role="status" className="mj-resultat" data-juste={juste}>
      <h2>{titre}</h2>
      {!juste && choisi && <p className="mj-note"><Texte>{'Tu as répondu « ' + choisi.replace('。', '') + ' ».'}</Texte></p>}
      {preuve !== undefined && dialogue ? <div className="mj-preuve">
        <b>{attendu}</b>
        <div lang="ja" className="mj-jp"><Mots jp={sansLectures(dialogue[preuve].jp)} /></div>
        <div className="mj-note"><Texte>{dialogueFr[preuve]}</Texte></div>
        <button className="mj-encore" onClick={() => lire?.(preuve)}>Réécouter la réplique</button>
      </div> : <>
        <Phrase jp={jp} />
        <p className="mj-sens"><Texte>{fr}</Texte></p>
        {q.type === 'choix' && <p><b>{attendu}</b></p>}
      </>}
      <p><Texte>{notes[0]}</Texte></p>
    </div>}
    <button className="mj-aller" onClick={suite}><Texte>{suivant}</Texte></button>
    {encore}
    <div className="mj-signaler"><Signaler cle={'g5-1:' + id + ' ' + q.demande.replaceAll('*', '')} choisi={choisi} choix={[attendu, ...(q.type === 'choix' ? q.choix.filter(v => v !== attendu) : [])]} /></div>
  </section>
}
