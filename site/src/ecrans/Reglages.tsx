import { useEffect, useRef, useState, type FormEvent } from 'react'
import { changerMotDePasse, client } from '../donnees/supabase'
import { pseudoDe, refusMotDePasse } from '../logique/compte'
import type { Reglages as TReglages } from '../logique/types'
import { EffacerAppareil, exporter } from './Appareil'
import { ChampMotDePasse } from './Connexion'
import { pluriel, useApplication, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'

interface Affichage {
  animationSouhaitee: boolean
  mouvementReduit: boolean
  changerAnimations: (actives: boolean) => void
}

export function Reglages({ animationSouhaitee, mouvementReduit, changerAnimations }: Affichage) {
  return (
    <>
      <h1>Réglages</h1>
      <Entrainement />
      <section>
        <h2>Affichage</h2>
        <label>Animations sur cet appareil
          <input type="checkbox" name="animations" checked={animationSouhaitee} onChange={(e) => changerAnimations(e.target.checked)} />
        </label>
        {mouvementReduit && <p>Les animations restent en pause tant que la réduction des mouvements est activée sur cet appareil.</p>}
      </section>
      <Tutoriel />
      <Compte />
      <Recommencer />
      <Sauvegarde />
      <Credits />
    </>
  )
}

/** Chaque choix s'enregistre tout de suite. S'il échoue, l'ancienne valeur revient : l'écran montre toujours ce qui est gardé. */
function Entrainement() {
  const { progression, synchroniserMaintenant } = useApplication()
  const { reglages } = useProgression()
  const [erreur, setErreur] = useState(false)
  const [confirmation, setConfirmation] = useState(0)
  useEffect(() => {
    if (!confirmation) return
    const fin = setTimeout(() => setConfirmation(0), 2000)
    return () => clearTimeout(fin)
  }, [confirmation])
  const changer = async (r: Partial<TReglages>) => {
    try {
      await progression.changerReglages(r)
      setErreur(false)
      setConfirmation(Date.now())
      void synchroniserMaintenant()
    } catch {
      setConfirmation(0)
      setErreur(true)
    }
  }
  return (
    <div data-role="reglages">
      <p><label>Niveau visé <select name="niveau" value={reglages.niveauVise} onChange={(e) => void changer({ niveauVise: e.target.value as TReglages['niveauVise'] })}><option>N5</option><option>N4</option><option>N3</option><option disabled>N2, bientôt</option><option disabled>N1, bientôt</option></select></label></p>
      <p><label>Blocs par jour <select name="objectif" value={reglages.objectif} onChange={(e) => void changer({ objectif: Number(e.target.value) })}>{Array.from({ length: 20 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label></p>
      <p><label>Retracer les kanji ratés <input name="retracer" type="checkbox" checked={reglages.retracer !== false} onChange={(e) => void changer({ retracer: e.target.checked ? undefined : false })} /></label></p>
      <p className="etat-reglages" role="status">{confirmation > 0 && <span key={confirmation} className="confirmation">Enregistré</span>}</p>
      {erreur && <p role="alert">Réglage non enregistré. Réessaie.</p>}
    </div>
  )
}

function Tutoriel() {
  const { guide } = useApplication()
  return (
    <section data-role="tutoriel">
      <h2>Tutoriel</h2>
      <button type="button" onClick={() => { guide.changer('bienvenue'); location.hash = '#/aujourdhui' }}>Revoir le tutoriel</button>
    </section>
  )
}

function Compte() {
  const { synchro, synchroniserMaintenant, seDeconnecter } = useApplication()
  const [depart, setDepart] = useState<'non' | 'en_cours' | 'refuse'>('non')
  const [email, setEmail] = useState<string | null>(null)
  useEffect(() => {
    if (!client) return
    const { data } = client.auth.onAuthStateChange((_, session) => setEmail(session?.user.email ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const partir = async () => {
    setDepart('en_cours')
    setDepart(await seDeconnecter() ? 'non' : 'refuse')
  }

  return (
    <section data-role="compte">
      <h2>Compte</h2>
      {!client && <p>Le compte n’est pas encore configuré. La progression reste sur cet appareil.</p>}
      {client && email && (
        <>
          <p>Connecté : {pseudoDe(email)}</p>
          <button type="button" onClick={() => void synchroniserMaintenant()} disabled={synchro.etat === 'en_cours'}>Synchroniser</button>{' '}
          <button type="button" onClick={() => void partir()} disabled={depart === 'en_cours'}>{depart === 'en_cours' ? 'Déconnexion…' : 'Se déconnecter'}</button>
          {depart === 'refuse' && <p role="alert">Le site n’a pas pu vérifier que tout est dans ton compte. Ton compte reste ouvert et rien n’est effacé. Vérifie le réseau, puis réessaie.</p>}
          <MotDePasse email={email} />
        </>
      )}
      <EtatCompte detail />
      {synchro.etat === 'erreur' && <p>Détail : {synchro.message}</p>}
    </section>
  )
}

/** L'ancien mot de passe n'est pas demandé : c'est ce qui permet de s'en sortir quand on l'a oublié. */
export function MotDePasse({ email }: { email: string }) {
  const [ouvert, setOuvert] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [change, setChange] = useState(false)
  /** Le curseur suit : dans le champ à l'ouverture, sur le bouton au retour. */
  const [dejaOuvert, setDejaOuvert] = useState(false)
  const fermer = () => { setOuvert(false); setErreur('') }
  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (envoi) return
    const nouveau = String(new FormData(e.currentTarget).get('mot-de-passe'))
    setErreur('')
    setEnvoi(true)
    const probleme = refusMotDePasse(nouveau) ?? await changerMotDePasse(client!, nouveau).catch(() => 'Ça n’a pas marché. Réessaie.')
    setEnvoi(false)
    if (probleme) return setErreur(probleme)
    fermer()
    setChange(true)
  }
  if (!ouvert) {
    return (
      <>
        <button type="button" autoFocus={dejaOuvert} onClick={() => { setChange(false); setDejaOuvert(true); setOuvert(true) }}>Changer mon mot de passe</button>
        {change && <p role="status">Mot de passe changé</p>}
      </>
    )
  }
  return (
    <form data-role="mot-de-passe" onSubmit={(e) => void envoyer(e)}>
      {/* Pour que le téléphone range le mot de passe avec le bon pseudo. */}
      <input type="text" name="identifiant" autoComplete="username" value={pseudoDe(email)} readOnly hidden />
      <ChampMotDePasse nouveau curseur libelle="Nouveau mot de passe" />
      <p>Tes autres appareils devront se reconnecter.</p>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>{' '}
      <button type="button" disabled={envoi} onClick={fermer}>Annuler</button>
    </form>
  )
}

function Recommencer() {
  const { progression, synchro, synchroniserMaintenant } = useApplication()
  const { journal } = useProgression()
  const [message, setMessage] = useState('')
  const [confirmer, setConfirmer] = useState(false)
  const recommencer = async () => {
    try {
      await progression.remettreAZero()
      setMessage('Progression réinitialisée ✓')
      void synchroniserMaintenant()
    } catch { setMessage('La remise à zéro n’a pas marché. Réessaie.') }
    setConfirmer(false)
  }
  return (
    <section data-role="recommencer">
      <h2>Recommencer à zéro</h2>
      {!confirmer && <button type="button" data-role="effacer" disabled={!journal.length} onClick={() => { setMessage(''); setConfirmer(true) }}>Remettre mes réponses à zéro</button>}
      {confirmer && (
        <div role="alertdialog" aria-label="Recommencer à zéro">
          <p>{pluriel(journal.length, 'réponse ne comptera plus', 'réponses ne compteront plus')}. Tu referas le test de départ. Tes réglages sont gardés. {synchro.etat === 'deconnecte' || synchro.etat === 'non_configure' ? 'Tu n’es pas connecté : tes autres appareils suivront quand tu te connecteras ici.' : 'Tes autres appareils suivront à leur prochaine synchronisation.'} Tu ne pourras pas revenir en arrière, même avec un fichier exporté.</p>
          <button type="button" onClick={() => void recommencer()}>Tout remettre à zéro</button>{' '}
          <button type="button" onClick={() => setConfirmer(false)}>Annuler</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  )
}

function Sauvegarde() {
  const { progression, synchroniserMaintenant } = useApplication()
  const { journal } = useProgression()
  const [message, setMessage] = useState('')
  const choix = useRef<HTMLInputElement>(null)

  const importer = async (fichier: File | undefined) => {
    if (!fichier) return
    try {
      setMessage(`${pluriel(await progression.importer(await fichier.text()), 'réponse ajoutée', 'réponses ajoutées')}.`)
      void synchroniserMaintenant()
    } catch (e) { setMessage((e as Error).message) }
  }
  return (
    <section data-role="sauvegarde">
      <h2>Sauvegarde</h2>
      <p>{pluriel(journal.length, 'réponse', 'réponses')} sur cet appareil.</p>
      <p>
        <button type="button" onClick={() => exporter(progression)}>Exporter</button>{' '}
        <button type="button" onClick={() => choix.current?.click()}>Importer</button>
        <input ref={choix} type="file" hidden accept="application/json,.json" onChange={(e) => { void importer(e.target.files?.[0]); e.target.value = '' }} />
      </p>
      <EffacerAppareil titre="Effacer cet appareil" apres={() => { setMessage('Appareil effacé.'); void synchroniserMaintenant() }} />
      {message && <p role="status">{message}</p>}
    </section>
  )
}

function Credits() {
  const l = (url: string, t: string) => <a href={url} target="_blank" rel="noreferrer">{t}</a>
  return (
    <section data-role="credits">
      <details>
        <summary>Crédits</summary>
        <ul>
          <li>Sens des mots et des kanji : {l('https://www.edrdg.org/', 'JMdict et KANJIDIC2, EDRDG')}, {l('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0')}, via {l('https://github.com/scriptin/jmdict-simplified', 'jmdict-simplified')}. Sens raccourcis, et une partie réécrite pour ce site.</li>
          <li>Listes de mots : {l('https://github.com/jamsinclair/open-anki-jlpt-decks', 'open-anki-jlpt-decks')}, MIT. Ces listes ne sont pas officielles.</li>
          <li>Niveaux des kanji : {l('https://github.com/davidluzgouveia/kanji-data', 'kanji-data')}, MIT.</li>
          <li>Tracé des kanji : {l('https://kanjivg.tagaini.net/', 'KanjiVG, Ulrich Apel')}, {l('https://creativecommons.org/licenses/by-sa/3.0/deed.fr', 'CC BY-SA 3.0')}. Seuls les traits des kanji du site sont repris.</li>
          <li>Phrases : {l('https://tatoeba.org/', 'Tatoeba')}, {l('https://creativecommons.org/licenses/by/2.0/fr/', 'CC BY 2.0 FR')}. Le lien sous la phrase mène à son auteur. Les phrases sans lien ont été écrites pour ce site.</li>
          <li>Voix des dialogues : {l('https://voicevox.hiroshiba.jp/nemo/', 'VOICEVOX Nemo')}.</li>
          <li>Voix des mots, coupées et mises au même volume : {l('https://github.com/tofugu/japanese-vocabulary-pronunciation-audio', 'Tofugu et WaniKani')}, {l('https://creativecommons.org/licenses/by-sa/4.0/deed.fr', 'CC BY-SA 4.0')} ; {l('https://kanjialive.com/', 'Kanji alive')}, {l('https://creativecommons.org/licenses/by/4.0/deed.fr', 'CC BY 4.0')} ; VOICEVOX Nemo pour les autres.</li>
          <li>Sons des kana, coupés et mis au même volume : {l('https://guidetojapanese.org/learn/', 'Tae Kim')}, {l('https://creativecommons.org/licenses/by-sa/3.0/deed.fr', 'CC BY-SA 3.0')} ; {l('https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-jpn', 'Fukujinzuke, Lingua Libre')}, {l('https://creativecommons.org/licenses/by/4.0/deed.fr', 'CC BY 4.0')} ; {l('https://amitaro.net/', '小春音アミ, あみたろの声素材工房')} (<a href="https://amitaro.net/utau/licence01.html" target="_blank" rel="noreferrer">conditions</a>) ; VOICEVOX Nemo.</li>
          <li>Fiches de grammaire et questions : écrites pour ce site avec une IA, sans relecture par une personne japonaise.</li>
        </ul>
      </details>
    </section>
  )
}
