import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { aIntrus, autresHeures, autresPersonnes, dialogueFr, estJuste, normaliserVerbe, retourDe, sansLectures, solution, type QuestionJournee, type Reponses, type resultats } from '../../logique/journee'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { separerTraduction } from '../../logique/correction-mot'
import { jugeable, saisieFinie } from '../../logique/production'
import { AideSaisie, ChampJaponais } from '../ChampJaponais'
import { LaRegle } from '../CorrectionRegle'
import { AutresPhrases, Partie, PhraseDite } from '../PartiesCorrection'
import { Signaler } from '../Signaler'
import { Texte } from '../Texte'
import { useGrammaire } from '../useLecons'
import { Aide, AvantReponse, Lecture, Mots, Phrase, Riche, Son, useParcours, type Etat } from './Ecoute'

type Props = {
  id: string
  page: number
  regle: string | null
  question: QuestionJournee
  reponse?: string[]
  valider: (rep: string[], duree: number) => Promise<void>
  suite: () => void
  suivant: string
  /** Rang de la phrase à construire, page 16. */
  objectif?: string
  /** `variante` : une question pas encore vue. */
  corriger?: (rep: string[], variante: boolean) => void
  /** La réponse mène aussitôt à la question suivante : le corrigé vient après la dernière. */
  enchaine?: boolean
  dialogue?: LeconGrammaire['dialogue']
  lire?: (i: number) => void
}
/** Une situation qui cite déjà une phrase garde ses propres guillemets. */
const cite = (fr: string) => <Texte>{fr.includes('«') ? fr : '« ' + fr + ' »'}</Texte>

type Saisie = { question: QuestionJournee; page: number; saisie: string[]; changer: (rep: string[]) => void; repondre: (rep: string[]) => void }

/** Toucher un endroit de la phrase : la réponse part aussitôt. Ensuite, le bon endroit est en vert et l'erreur en rouge. */
function Pointer({ question: q, page, repondre, reponse }: { question: Extract<QuestionJournee, { type: 'pointer' }>; page: number; repondre?: (rep: string[]) => void; reponse?: string[] }) {
  let i = -1
  const fini = !!reponse
  return <>{q.phrase.split(/(?<=。)/).map((phrase, n) => {
    const morceaux = phrase.split(/\[([^\]]*)\]/)
    const ligne = morceaux.map((partie, k) => {
      if (k % 2 === 0) return partie && <Mots key={k} jp={partie} couleur={!fini} />
      const rang = ++i, etat = !fini ? undefined : rang === q.juste ? 'juste' : reponse[0] === String(rang) ? 'faux' : undefined
      if (fini && !etat && !partie) return null
      const mot = etat === 'juste' ? q.cible : partie || (etat ? q.cible : '')
      return <button key={k} className="mj-case" lang={mot ? 'ja' : 'fr'} disabled={fini} data-etat={etat} data-numero={!mot}
        aria-label={(mot || 'Position') + ' ' + (rang + 1) + (etat ? etat === 'juste' ? ', bonne réponse' : ', ta réponse' : '')} onClick={() => repondre?.([String(rang)])}>{mot || rang + 1}</button>
    })
    const son = fini ? q.correction.split(/(?<=。)/)[n] : page !== 9 && morceaux[1] && phrase.replace(/[[\]]/g, '')
    return <div key={n} className={page === 9 ? 'mj-ligne' : undefined}>
      {page === 9 && <span className="mj-numero">{n + 1}</span>}
      <div lang="ja" className="mj-jp mj-exercice">{ligne}{son && <Son jp={son} />}</div>
    </div>
  })}</>
}

function Trous({ question: q, page, saisie, changer }: Saisie & { question: Extract<QuestionJournee, { type: 'trous' }> }) {
  const { pilote } = useParcours()
  const [actif, choisir] = useState(0)
  function remplir(mot: string) {
    const valeurs = q.choix.map((_, i) => i === actif ? mot : saisie[i] ?? '')
    changer(valeurs)
    const vide = valeurs.indexOf('')
    if (vide !== -1) choisir(vide)
  }
  // Toucher une case remplie la vide, prête pour un autre mot.
  function vider(rang: number) {
    choisir(rang)
    if (saisie[rang]) changer(q.choix.map((_, i) => i === rang ? '' : saisie[i] ?? ''))
  }
  let i = -1
  const phrases = q.phrase.split(/(?<=。)/), sens = q.demande.split(/(?<=\.) /)
  return <>
    {phrases.map((phrase, n) => <div key={n}>
      <div className="mj-jp mj-exercice" lang="ja">{phrase.split(/\[([^\]]*)\]/).map((partie, k, tout) => {
        if (k % 2 === 0) return partie !== '。' && <Mots key={k} jp={partie} couleur={!pilote} />
        const rang = ++i, mot = saisie[rang]
        return <span key={k} className="mj-uni"><button className="mj-trou" data-large={q.choix[rang][0].length > 1} lang={mot && mot !== 'Rien' ? 'ja' : 'fr'}
          aria-label={'Case ' + (rang + 1) + ', ' + (mot || 'vide')} aria-pressed={actif === rang} onClick={() => vider(rang)}>{mot && mot !== 'Rien' ? mot : <small>{mot || rang + 1}</small>}</button>{tout[k + 1] === '。' && '。'}</span>
      })}</div>
      {phrases.length > 1 && <div className="mj-petit-sens">{sens[n]}</div>}
    </div>)}
    {(pilote || (page >= 10 && page !== 11 && page !== 12)) && <Aide />}
    <div className="mj-choix">{q.choix[actif].map(mot =>
      <button key={mot} lang={mot === 'Rien' ? 'fr' : 'ja'} aria-pressed={mot === saisie[actif]} onClick={() => remplir(mot)}><span><Lecture mot={mot} /></span></button>)}</div>
  </>
}

function Ecrire({ question: q, saisie, changer, verifier, illisible }: Omit<Saisie, 'repondre'> & { question: Extract<QuestionJournee, { type: 'ecrire' }>; verifier: () => void; illisible: boolean }) {
  const [avant, apres] = q.phrase.split(/\[[^\]]+\]/)
  const id = useId()
  const valeur = saisie[0] ?? ''
  return <>
    <p className="mj-cible">{cite(q.demande)}</p>
    <p><Riche>{q.consigne}</Riche></p>
    <div className="mj-jp mj-exercice" lang="ja">
      <Mots jp={avant} couleur={false} />
      <ChampJaponais id={id} valeur={valeur} changer={v => changer([v])} valider={verifier} illisible={illisible}>{apres === '。' && '。'}</ChampJaponais>
      {apres !== '。' && <Mots jp={apres} couleur={false} />}
    </div>
    <AideSaisie id={id} valeur={valeur} illisible={illisible} />
  </>
}

/** Toucher un mot le pose dans la phrase, le toucher encore l'enlève. */
function Composer({ question: q, page, saisie, changer }: Saisie & { question: Extract<QuestionJournee, { type: 'construire' }> }) {
  const { pilote, sensDe } = useParcours()
  return <>
    <div className="mj-jp mj-construite" lang="ja" aria-live="polite">{saisie.length
      ? saisie.map(mot => <button key={mot} aria-label={'Enlever ' + mot} onClick={() => changer(saisie.filter(m => m !== mot))}><span><Lecture mot={mot} /></span></button>)
      : <span lang="fr">Ta phrase</span>}</div>
    <div className="mj-tuiles">{q.mots.map(mot => <button key={mot} disabled={saisie.includes(mot)} onClick={() => changer([...saisie, mot])}>
      <span lang="ja"><Lecture mot={mot} /></span>
      {!pilote && <small>{'にをへで'.includes(mot) ? 'particule' : sensDe(page, mot)}</small>}</button>)}</div>
  </>
}

const Signe = ({ etat }: { etat: Etat }) => <svg className="mj-signe" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
  <path d={etat === 'juste' ? 'M2.5 8.5l3.6 3.7 7.4-8' : 'M3.5 3.5l9 9M12.5 3.5l-9 9'} /></svg>
const Etiquette = ({ etat }: { etat: Etat }) => <small className="mj-etiquette" data-etat={etat}><Signe etat={etat} />{etat === 'juste' ? 'Bonne réponse' : 'Ta réponse'}</small>

/** La phrase remplie par la personne, ou la bonne. Seul ce qu'elle devait trouver est en couleur. */
function Corrigee({ question: q, reponse, bonne }: { question: Extract<QuestionJournee, { type: 'trous' | 'construire' }>; reponse: string[]; bonne?: boolean }) {
  const { pilote } = useParcours()
  const jp = solution(q, reponse)
  if (q.type === 'construire') return bonne
    ? <>{jp.split(/(?<=。)/).map((partie, i) => <div key={i} lang="ja" className="mj-jp"><Mots jp={partie} etat="juste" /><Son jp={partie} /></div>)}</>
    : <div lang="ja" className="mj-jp">{reponse.map(mot => <Mots key={mot} jp={mot} etat="faux" />)}</div>
  let i = -1
  const phrases = q.phrase.split(/(?<=。)/), sens = q.demande.split(/(?<=\.) /), sons = jp.split(/(?<=。)/)
  // Dans le corrigé, les mots qui entourent une case peuvent former un seul groupe avec elle.
  if (bonne && pilote && !q.phrase.includes('Rien')) return <>{phrases.map((phrase, n) => {
    const parties = phrase.split(/\[([^\]]*)\]/).map((partie, k) => {
      if (k % 2 === 0) return partie
      const options = partie.split('/'), mot = reponse[++i]
      return options.includes(mot) ? mot : options[0]
    })
    return <div key={n}>
      <div lang="ja" className="mj-jp"><Mots jp={parties} couleur={false} /><Son jp={sons[n]} /></div>
      {phrases.length > 1 && <div className="mj-petit-sens">{sens[n]}</div>}
    </div>
  })}</>
  return <>{phrases.map((phrase, n) => <div key={n}>
    <div lang="ja" className="mj-jp">{phrase.split(/\[([^\]]*)\]/).map((partie, k, tout) => {
      if (k % 2 === 0) return partie !== '。' && <Mots key={k} jp={partie} couleur={false} />
      const bons = partie.split('/'), ok = bons.includes(reponse[++i]), mot = ok || !bonne ? reponse[i] : bons[0]
      return <span key={k} className="mj-uni">{mot !== 'Rien' ? <Mots jp={mot} etat={ok || bonne ? 'juste' : 'faux'} />
        : ok || bonne ? '、' : <small className="mj-rien" lang="fr" data-etat="faux">rien</small>}{tout[k + 1] === '。' && '。'}</span>
    })}{bonne && <Son jp={sons[n]} />}</div>
    {bonne && phrases.length > 1 && <div className="mj-petit-sens">{sens[n]}</div>}
  </div>)}</>
}

const affichage = (q: Extract<QuestionJournee, { type: 'choix' }>) => q.ordre ?? q.choix.map((_, i) => i)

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
  const { question, corriger } = props
  const page = useParcours().pilote ? undefined : props.page
  const autres = !corriger ? [] : page === 5 ? autresHeures : page === 9 ? autresPersonnes : []
  const rang = autres.length ? tour % (autres.length + 1) : 0
  const q = rang ? autres[rang - 1] : question
  const rep = tour ? nouvelle : props.reponse
  const valider = async (saisie: string[]) => {
    repondre(saisie)
    const inedite = tour > 0 && tour <= autres.length
    // À la page 9, la bonne réponse change de place d'une série à l'autre.
    if (page !== 9) corriger?.(saisie, inedite)
    else if (estJuste(q, saisie) && question.type === 'pointer') corriger?.([String(question.juste)], inedite)
  }
  const refaire = !rep || !corriger ? '' : page === 5 ? 'Essayer avec une autre heure' : page === 9 ? 'Essayer une autre série'
    : page && [2, 3, 7].includes(page) ? 'Refaire l’exercice' : estJuste(q, rep) ? '' : 'Réessayer'
  return <Tentative key={tour} {...props} id={rang ? props.id + 'b' + (rang - 1) : props.id} question={q} reponse={rep} valider={tour ? valider : props.valider}
    encore={refaire && <button className="mj-encore" onClick={() => { repondre(undefined); recommencer(tour + 1) }}>{refaire}</button>} />
}

function Tentative({ id, page, regle, question: q, reponse, valider, suite, suivant, encore, objectif, enchaine, dialogue, lire }: Props & { encore: ReactNode }) {
  const { pilote } = useParcours()
  const modele = pilote ? undefined : page
  const [saisie, saisir] = useState<string[]>([])
  const [illisible, signaler] = useState(false)
  const changer = (rep: string[]) => { saisir(rep); signaler(false) }
  const [enCours, attendre] = useState(false)
  const [erreur, echec] = useState(false)
  const [debut] = useState(Date.now)
  const verrou = useRef(false), aRepondu = useRef(false)
  const correction = useRef<HTMLDivElement>(null)
  useEffect(() => { if (reponse && aRepondu.current) correction.current?.focus({ preventScroll: true }) }, [reponse])
  async function repondre(rep: string[]) {
    // Un double appui ne doit pas répondre aussi à la question qui vient de s'afficher.
    if (verrou.current || (enchaine && Date.now() - debut < 500)) return
    verrou.current = aRepondu.current = true
    attendre(true)
    try { await valider(rep, Date.now() - debut) }
    catch { echec(true); verrou.current = false; attendre(false) }
  }
  /** Une lettre restée latine est une faute de frappe : elle se corrige avant d'être jugée. */
  function verifier() {
    if (q.type !== 'ecrire') return void repondre(saisie)
    const ecrit = saisie[0] ?? ''
    if (!normaliserVerbe(ecrit)) return
    if (jugeable(ecrit)) void repondre([saisieFinie(ecrit)])
    else signaler(true)
  }
  if (!reponse) {
    const champ = { page, saisie, changer, repondre }
    const complet = q.type === 'ecrire' ? !!normaliserVerbe(saisie[0] ?? '') : q.type === 'trous' ? q.choix.every((_, i) => saisie[i]) : modele === 4 ? saisie.length === 3 : saisie.length > 0
    const phrase = q.type === 'choix' && q.phrase && <><Phrase jp={q.phrase} couleur={!pilote} /><Aide /></>
    return <AvantReponse value={true}><fieldset className="mj-pratique" disabled={enCours}>
      {q.type === 'choix' ? <>
        {modele === 10 && <p className="mj-indication">{q.demande}</p>}
        {(modele === 4 || modele === 10) && phrase}
        {modele !== 10 && <p className={modele === 4 ? 'mj-demande' : 'mj-cible'}><Texte>{q.demande}</Texte></p>}
        {(pilote || page > 10) && phrase}
        {affichage(q).map(i => <button key={i} className="mj-reponse" onClick={() => void repondre([String(i)])}><Texte>{q.choix[i]}</Texte></button>)}
      </> : q.type === 'pointer' ? <>
        {(pilote || [2, 4, 7].includes(page)) && <p className={modele === 4 ? 'mj-demande' : undefined}>{cite(q.traduction!)}</p>}
        {modele !== 4 && <p><Riche>{q.demande}</Riche></p>}
        <Pointer question={q} page={page} repondre={rep => void repondre(rep)} />
        {modele === 4 && <><Aide /><p>{q.demande}</p></>}
      </> : q.type === 'ecrire' ? <Ecrire question={q} {...champ} verifier={verifier} illisible={illisible} /> : q.type === 'trous' ? <>
        {modele === 10 && <p className="mj-indication">{q.consigne}</p>}
        {modele !== 11 && <p className={modele === 10 ? 'mj-cible' : undefined}>{cite(q.demande)}</p>}
        {modele !== 10 && <p className={modele === 11 ? undefined : 'mj-note'}><Texte>{q.consigne!}</Texte></p>}
        <Trous question={q} {...champ} />
      </> : <>
        {objectif && <p className="mj-note">{objectif}</p>}
        <p className={modele === 4 ? 'mj-demande' : 'mj-cible'}>{cite(q.demande)}</p>
        <p>{pilote && aIntrus(q) ? 'Touche les morceaux dans le bon ordre. Laisse de côté ce qui ne convient pas.' : pilote || modele === 4 ? 'Touche les morceaux dans le bon ordre.' : 'Remets les mots en ordre. Laisse les particules inutiles de côté.'}</p>
        <Composer question={q} {...champ} />
      </>}
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
      {(q.type === 'trous' || q.type === 'construire' || q.type === 'ecrire') && <button className="mj-aller" disabled={!complet} onClick={verifier}>Vérifier</button>}
      <button className="mj-passer" onClick={() => void repondre([])}>Je ne sais pas</button>
      {enchaine && <p className="mj-note mj-centre">Les corrigés arrivent après la dernière question.</p>}
    </fieldset></AvantReponse>
  }
  return <section className="mj-pratique">
    {q.type === 'choix' ? <>
      <p className="mj-cible"><Texte>{q.demande}</Texte></p>
      {q.phrase && <><Phrase jp={q.phrase} couleur={false} /><p className="mj-sens"><Texte>{q.traduction!}</Texte></p></>}
    </> : q.type === 'pointer' ? <>
      {(pilote || [2, 4, 7].includes(page)) && <p>{cite(q.traduction!)}</p>}
      {modele !== 4 && <p><Riche>{q.demande}</Riche></p>}
    </> : modele !== 11 && <p className={!pilote && page < 10 ? undefined : 'mj-cible'}>{cite(q.demande)}</p>}
    <div ref={correction} tabIndex={-1} role="status" className="mj-resultat" data-juste={estJuste(q, reponse)}>
      <Correction page={page} regle={regle} question={q} reponse={reponse} dialogue={dialogue} lire={lire} />
    </div>
    <button className="mj-aller" onClick={suite}><Texte>{suivant}</Texte></button>
    {encore}
    <Signalement id={id} question={q} reponse={reponse} />
  </section>
}

type Corrige = Pick<Props, 'question' | 'dialogue' | 'lire'> & { reponse: string[]; /** La règle travaillée. Une question d'écoute peut n'en avoir aucune. */ regle: string | null }

/** Chaque choix d'une question de phrases, avec sa traduction et ce qui va ou non. Rien pour un choix qui n'est pas une phrase japonaise traduite. */
function phrasesExpliquees(q: QuestionJournee) {
  if (q.type !== 'choix') return
  const phrases = q.choix.map((jp, i) => ({ jp, ...separerTraduction(i === q.juste ? q.pourquoi : retourDe(q, [String(i)]).notes[0]) }))
  return phrases.every(p => p.traduction) && /[ぁ-ん]/.test(q.choix[0]) ? phrases : undefined
}

/** Le verdict, puis les mêmes parties que les autres corrections : la réponse donnée, la bonne, la règle et pourquoi. */
function Correction({ page, question: q, reponse, dialogue, lire, regle: id }: Corrige & { page: number }) {
  const { pilote } = useParcours()
  const { contenu } = useGrammaire()
  const juste = estJuste(q, reponse)
  const rate = !juste && reponse.length > 0
  const { titre, notes } = retourDe(q, q.type === 'ecrire' ? reponse.map(normaliserVerbe) : reponse)
  // Quand la dernière note explique la bonne réponse, celles d'avant parlent de l'erreur commise.
  // Dans une phrase à trous, les notes peuvent ne parler que des cases fausses : la phrase entière s'explique ensuite.
  const seuleErreur = rate && q.type === 'trous' && !titre && !notes.some(n => n.includes(q.pourquoi))
  const erreurs = seuleErreur ? notes : notes.at(-1) === q.pourquoi ? notes.slice(0, -1) : []
  const pourquoi = seuleErreur ? [q.pourquoi] : notes.slice(erreurs.length)
  const preuve = q.type === 'choix' ? q.preuve : undefined
  const phrases = phrasesExpliquees(q)
  const nuance = !juste && id && q.type !== 'choix' && q.type !== 'pointer' && contenu?.regles[id]?.nuance
  const surErreur = erreurs.map(n => <p key={n}><Texte>{n}</Texte></p>)
  return <>
    <p className="mj-verdict" data-etat={juste ? 'juste' : reponse.length ? 'faux' : undefined}>
      {(juste || reponse.length > 0) && <Signe etat={juste ? 'juste' : 'faux'} />}{juste ? 'Bonne réponse' : reponse.length ? 'Mauvaise réponse' : 'Voici la réponse'}</p>
    {q.type === 'choix' && !phrases && <ul className="mj-choisis">{affichage(q).map(i => {
      const texte = q.choix[i], etat = i === q.juste ? 'juste' : reponse[0] === String(i) ? 'faux' : undefined
      return <li key={texte} data-etat={etat}>{etat && <Signe etat={etat} />}<span><Texte>{texte}</Texte></span>
        {etat && !juste && <small>{etat === 'juste' ? 'Bonne réponse' : 'Ta réponse'}</small>}</li>
    })}</ul>}
    {q.type === 'pointer' && <>
      <Pointer question={q} page={page} reponse={reponse} />
      {rate && <div className="mj-legende"><Etiquette etat="faux" /><Etiquette etat="juste" /></div>}
    </>}
    <div className="details-correction correction-en-parties">
      {phrases ? <>
        {rate && <PhraseDite titre="Ta réponse" {...phrases[Number(reponse[0])]} />}
        <PhraseDite titre="La bonne réponse" {...phrases[(q as { juste: number }).juste]} />
      </> : q.type === 'ecrire' ? <>
        {rate && <Partie titre="Ta réponse"><strong className="mj-verbe" lang="ja" data-etat="faux">{reponse[0]}</strong>{surErreur}</Partie>}
        <Partie titre="La bonne réponse"><Phrase jp={solution(q)} couleur={false} /></Partie>
      </> : q.type === 'trous' || q.type === 'construire' ? <>
        {rate && <Partie titre="Ta réponse"><Corrigee question={q} reponse={reponse} />{surErreur}</Partie>}
        <Partie titre="La bonne réponse"><Corrigee question={q} reponse={reponse} bonne /></Partie>
      </> : surErreur.length > 0 && <Partie titre="Ta réponse">{surErreur}</Partie>}
      {preuve !== undefined && dialogue && <Partie titre="Dans le dialogue"><div className="mj-preuve">
        <div lang="ja" className="mj-jp"><Mots jp={sansLectures(dialogue[preuve].jp)} couleur={false} /></div>
        <div className="mj-note"><Texte>{pilote ? dialogue[preuve].fr : dialogueFr[preuve]}</Texte></div>
        <button className="mj-encore" onClick={() => lire?.(preuve)}>Réécouter la réplique</button>
      </div></Partie>}
      {id && <LaRegle id={id} sansConstruction />}
      {!phrases && <Partie titre="Pourquoi">
        {titre && <p><b><Texte>{titre}</Texte></b></p>}
        {pourquoi.map(n => <p key={n}><Texte>{n}</Texte></p>)}
      </Partie>}
      {nuance && <Partie titre="Ne confonds pas"><p><Texte>{nuance}</Texte></p></Partie>}
      {phrases && !juste && <AutresPhrases phrases={affichage(q as Extract<QuestionJournee, { type: 'choix' }>).filter(i => i !== (q as { juste: number }).juste && String(i) !== reponse[0]).map(i => phrases[i])} />}
    </div>
  </>
}

function Signalement({ id, question: q, reponse }: { id: string; question: QuestionJournee; reponse: string[] }) {
  const { pilote } = useParcours()
  const attendu = q.type === 'choix' ? q.choix[q.juste] : q.type === 'pointer' ? decrire(q, [String(q.juste)]) : solution(q, reponse)
  return <div className="mj-signaler"><Signaler cle={(pilote?.id ?? 'g5-1') + ':' + id + ' ' + q.demande.replaceAll('*', '')} choisi={decrire(q, reponse)} choix={[attendu, ...(q.type === 'choix' ? q.choix.filter(v => v !== attendu) : [])]} /></div>
}

type Lignes = ReturnType<typeof resultats>

/** Les corrigés d'écoute, tous ensemble. Ceux des questions ratées sont déjà ouverts. */
export function Corriges({ page, lignes, reponses, statut, dialogue, lire }: Pick<Props, 'page' | 'dialogue' | 'lire'> & {
  lignes: Lignes; reponses: Reponses; statut: (x: Lignes[number]) => string
}) {
  const un = (id: string, regle: string | null, question: QuestionJournee) => reponses[id] && <>
    <div className="mj-resultat" data-juste={estJuste(question, reponses[id])}>
      <Correction page={page} regle={regle} question={question} reponse={reponses[id]} dialogue={dialogue} lire={lire} />
    </div>
    <Signalement id={id} question={question} reponse={reponses[id]} />
  </>
  return <div className="mj-lignes">{lignes.map(x => <details key={x.id} className="mj-corrige" open={!x.juste}>
    <summary><Texte>{x.question.demande}</Texte><b data-acquis={x.corrige ? undefined : x.acquis}>{statut(x)}</b></summary>
    {un(x.id, x.regle, x.question)}
    {x.reprise && reponses[x.id + 'r'] && <>
      <p className="mj-note">Nouvel essai</p>
      <p className="mj-cible"><Texte>{x.reprise.demande}</Texte></p>
      {un(x.id + 'r', x.regle, x.reprise)}
    </>}
  </details>)}</div>
}
