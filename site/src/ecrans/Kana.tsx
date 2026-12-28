import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { composerSerie, ecritureDe, enKatakana, exemple, groupeMontre, lettres, lignes, noterKana, sansSon, sonDe, type ChoixKana, type Ecriture, type Partie, type QuestionKana, type Source, type TypeKana } from '../logique/kana'
import { Atelier, Trace } from './Atelier'
import { useApplication } from './contexte'
import { Avancement } from './Etapes'
import { useRetour } from './navigation'
import { PasDEcoute } from './PauseEcoute'
import { useDelai, useSuiteTrace, useTouches } from './reponse'
import { ecrireKana, lireKana, useSonsKana, useTraitsKana, type EtatKana } from './useLecons'
import './kana.css'

type Traits = Record<string, string[]>
/** Vraies voix enregistrées, une par son. Un seul lecteur : l'iPhone ne laisse jouer que celui qu'on a déjà touché. */
type Sons = Record<string, string>
let lecteur: HTMLAudioElement | null = null
function dire(k: string, sons: Sons) {
  lecteur ??= new Audio()
  lecteur.src = `data:audio/mpeg;base64,${sons[sonDe(k)]}`
  lecteur.play().catch(() => { /* Refusé ou interrompu : le bouton reste là. */ })
}

/** Révision libre : rien ici ne compte dans le test, les révisions, l'examen ni la page Progrès. */
export function Kana({ haut }: { haut: ReactNode }) {
  const { contenu: traits, erreur, reessayer } = useTraitsKana()
  // Sans les sons, la révision marche quand même : elle ne pose pas de question à l'oreille.
  const { contenu: sons } = useSonsKana()
  const { mots, pauseEcoute } = useApplication()
  const [etat, setEtat] = useState(lireKana)
  const [serie, setSerie] = useState<{ source: Source; questions: QuestionKana[]; numero: number } | null>(null)
  const [fiche, setFiche] = useState<string | null>(null)
  const hauteur = useRef<number | null>(null)

  const garder = (e: EtatKana) => { setEtat(e); ecrireKana(e) }
  const demarrer = (source: Source) => {
    setSerie({ source, questions: composerSerie(source, etat.ecriture, etat.erreurs, { mots, son: sons !== null && !pauseEcoute.fin }), numero: (serie?.numero ?? 0) + 1 })
    if (!serie) hauteur.current = scrollY
    scrollTo(0, 0)
  }
  const quitter = () => setSerie(null)
  // Le tableau revient où il était. Au premier affichage, la page s'en occupe.
  useLayoutEffect(() => { if (!serie && hauteur.current !== null) scrollTo(0, hauteur.current) }, [serie])
  useRetour(serie !== null, quitter)

  if (erreur) return <>{haut}<p role="alert">Les kana n’ont pas pu se charger.</p><button type="button" className="secondaire" onClick={reessayer}>Réessayer</button></>
  if (!traits) return <>{haut}<p role="status">Chargement…</p></>
  return (
    <>
      {serie && (
        <Serie key={serie.numero} questions={serie.questions} traits={traits} sons={sons} ouvrir={setFiche} quitter={quitter}
          noter={(k, juste, rate) => garder({ ...etat, erreurs: noterKana(etat.erreurs, k, juste, rate) })}
          refaire={(rates) => demarrer(rates ? 'erreurs' : serie.source)} />
      )}
      {/* Caché pendant une série : on le retrouve tel quel. */}
      <div className="accueil-kana" hidden={serie !== null}>
        {haut}
        <Tableaux etat={etat} choisir={(ecriture) => garder({ ...etat, ecriture })} demarrer={demarrer} ouvrir={setFiche} />
      </div>
      {fiche && <Fiche key={fiche} kana={fiche} traits={traits[fiche]} sons={sons} fermer={() => setFiche(null)} />}
    </>
  )
}

interface ProprietesTableaux { etat: EtatKana; choisir: (e: Ecriture) => void; demarrer: (s: Source) => void; ouvrir: (k: string) => void }

function Tableaux({ etat: { ecriture, erreurs }, choisir, demarrer, ouvrir }: ProprietesTableaux) {
  const rates = erreurs.filter((k) => ecritureDe(k) === ecriture)
  const tableau = (partie: Partie) => (
    <div className="tableau-kana" data-partie={partie}>
      {lignes(ecriture, partie).flat().map((k, i) => (k
        ? (
          <button key={k.kana} type="button" data-rate={rates.includes(k.kana) || undefined} onClick={() => ouvrir(k.kana)}>
            <span lang="ja">{k.kana}</span><small>{k.son}</small>{rates.includes(k.kana) && <span className="masque">, à revoir</span>}
          </button>
        ) : <span key={i} />))}
    </div>
  )
  const premiers = lignes(ecriture, 'base')[0].map((k) => k!.kana)
  const echantillon = (kana: string) => (ecriture === 'katakana' ? enKatakana(kana) : kana)
  return (
    <>
      <div className="niveaux ecritures" role="group" aria-label="Écriture">
        {(['hiragana', 'katakana'] as const).map((e) => (
          <button key={e} type="button" aria-pressed={e === ecriture} onClick={() => choisir(e)}><span className="ligne-niveau"><b>{e === 'hiragana' ? 'Hiragana' : 'Katakana'}</b></span></button>
        ))}
      </div>
      <div className="prochaine" data-sorte="kana">
        <span className="kanji" lang="ja">{(rates.length ? rates : premiers).slice(0, 5).join('')}</span>
        <div className="pied">
          <span>
            <strong>{rates.length ? 'À revoir' : `Tous les ${ecriture}`}</strong>
            <span>{rates.length ? 'Tes dernières erreurs' : '10 questions'}</span>
          </span>
          <button type="button" className="aller" onClick={() => demarrer(rates.length ? 'erreurs' : 'tous')}>Réviser</button>
        </div>
      </div>
      <div className="series-kana">
        <button type="button" onClick={() => demarrer('ressemblants')}><span lang="ja">{groupeMontre(ecriture)}</span><span>Ceux qui se ressemblent</span></button>
        {rates.length > 0 && <button type="button" onClick={() => demarrer('tous')}><span lang="ja">{echantillon('あ…ん')}</span><span>Tous les {ecriture}</span></button>}
      </div>
      {tableau('base')}
      {([['accents', 'が　ざ　ぱ'], ['composes', 'きゃ　しゅ　ちょ']] as const).map(([partie, titre]) => (
        <details key={partie} className="pli-kana">
          <summary><span lang="ja">{echantillon(titre)}</span><small>{lignes(ecriture, partie).flat().length} sons</small></summary>
          <button type="button" className="secondaire" onClick={() => demarrer(partie)}>Réviser ces sons</button>
          {tableau(partie)}
        </details>
      ))}
    </>
  )
}

/** Le kana au trait, comme on l'écrit. Les sons composés n'ont pas de tracé : ils restent en caractères. */
function Dessin({ kana, traits }: { kana: string; traits?: string[] }) {
  if (!traits) return <span className="grand-kana" lang="ja">{kana}</span>
  return <svg className="dessin-kana" viewBox="0 0 109 109" role="img" aria-label={kana}>{traits.map((d) => <path key={d} d={d} />)}</svg>
}

function Fiche({ kana, traits, sons, fermer }: { kana: string; traits?: string[]; sons: Sons | null; fermer: () => void }) {
  const { mots } = useApplication()
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => { fenetre.current?.showModal() }, [])
  useRetour(true, fermer)
  const [mot] = useState(() => exemple(kana, mots))
  return (
    <dialog ref={fenetre} className="fiche-kana" aria-label={`${kana}, ${sonDe(kana)}`} onClose={fermer} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <div>
        {traits ? <Trace kanji={kana} traits={traits} /> : <Dessin kana={kana} />}
        <h2>{sonDe(kana)}</h2>
        {mot && <p><span lang="ja">{mot.mot}</span>{mot.sens}</p>}
        <div className="commandes">
          {sons && <button type="button" className="secondaire" onClick={() => dire(kana, sons)}>Écouter</button>}
          <button type="button" className="secondaire" onClick={() => fenetre.current?.close()}>Fermer</button>
        </div>
      </div>
    </dialog>
  )
}

const CONSIGNES: Record<Exclude<TypeKana, 'ecrire'>, string> = { lire: 'Quel son ?', entendre: 'Quel kana entends-tu ?', mot: 'Quel est ce mot ?' }

/** `aide` : écrit jusqu'au bout, mais un trait a dû être montré. */
interface Reponse { juste: boolean; choix: ChoixKana | null; aide: boolean }

interface ProprietesSerie {
  questions: QuestionKana[]
  traits: Traits
  sons: Sons | null
  /** `rate` : ce kana a déjà été raté dans cette série. */
  noter: (kana: string, juste: boolean, rate: boolean) => void
  refaire: (rates: boolean) => void
  quitter: () => void
  ouvrir: (k: string) => void
}

function Serie({ questions: posees, traits, sons, noter, refaire, quitter, ouvrir }: ProprietesSerie) {
  const { pauseEcoute } = useApplication()
  const [questions, setQuestions] = useState(posees)
  const [rang, setRang] = useState(0)
  const [justes, setJustes] = useState(0)
  const [rates, setRates] = useState<string[]>([])
  const [reponse, setReponse] = useState<Reponse | null>(null)
  const q = questions.at(rang)
  const pret = useDelai(reponse ? -1 : rang)
  useTouches(!q ? {} : reponse ? { continuer: () => continuer() } : q.type === 'ecrire' ? {} : {
    repondre: (n) => { const c = q.choix[n]; if (c) repondre(c.texte === q.bon, c) },
    passer: () => repondre(false, null),
  })

  useEffect(() => { if (q?.type === 'entendre' && sons) dire(q.kana, sons) }, [q])
  useEffect(() => () => lecteur?.pause(), [])

  const poser = (juste: boolean, choix: ChoixKana | null, aide = false) => {
    if (!q || reponse) return
    setReponse({ juste, choix, aide })
    noter(q.kana, juste, rates.includes(q.kana))
    if (juste) setJustes(justes + 1)
    else if (!rates.includes(q.kana)) setRates([...rates, q.kana])
  }
  const repondre = (juste: boolean, choix: ChoixKana | null) => { if (pret()) poser(juste, choix) }
  const continuer = () => {
    if (!pret()) return
    setReponse(null)
    setRang(rang + 1)
  }
  const passerEcoute = () => {
    if (!pret()) return
    lecteur?.pause()
    pauseEcoute.lancer()
    setQuestions(questions.map((x, i) => (i < rang ? x : sansSon(x))))
  }
  useSuiteTrace(q?.type === 'ecrire' && !!reponse?.juste, continuer)

  if (!q) {
    return (
      <div className="fin-kana">
        <h1>{justes}<span> sur {questions.length}</span></h1>
        <p>{rates.length ? 'À revoir' : 'Tout est juste.'}</p>
        {rates.length > 0 && <div className="rates-kana">{rates.map((k) => <button key={k} type="button" onClick={() => ouvrir(k)}><span lang="ja">{k}</span><small>{sonDe(k)}</small></button>)}</div>}
        <button type="button" data-role="action-principale" onClick={() => refaire(rates.length > 0)}>{rates.length ? 'Réviser ces erreurs' : 'Encore une série'}</button>
        <button type="button" className="secondaire" onClick={quitter}>Retour</button>
      </div>
    )
  }

  return (
    <div className="serie-kana" data-type={q.type}>
      <div className="entete-kana">
        <Avancement rang={rang} total={questions.length} nom="Question" />
        <button type="button" onClick={quitter}>Quitter</button>
      </div>
      <p className="consigne">{q.type === 'ecrire' ? <>Écris <strong>{sonDe(q.kana)}</strong> en {ecritureDe(q.kana)}</> : CONSIGNES[q.type]}</p>
      <div className="sujet-kana" key={rang}>
        {q.type === 'mot' && <span className="mot-kana" lang="ja">{q.mot}</span>}
        {(q.type === 'lire' || (q.type === 'entendre' && reponse)) && <Dessin kana={q.kana} traits={traits[q.kana]} />}
        {q.type === 'entendre' && !reponse && (
          <button type="button" className="son-kana" onClick={() => sons && dire(q.kana, sons)} aria-label="Écouter encore">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 10v4h4l5 4V6l-5 4Zm12.5-1a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11" />
            </svg>
          </button>
        )}
        {q.type === 'ecrire' && (reponse && !reponse.juste
          ? <Trace kanji={q.kana} traits={traits[q.kana]} />
          : <Atelier kanji={q.kana} traits={traits[q.kana]} mode="memoire" fini={(aide) => poser(!aide, null, aide)} />)}
      </div>
      {q.choix.length > 0 && (
        <div className="choix-lecon choix-kana">
          {q.choix.map((c) => (
            <button key={c.texte} type="button" lang={q.type === 'entendre' ? 'ja' : undefined} aria-disabled={reponse !== null} onClick={() => repondre(c.texte === q.bon, c)}
              data-etat={!reponse ? undefined : c.texte === q.bon ? 'juste' : c === reponse.choix ? 'faux' : 'autre'}>{c.texte}{c.lu && <small>{c.lu}</small>}</button>
          ))}
        </div>
      )}
      <p className="verdict" role="status">{reponse && <span data-resultat={reponse.juste ? 'juste' : 'faux'}><Verdict q={q} {...reponse} /></span>}</p>
      {reponse
        ? <button key="suite" type="button" data-role="action-principale" autoFocus onClick={continuer}>Continuer</button>
        : <button key="aide" type="button" className="secondaire" onClick={() => repondre(false, null)}>Je ne sais pas</button>}
      {q.type === 'entendre' && !reponse && <PasDEcoute passer={passerEcoute} />}
    </div>
  )
}

const SeLit = ({ kana }: { kana: string }) => <><span lang="ja">{kana}</span> se lit <b>{sonDe(kana)}</b></>

/** Une erreur montre les deux kana confondus côte à côte. */
function Verdict({ q, juste, choix, aide }: { q: QuestionKana } & Reponse) {
  if (juste) return <strong>Juste</strong>
  if (aide) return 'À revoir : un trait t’a été montré'
  const passe = !choix && <><strong>À apprendre</strong>{' '}</>
  if (q.type === 'mot') return <>{passe}<span lang="ja">{q.mot}</span> se lit <b>{lettres(q.mot!)}</b> : {q.bon}</>
  return <>{passe}<SeLit kana={q.kana} />{choix?.kana && <>, <SeLit kana={choix.kana} /></>}</>
}
