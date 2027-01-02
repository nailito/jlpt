import { useEffect, useId, useRef, useState } from 'react'
import { DIRECTS, exercice, lireHistorique, TOTAL } from '../logique/conjugaison/serie'
import { formes, noms, type Forme, type Tentative } from '../logique/conjugaison/types'
import { conjuguer, estJuste, verbes } from '../logique/conjugaison/verbes'
import { jugeable, saisieFinie } from '../logique/production'
import { AideSaisie, ChampJaponais } from './ChampJaponais'
import { useApplication, useProgression } from './contexte'
import { useRetour } from './navigation'
import { useDelai, useTouches } from './reponse'
import { Japonais } from './Texte'
import './conjugaisons.css'

export default function Conjugaisons({ fermer }: { fermer: () => void }) {
  const { progression } = useApplication()
  const { reglages } = useProgression()
  const cle = 'jlpt-verbes-' + progression.appareil + '-' + (reglages.repartirDe ?? '')
  return <Entrainement key={cle} stockage={cle} fermer={fermer} />
}

function Entrainement({ stockage, fermer }: { stockage: string; fermer: () => void }) {
  const [forme, choisir] = useState<Forme>('te')
  const [serie, definirSerie] = useState<Tentative[] | null>(null)
  const [historique, memoriser] = useState(() => {
    try { return lireHistorique(localStorage.getItem(stockage)) } catch { return [] }
  })
  const [local, temporaire] = useState(false)
  const retour = () => serie ? definirSerie(null) : fermer()
  useRetour(true, retour)
  const titre = useRef<HTMLHeadingElement>(null)
  const bilan = serie?.length === TOTAL
  const menu = !serie
  useEffect(() => { titre.current?.focus() }, [menu, bilan])
  const noter = (t: Tentative) => {
    const suite = [...historique, t].slice(-200)
    memoriser(suite)
    try { localStorage.setItem(stockage, JSON.stringify(suite)) } catch { temporaire(true) }
  }
  const erreurs = serie?.filter(t => !t.juste) ?? []
  const precedentes = historique.filter(t => t.forme === forme).slice(-9)
  return <section className="conjugaisons">
    <div className="cv-haut">
      <button className="retour" onClick={retour}>‹ {menu ? 'Grammaire' : 'Autres formes'}</button>
      {serie && !bilan && <span>{serie.length + 1} / {TOTAL}</span>}
    </div>
    <h2 tabIndex={-1} ref={titre}>{menu ? 'Conjugaisons' : noms[forme]}</h2>
    {!serie ? <>
      <p>Écris la forme demandée pour six verbes, puis complète trois phrases. Les groupes qui te posent problème reviennent plus souvent.</p>
      <div className="cv-formes">{formes.map(f =>
        <button key={f} aria-pressed={forme === f} onClick={() => choisir(f)}>{noms[f]}</button>)}</div>
      {precedentes.length > 0 && <p>Bonnes réponses récentes · {precedentes.filter(t => t.juste).length} / {precedentes.length}</p>}
      <button data-role="action-principale" onClick={() => definirSerie([])}>Commencer · {noms[forme]}</button>
      <small>Entraînement libre sur cet appareil, sans modifier tes révisions.</small>
    </> : bilan ? <>
      <p className="cv-score">{TOTAL - erreurs.length} / {TOTAL}</p>
      <p>{erreurs.length ? 'À retravailler' : 'Tout juste, même en contexte !'}</p>
      {erreurs.length > 0 && <ul>{[...new Set(erreurs.map(t => t.verbe))].map(jp => {
        const solution = conjuguer(verbes.find(v => v.jp === jp)!, forme)
        return <li key={jp}><span lang="ja">{jp} → {solution.jp} ({solution.kana})</span><br />{solution.regle}</li>
      })}</ul>}
      <button data-role="action-principale" onClick={() => definirSerie([])}>Nouvelle série</button>
    </> : <Question key={serie.length} forme={forme} rang={serie.length} historique={historique} noter={noter}
      suite={t => definirSerie([...serie, t])} />}
    {local && <small role="status">Stockage indisponible. Les réponses restent en mémoire pendant cet entraînement.</small>}
  </section>
}

interface Props {
  forme: Forme
  rang: number
  historique: Tentative[]
  noter: (t: Tentative) => void
  suite: (t: Tentative) => void
}

function Question({ forme, rang, historique, noter, suite }: Props) {
  const [{ verbe, solution, phrase }] = useState(() => exercice(forme, rang, historique))
  const [texte, saisir] = useState('')
  const [illisible, signaler] = useState(false)
  const [note, resultat] = useState<Tentative>()
  const id = useId()
  const verrou = useRef(false)
  const pret = useDelai(!!note)
  const suivant = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (note) suivant.current?.focus({ preventScroll: true }) }, [note])
  const repondre = (valeur: string | null) => {
    if (verrou.current || !pret()) return
    if (valeur !== null && !jugeable(valeur)) { signaler(true); return }
    verrou.current = true
    signaler(false)
    saisir(valeur ?? '')
    const t = { forme, verbe: verbe.jp, famille: solution.famille, juste: valeur !== null && estJuste(valeur, solution), contexte: !!phrase }
    resultat(t)
    noter(t)
  }
  const continuer = () => { if (note && pret()) suite(note) }
  const valider = () => { if (texte.trim() && !note) repondre(saisieFinie(texte)) }
  useTouches(note ? { continuer } : { passer: () => repondre(null) })
  return <>
    <progress value={rang + Number(!!note)} max={TOTAL} aria-label="Avancement" />
    <p>{phrase ? 'Complète la phrase avec le verbe conjugué.' : 'Conjugue le verbe à la forme indiquée.'}</p>
    <div className="cv-mot"><ruby lang="ja">{verbe.jp}{verbe.jp !== verbe.kana && <rt>{verbe.kana}</rt>}</ruby><span>{verbe.sens}</span></div>
    {phrase && <p>{phrase.fr}</p>}
    <div data-role="phrase" lang="ja">
      {phrase && <Japonais>{phrase.avant}</Japonais>}
      <ChampJaponais id={id} autoFocus valeur={texte} changer={v => { saisir(v); signaler(false) }} valider={valider}
        fini={!!note} illisible={illisible} etat={note ? note.juste ? 'juste' : 'faux' : undefined} />
      {phrase && <Japonais>{phrase.apres}</Japonais>}
    </div>
    <AideSaisie id={id} valeur={texte} fini={!!note} illisible={illisible} />
    {!note && <small>Kanji, kana ou lettres latines</small>}
    <div role="status">{note && <div className="cv-correction" data-juste={note.juste}>
      <strong>{note.juste ? 'Juste' : 'Réponse attendue'} · <span lang="ja">{solution.jp}{solution.jp !== solution.kana && ' (' + solution.kana + ')'}</span></strong>
      <p>{solution.regle}</p>
    </div>}</div>
    <div data-role="reponses">{note
      ? <button data-role="action-principale" ref={suivant} onClick={continuer}>{rang + 1 === TOTAL ? 'Voir le bilan' : rang + 1 === DIRECTS ? 'Passer aux phrases' : 'Continuer'}</button>
      : <><button data-role="action-principale" disabled={!texte.trim()} onClick={valider}>Vérifier</button>
        <button data-role="ne-sait-pas" onClick={() => repondre(null)}>Je ne sais pas</button></>}
    </div>
  </>
}
