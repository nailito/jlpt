import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { autresPersonnes, estJuste, indiceErreur, lexique, solution, type QuestionJournee } from '../../logique/journee'
import { Signaler } from '../Signaler'
import { Texte } from '../Texte'
import { Lecture, Mots, Phrase } from './Ecoute'

type Props = {
  id: string
  question: QuestionJournee
  reponse?: string[]
  valider: (rep: string[], duree: number) => Promise<void>
  suite: () => void
  suivant: string
  corriger?: (rep: string[]) => void
}

function Trous({ question: q, saisie, changer }: {
  question: Extract<QuestionJournee, { type: 'trous' | 'pointer' }>
  saisie: string[]
  changer: (rep: string[]) => void
}) {
  const [actif, choisir] = useState(0)
  function remplir(mot: string) {
    if (q.type !== 'trous') return
    const valeurs = q.choix.map((_, i) => i === actif ? mot : saisie[i] ?? '')
    changer(valeurs)
    const prochain = valeurs.indexOf('')
    if (prochain !== -1) choisir(prochain)
  }
  return <>
    <div className="mj-jp mj-trous" lang="ja">
      {q.phrase.split(/\[([^\]]*)\]/).map((partie, index, parties) => {
        if (index % 2 === 0) return <Fragment key={index}>{partie.split(/(?<=。)/).map((texte, n) =>
          <Fragment key={n}>{n > 0 && <br />}{texte !== '。' && <Mots jp={texte} accent={false} />}</Fragment>)}</Fragment>
        const point = parties[index + 1] === '。' && '。'
        const i = (index - 1) / 2
        if (q.type === 'pointer') return <button key={index} className="mj-case" aria-label={(partie || 'Position') + ' ' + (i + 1)}
          aria-pressed={saisie[0] === String(i)} onClick={() => changer([String(i)])}>{partie || (saisie[0] === String(i) ? q.cible : i + 1)}</button>
        return <span key={index} className="mj-uni"><button className="mj-case" aria-label={'Case ' + (i + 1) + ', ' + (saisie[i] || 'vide')}
          aria-pressed={actif === i} onClick={() => choisir(i)}>{saisie[i] === 'Rien' ? '∅' : saisie[i] || i + 1}</button>{point}</span>
      })}
    </div>
    {q.type === 'trous' && <>
      <p className="compteur">Case {actif + 1} sur {q.choix.length} · Touche une case pour la modifier.</p>
      <div className="mj-options">{q.choix[actif].map(mot =>
        <button key={mot} aria-pressed={mot === saisie[actif]} onClick={() => remplir(mot)}>
          <span lang={mot === 'Rien' ? 'fr' : 'ja'}><Lecture mot={mot} /></span>
        </button>)}</div>
    </>}
  </>
}

function Composer({ mots, saisie, changer }: { mots: string[]; saisie: string[]; changer: (r: string[]) => void }) {
  return <>
    <p className="compteur">Forme la phrase dans l’ordre. Certains mots sont en trop.</p>
    <div className="mj-compose">
      <span className="mj-jp" lang="ja">{saisie.map(mot => <Fragment key={mot}><Lecture mot={mot} /></Fragment>)}{saisie.length ? '。' : '…'}</span>
      <button disabled={!saisie.length} onClick={() => changer(saisie.slice(0, -1))}>Annuler</button>
    </div>
    <div className="mj-options">{mots.map(mot => (
      <button key={mot} disabled={saisie.includes(mot)} onClick={() => changer([...saisie, mot])}>
        <span lang="ja"><Lecture mot={mot} /></span>
        {mot.length > 1 && <small>{lexique[mot][1]}</small>}
      </button>
    ))}</div>
  </>
}

function decrire(q: QuestionJournee, rep: string[]) {
  if (!rep.length) return ''
  if (q.type === 'choix') return q.choix[Number(rep[0])]
  if (q.type === 'pointer') {
    const n = Number(rep[0]) + 1
    return q.phrase.includes('。') && q.phrase.indexOf('。') < q.phrase.length - 1 ? 'Phrase ' + n : 'Position ' + n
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

export function Pratique(props: Props) {
  const [tour, recommencer] = useState(0)
  const [nouvelle, repondre] = useState<string[]>()
  const bonus = props.id === '9.0' && !!props.corriger
  const variante = tour && bonus ? (tour - 1) % autresPersonnes.length : -1
  const q = variante >= 0 ? autresPersonnes[variante] : props.question
  const rep = tour ? nouvelle : props.reponse
  const valider = async (saisie: string[]) => {
    repondre(saisie)
    if (!bonus) props.corriger?.(saisie)
  }
  return <>
    <Tentative key={tour} {...props} id={variante >= 0 ? props.id + 'b' + variante : props.id}
      question={q} reponse={rep} valider={tour ? valider : props.valider} />
    {rep && props.corriger && (bonus || !estJuste(q, rep)) &&
      <button onClick={() => { repondre(undefined); recommencer(tour + 1) }}>{bonus ? 'Essayer une autre série' : 'Réessayer'}</button>}
  </>
}

function Tentative({ id, question: q, reponse, valider, suite, suivant }: Props) {
  const [saisie, changer] = useState<string[]>([])
  const [enCours, attendre] = useState(false)
  const [erreur, echec] = useState(false)
  const [debut] = useState(Date.now)
  const verrou = useRef(false)
  const correction = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reponse) correction.current?.focus()
  }, [reponse])
  const complet = q.type === 'trous' ? q.choix.every((_, i) => saisie[i]) : saisie.length > 0
  async function envoyer(rep: string[]) {
    if (verrou.current) return
    verrou.current = true
    attendre(true)
    try { await valider(rep, Date.now() - debut) }
    catch { echec(true); verrou.current = false; attendre(false) }
  }
  const demande = <h2><Texte>{q.demande}</Texte></h2>
  if (!reponse) return <section className="mj-pratique">
    {demande}
    {q.type === 'choix' ? <>
      {q.phrase && <Phrase jp={q.phrase} />}
      <div className="mj-choix">{q.choix.map((texte, i) =>
        <button key={texte} aria-pressed={saisie[0] === String(i)} onClick={() => changer([String(i)])}><Texte>{texte}</Texte></button>)}</div>
    </> : q.type === 'construire' ? <Composer mots={q.mots} saisie={saisie} changer={changer} />
      : <Trous question={q} saisie={saisie} changer={changer} />}
    {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
    <div className="commandes">
      <button disabled={enCours} onClick={() => void envoyer([])}>Je ne sais pas</button>
      <button disabled={enCours || !complet} data-role="action-principale" onClick={() => void envoyer(saisie)}>Vérifier</button>
    </div>
  </section>
  const juste = estJuste(q, reponse)
  const phrase = solution(q, reponse)
  const choisi = decrire(q, reponse)
  const indice = indiceErreur(q, reponse)
  const attendu = q.type === 'choix' ? q.choix[q.juste] : q.type === 'pointer' ? decrire(q, [String(q.juste)]) : phrase
  return <section className="mj-pratique">
    {demande}
    <div ref={correction} tabIndex={-1} role="status" className="mj-correction" data-juste={juste}>
      <strong>{juste ? 'Juste' : 'Correction'}</strong>
      {!juste && <p>Ta réponse · <Texte>{choisi || 'Je ne sais pas'}</Texte></p>}
      {(q.type === 'choix' || q.type === 'pointer') && <p><b>{attendu}</b></p>}
      {phrase && <Phrase jp={phrase} />}
      {q.traduction && <p><Texte>{q.traduction}</Texte></p>}
      {indice && <p><Texte>{indice}</Texte></p>}
      <p><Texte>{q.pourquoi}</Texte></p>
    </div>
    <button data-role="action-principale" onClick={suite}>{suivant}</button>
    <Signaler cle={'g5-1:' + id + ' ' + q.demande} choisi={choisi} choix={[attendu, ...(q.type === 'choix' ? q.choix.filter(v => v !== attendu) : [])]} />
  </section>
}
