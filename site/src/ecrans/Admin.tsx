import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { client, creerGestion, type CompteGere } from '../donnees/supabase'
import { pseudoDe, pseudoValable, refusMotDePasse, REGLE_PSEUDO } from '../logique/compte'
import { pluriel, useApplication } from './contexte'
import { MotDePasse } from './Reglages'

const gestion = client && creerGestion(client)
const saisieLibre = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, autoComplete: 'off' } as const
const date = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Seul écran du compte qui gère les autres. */
export function Admin() {
  const { synchro, seDeconnecter } = useApplication()
  const [comptes, setComptes] = useState<CompteGere[] | null>(null)
  const [invitation, setInvitation] = useState<string | null>(null)
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [email, setEmail] = useState('')

  const charger = useCallback(async () => {
    try {
      const [c, i] = await Promise.all([gestion!.comptes(), gestion!.invitation()])
      setComptes(c)
      setInvitation(i)
      setErreur('')
    } catch (e) { setErreur((e as Error).message) }
  }, [])
  useEffect(() => {
    void charger()
    void client!.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''))
  }, [charger])

  const fini = async (texte: string) => {
    setOuvert(null)
    setMessage(texte)
    await charger()
  }

  return (
    <>
      <h1>Comptes</h1>
      <p role="status" className="message-admin">{message}</p>
      {erreur && <p role="alert">{erreur} <button type="button" onClick={() => void charger()}>Réessayer</button></p>}
      {!comptes && !erreur && <p role="status">Chargement…</p>}
      {comptes?.length === 0 && <p>Aucun compte pour l’instant.</p>}
      {!!comptes?.length && (
        <ul className="comptes">
          {comptes.map((c) => (
            <li key={c.id}>
              <div className="compte">
                <div>
                  <strong>{c.pseudo}</strong>
                  <p>{c.niveau ? `Vise le ${c.niveau} · ` : ''}{pluriel(c.reponses, 'réponse', 'réponses')}</p>
                  <p>{c.derniere ? `Dernière réponse le ${date(c.derniere)}` : `Créé le ${date(c.creeLe)}`}</p>
                </div>
                <button type="button" aria-expanded={ouvert === c.id} onClick={() => { setMessage(''); setOuvert(ouvert === c.id ? null : c.id) }}>
                  {ouvert === c.id ? 'Fermer' : 'Gérer'}<span className="masque"> {c.pseudo}</span>
                </button>
              </div>
              {ouvert === c.id && <Actions compte={c} fini={fini} />}
            </li>
          ))}
        </ul>
      )}
      {invitation !== null && (
        <section>
          <h2>Code d’invitation</h2>
          <p>Les comptes déjà créés ne changent pas.</p>
          <Formulaire key={invitation} libelle="Code à donner aux amis" depart={invitation} bouton="Changer le code"
            envoyer={async (v) => { await gestion!.changerInvitation(v); await fini('Code d’invitation changé') }} />
        </section>
      )}
      <section>
        <h2>Ton compte</h2>
        {email && <p>Connecté : {pseudoDe(email)}</p>}
        <button type="button" disabled={synchro.etat === 'en_cours'} onClick={() => void seDeconnecter()}>Se déconnecter</button>
        {synchro.etat === 'erreur' && <p role="alert">Pas de connexion pour l’instant.</p>}
        {email && <MotDePasse email={email} />}
      </section>
    </>
  )
}

function Actions({ compte, fini }: { compte: CompteGere; fini: (message: string) => Promise<void> }) {
  const [action, setAction] = useState<'renommer' | 'mot-de-passe' | 'supprimer' | null>(null)
  const annuler = () => setAction(null)
  if (action === 'renommer') {
    return (
      <Formulaire libelle="Nouveau pseudo" depart={compte.pseudo} bouton="Renommer" annuler={annuler}
        refus={(v) => (pseudoValable(v) ? null : REGLE_PSEUDO)}
        envoyer={async (v) => { await gestion!.renommer(compte.id, v); await fini(`${compte.pseudo} s’appelle maintenant ${v.toLowerCase()}`) }}>
        <p>Il servira aussi pour se connecter : pense à prévenir {compte.pseudo}. Le mot de passe et la progression ne changent pas.</p>
      </Formulaire>
    )
  }
  if (action === 'mot-de-passe') {
    return (
      <Formulaire libelle="Nouveau mot de passe" bouton="Enregistrer" annuler={annuler} refus={refusMotDePasse} exact
        envoyer={async (v) => { await gestion!.changerMotDePasse(compte.id, v); await fini(`Mot de passe de ${compte.pseudo} changé`) }}>
        <p>Donne-le à {compte.pseudo}. Ses appareils devront se reconnecter.</p>
      </Formulaire>
    )
  }
  if (action === 'supprimer') {
    return (
      <Formulaire libelle={`Écris « ${compte.pseudo} » pour confirmer`} bouton="Supprimer définitivement" danger annuler={annuler}
        refus={(v) => (v.toLowerCase() === compte.pseudo ? null : 'Ce n’est pas le bon pseudo.')}
        envoyer={async () => { await gestion!.supprimer(compte.id); await fini(`Compte ${compte.pseudo} supprimé`) }}>
        <p>Le compte, {compte.reponses ? `ses ${pluriel(compte.reponses, 'réponse', 'réponses')}` : 'ses réponses'} et ses réglages seront effacés. Tu ne pourras pas revenir en arrière.</p>
      </Formulaire>
    )
  }
  return (
    <div className="actions-compte">
      <button type="button" onClick={() => setAction('renommer')}>Renommer</button>
      <button type="button" onClick={() => setAction('mot-de-passe')}>Nouveau mot de passe</button>
      <button type="button" data-role="effacer" onClick={() => setAction('supprimer')}>Supprimer</button>
    </div>
  )
}

interface ProprietesFormulaire {
  libelle: string
  depart?: string
  bouton: string
  danger?: boolean
  /** Garder les espaces autour : ils comptent dans un mot de passe. */
  exact?: boolean
  refus?: (valeur: string) => string | null
  envoyer: (valeur: string) => Promise<void>
  annuler?: () => void
  children?: ReactNode
}

/** Un champ, un bouton. L'erreur s'affiche à côté et la saisie reste. */
function Formulaire({ libelle, depart = '', bouton, danger, exact, refus, envoyer, annuler, children }: ProprietesFormulaire) {
  const [valeur, setValeur] = useState(depart)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const propre = exact ? valeur : valeur.trim()
  const valider = async (e: FormEvent) => {
    e.preventDefault()
    if (envoi) return
    const probleme = refus?.(propre) ?? ''
    setErreur(probleme)
    if (probleme) return
    setEnvoi(true)
    try { await envoyer(propre) } catch (x) { setErreur((x as Error).message) }
    setEnvoi(false)
  }
  return (
    <form className="formulaire-admin" onSubmit={(e) => void valider(e)}>
      {children}
      <label>{libelle}
        <input type="text" value={valeur} onChange={(e) => setValeur(e.target.value)} autoFocus={!!annuler} required {...saisieLibre} />
      </label>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" data-danger={danger} disabled={envoi || propre === depart}>{envoi ? 'Un instant…' : bouton}</button>{' '}
      {annuler && <button type="button" disabled={envoi} onClick={annuler}>Annuler</button>}
    </form>
  )
}
