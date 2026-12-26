import { useEffect, useRef, useState, type FormEvent } from 'react'
import { client } from '../donnees/supabase'
import { pseudoDe } from '../logique/compte'
import type { Reglages as TReglages } from '../logique/types'
import { EffacerAppareil, exporter } from './Appareil'
import { pluriel, useApplication, useProgression } from './contexte'
import { EtatCompte } from './EtatCompte'

export function Reglages() {
  const { progression } = useApplication()
  const { reglages } = useProgression()
  return (
    <>
      <h1>Réglages</h1>
      <FormulaireReglages reglages={reglages} enregistrer={(r) => progression.changerReglages(r)} />
      <Compte />
      <Recommencer />
      <Sauvegarde />
      <Credits />
    </>
  )
}

function FormulaireReglages({ reglages, enregistrer }: { reglages: TReglages; enregistrer: (r: Partial<TReglages>) => Promise<void> }) {
  const { synchroniserMaintenant } = useApplication()
  const [message, setMessage] = useState('')
  const [confirmation, setConfirmation] = useState(0)
  const [vise, setVise] = useState(reglages.niveauVise)
  const [acquis, setAcquis] = useState<string>(reglages.acquis ?? '')
  // Un autre appareil a pu changer les réglages.
  useEffect(() => { setVise(reglages.niveauVise); setAcquis(reglages.acquis ?? '') }, [reglages.modifieLe])
  const changerVise = (n: TReglages['niveauVise']) => {
    setVise(n)
    if (n === 'N4' && acquis === 'N4') setAcquis('N5')
  }
  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setMessage('')
    setConfirmation(0)
    const f = new FormData(e.currentTarget)
    try {
      await enregistrer({ niveauVise: vise, acquis: (acquis || undefined) as TReglages['acquis'], objectif: Number(f.get('objectif')), dateExamen: String(f.get('date')), retracer: f.has('retracer') || undefined })
      setConfirmation(Date.now())
      void synchroniserMaintenant()
    } catch { setMessage('Réglages non enregistrés : une valeur n’est pas valable.') }
  }
  return (
    <form key={reglages.modifieLe} data-role="reglages" onSubmit={envoyer}>
      <p><label>Niveau visé <select name="niveau" value={vise} onChange={(e) => changerVise(e.target.value as TReglages['niveauVise'])}><option>N4</option><option>N3</option></select></label></p>
      <p><label>Niveau déjà acquis <select name="acquis" value={acquis} onChange={(e) => setAcquis(e.target.value)}><option value="">Aucun</option><option>N5</option>{vise === 'N3' && <option>N4</option>}</select></label></p>
      <p><label>Blocs par jour <input name="objectif" type="number" inputMode="numeric" min={1} max={20} required defaultValue={reglages.objectif} /></label></p>
      <p><label>Date de l’examen <input name="date" type="date" required defaultValue={reglages.dateExamen} /></label></p>
      <p><label>Retracer les kanji ratés <input name="retracer" type="checkbox" defaultChecked={!!reglages.retracer} /></label></p>
      <button type="submit">Enregistrer</button>
      {confirmation > 0 && <span key={confirmation} className="confirmation" role="status" onAnimationEnd={() => setConfirmation(0)}>Enregistré</span>}
      {message && <p role="alert">{message}</p>}
    </form>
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
        </>
      )}
      <EtatCompte detail />
      {synchro.etat === 'erreur' && <p>Détail : {synchro.message}</p>}
    </section>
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
          <li>Fiches de grammaire et questions : écrites pour ce site avec une IA, sans relecture par une personne japonaise.</li>
        </ul>
      </details>
    </section>
  )
}
