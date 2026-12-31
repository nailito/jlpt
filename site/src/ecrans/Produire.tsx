import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Production } from '../logique/lecons-grammaire'
import { enHiragana, formulationAcceptee, jugeable, lisible, reponsesMontrees, saisieFinie } from '../logique/production'
import { AideSaisie, ChampJaponais } from './ChampJaponais'
import { Partie } from './PartiesCorrection'
import { useDelai, useTouches } from './reponse'
import { Signaler } from './Signaler'
import { ContexteTrou, Japonais, Phrase, Texte } from './Texte'
import './explication.css'
import './produire.css'

interface Proprietes {
  exercice: Production
  /** Ce qui est posé, pour le signaler. Un exercice différent demande une autre `key`. */
  cle: string
  /** Enregistre dès la réponse. Faux si l'enregistrement a échoué. */
  noter: (juste: boolean) => Promise<boolean>
  continuer: () => void
}

/** Écrire soi-même le morceau qui manque : aucun choix n'est montré. */
export function Produire({ exercice, cle, noter, continuer }: Proprietes) {
  const { consigne, phrase, reponses, pourquoi } = exercice
  /** N5 et N4 : on écrit dans le trou, en kana ou en kanji. */
  const dansLaPhrase = !!exercice.ecritures
  const [saisie, setSaisie] = useState('')
  /** null après « Je ne sais pas », absent tant qu'on n'a pas répondu. */
  const [donnee, setDonnee] = useState<string | null>()
  const [illisible, setIllisible] = useState(false)
  const enCours = useRef(false)
  const suivant = useRef<HTMLButtonElement>(null)
  const id = useId()
  const corrige = donnee !== undefined
  const solution = donnee && formulationAcceptee(donnee, exercice)
  const juste = !!solution
  const montrees = reponsesMontrees(exercice)
  const pret = useDelai(corrige)
  const kana = enHiragana(saisie).trim()

  const repondre = async (reponse: string | null) => {
    if (corrige || enCours.current || !pret()) return
    enCours.current = true
    try {
      if (await noter(reponse !== null && formulationAcceptee(reponse, exercice) !== undefined)) setDonnee(reponse)
    } finally {
      enCours.current = false
    }
  }
  const verifier = () => {
    if (corrige || !saisie.trim()) return
    if (!(dansLaPhrase ? jugeable : lisible)(saisie)) setIllisible(true)
    else void repondre(dansLaPhrase ? saisieFinie(saisie) : saisie)
  }
  const ecrire = (valeur: string) => { setSaisie(valeur); setIllisible(false) }
  const fin = () => { if (pret()) continuer() }
  useTouches(corrige ? { continuer: fin } : { passer: () => void repondre(null) })
  // Entrée continue tout de suite, et le lecteur d'écran arrive sur la suite.
  useEffect(() => { if (corrige) suivant.current?.focus({ preventScroll: true }) }, [corrige])

  return (
    <>
      <p className="consigne"><Texte>{consigne}</Texte></p>
      <ContexteTrou.Provider value={dansLaPhrase && <ChampJaponais id={id} valeur={corrige ? donnee ?? '' : saisie} changer={ecrire} valider={verifier}
        fini={corrige} etat={!corrige ? undefined : juste ? 'juste' : 'faux'} illisible={illisible} autoFocus />}>
        <Phrase>{phrase}</Phrase>
      </ContexteTrou.Provider>
      <form className="produire" onSubmit={(e: FormEvent) => { e.preventDefault(); verifier() }}
        // Entrée qui valide la conversion du clavier japonais, ou restée enfoncée, n'est pas une réponse.
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat)) e.preventDefault() }}>
        {dansLaPhrase ? <AideSaisie id={id} valeur={saisie} fini={corrige} illisible={illisible} /> : <>
          <label htmlFor={id}>Ta réponse en hiragana</label>
          <input id={id} type="text" lang="ja" value={saisie} readOnly={corrige} autoFocus autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done"
            aria-describedby={`${id}-aide ${id}-lu`} aria-invalid={illisible || undefined} data-etat={!corrige ? undefined : juste ? 'juste' : 'faux'}
            onChange={(e) => ecrire(e.target.value)} />
          {/* Ce que les lettres latines donneront. La ligne est réservée : les boutons ne bougent pas. */}
          <p id={`${id}-lu`} className="lu">{kana && kana !== saisie.trim() ? <>Lu : <span lang="ja">{kana}</span></> : '\u00a0'}</p>
          <p id={`${id}-aide`} className="aide">Sans clavier japonais, écris en lettres latines : « sakura » donne <span lang="ja">さくら</span>. Les particules <span lang="ja">は、を、へ</span> s’écrivent « ha », « wo », « he ».</p>
          {illisible && <p role="alert">Il reste des signes qui ne sont pas des kana. Corrige ta réponse avant de la vérifier.</p>}
        </>}
        <div data-role="reponses">
          {corrige
            ? <button key="suite" ref={suivant} type="button" data-role="action-principale" onClick={fin}>Continuer</button>
            : (
              <>
                <button key="verifier" type="submit" data-role="action-principale" disabled={!saisie.trim()}>Vérifier</button>
                <button key="passer" type="button" data-role="ne-sait-pas" onClick={() => void repondre(null)}>Je ne sais pas</button>
              </>
            )}
        </div>
      </form>
      <p className="verdict" role="status">
        {corrige && <span data-resultat={juste ? 'juste' : 'faux'}><strong>{juste ? 'Juste' : donnee === null ? 'À apprendre' : 'Faux'}</strong></span>}
      </p>
      {corrige && (
        <div className="details-correction correction-en-parties">
          {donnee && !juste && <Partie titre="Ta réponse"><p lang="ja" className="phrase-expliquee">{dansLaPhrase ? donnee : enHiragana(donnee)}</p></Partie>}
          <Partie titre="La réponse"><p lang="ja" className="phrase-expliquee">{montrees.map((r, i) => <span key={r}>{i > 0 && '、'}<Japonais>{r}</Japonais></span>)}</p></Partie>
          <Partie titre="La phrase"><p lang="ja" className="phrase-expliquee"><Japonais>{phrase.replace('（　）', solution || montrees[0])}</Japonais></p></Partie>
          <Partie titre="Pourquoi"><p><Texte>{pourquoi}</Texte></p></Partie>
        </div>
      )}
      {corrige && <Signaler cle={cle} choisi={donnee ?? ''} choix={reponses} />}
    </>
  )
}
