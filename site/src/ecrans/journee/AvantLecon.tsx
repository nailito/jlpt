import { useLayoutEffect, useRef, useState } from 'react'
import { dureeMax, melanger } from '../../logique/blocs'
import { cleLire } from '../../logique/cartes'
import type { LeconGrammaire } from '../../logique/lecons-grammaire'
import { pluriel } from '../../logique/pluriel'
import { sensCourt } from '../../logique/proches'
import { questionsMot } from '../../logique/tri'
import type { Mot } from '../../logique/types'
import { CarteTest, etapesMot } from '../CarteTri'
import { useApplication, useVise } from '../contexte'
import { CorrectionCarteMot } from '../CorrectionCarte'
import { Ecouter } from '../Ecouter'
import { Ecriture } from '../Ecriture'
import { sortirVers } from '../navigation'
import { useDelai, useTouches } from '../reponse'
import { MotEcrit } from '../Texte'
import './AvantLecon.css'

const TAILLE = 5
/** Nombre de mots posés avant de redemander un mot raté. */
const ECART = 2

/** Des groupes de cinq au plus, de tailles proches : six mots font 3 et 3, pas 5 et 1. */
function enGroupes(mots: Mot[]): Mot[][] {
  const nombre = Math.ceil(mots.length / TAILLE)
  return Array.from({ length: nombre }, (_, i) =>
    mots.slice(Math.round(i * mots.length / nombre), Math.round((i + 1) * mots.length / nombre)))
}

/** Un mot trouvé sort de la file. Un mot raté revient un peu plus loin, ou tout de suite s'il est seul. */
function apresReponse([mot, ...reste]: Mot[], juste: boolean): Mot[] {
  return juste ? reste : [...reste.slice(0, ECART), mot, ...reste.slice(ECART)]
}

/** Un nouvel écran se lit depuis le haut, au clavier et au lecteur d'écran aussi. */
function useDebut() {
  const debut = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    debut.current?.focus({ preventScroll: true })
  }, [])
  return debut
}

interface Proprietes {
  lecon: LeconGrammaire
  /** Les mots à apprendre, au moins un. La liste ne change pas pendant l'exercice. */
  mots: Mot[]
  fini: () => void
}

/** Les mots inconnus d'un chapitre, avant ses règles : on les lit, puis on trouve le sens de chacun. */
export default function AvantLecon({ lecon, mots, fini }: Proprietes) {
  const { synchroniserMaintenant } = useApplication()
  const [groupes] = useState(() => enGroupes(mots))
  const [bloc] = useState(() => crypto.randomUUID())
  const [rang, setRang] = useState(0)
  /** Ce qui reste à trouver dans le groupe. Null pendant la lecture des mots. */
  const [file, setFile] = useState<Mot[] | null>(null)
  const [essai, setEssai] = useState(0)
  const [trouves, setTrouves] = useState(0)
  const juste = useRef(false)
  const groupe = groupes[rang]
  const adresse = '#/lecon/' + lecon.id

  const quitter = () => {
    void synchroniserMaintenant()
    sortirVers(adresse)
  }
  const repondu = (j: boolean) => {
    juste.current = j
    if (j) setTrouves(trouves + 1)
  }
  const continuer = () => {
    const reste = apresReponse(file!, juste.current)
    if (reste.length) {
      setFile(reste)
      setEssai(essai + 1)
    } else if (rang + 1 < groupes.length) {
      setRang(rang + 1)
      setTrouves(0)
      setFile(null)
    } else {
      void synchroniserMaintenant()
      fini()
    }
  }

  return (
    <div className="lecon mj avant-lecon" data-lecon="en-cours">
      <nav aria-label="Mots du chapitre">
        <button type="button" onClick={quitter}>‹ Retour au chapitre</button>
        {groupes.length > 1 && <span>Groupe {rang + 1} sur {groupes.length}</span>}
      </nav>
      {/* Chaque lecture reste visible, et toucher un mot n'écrit rien dans le journal. */}
      <Ecriture mode="lu" appui={false}>
        {file
          ? <>
            <div className="al-compteur">
              <p>Mots trouvés : {trouves} sur {groupe.length}</p>
              <div className="mj-segments" aria-hidden="true">
                {groupe.map((m, i) => <i key={m.id} data-etat={i < trouves ? 'juste' : undefined} />)}
              </div>
            </div>
            <Sens key={`${rang}-${essai}`} mot={file[0]} bloc={bloc} repondu={repondu} continuer={continuer} />
          </>
          : <Apprendre key={rang} groupe={groupe} restants={groupes.slice(rang).flat().length} suite={rang > 0} adresse={adresse}
            tester={() => { setFile(melanger(groupe)); setEssai(0) }} />}
      </Ecriture>
    </div>
  )
}

interface ProprietesApprendre { groupe: Mot[]; restants: number; suite: boolean; adresse: string; tester: () => void }

function Apprendre({ groupe, restants, suite, adresse, tester }: ProprietesApprendre) {
  const titre = useDebut()
  // Un double appui sur « Continuer » ne doit pas sauter la lecture du groupe suivant.
  const pret = useDelai('lecture')
  const commencer = () => { if (pret()) tester() }
  useTouches({ continuer: commencer })
  return (
    <>
      <h1 ref={titre} tabIndex={-1}>{suite && 'Encore '}{pluriel(restants, 'mot', 'mots')} à apprendre avant de commencer</h1>
      <p>{restants > groupe.length ? `Voici ${pluriel(groupe.length, 'mot', 'mots')} pour ce groupe. ` : ''}Lis, écoute et retiens le sens. Le test porte seulement sur le sens.</p>
      <ul className="al-mots">
        {groupe.map((m) => (
          <li key={m.id}>
            <div>
              <p lang="ja">{m.affixe && '～'}<MotEcrit mot={m} lu /></p>
              <p>{sensCourt(m)}</p>
            </div>
            <Ecouter mot={m} />
          </li>
        ))}
      </ul>
      <button type="button" className="mj-aller" onClick={commencer}>{groupe.length > 1 ? 'Tester ces mots' : 'Tester ce mot'}</button>
      <p className="al-dispense"><a href={adresse + '/test'}>Passer le test du chapitre</a>Une erreur maximum pour valider la leçon directement.</p>
    </>
  )
}

interface ProprietesSens { mot: Mot; bloc: string; repondu: (juste: boolean) => void; continuer: () => void }

/** Une tentative sur un mot : sa lecture est donnée, on cherche son sens. */
function Sens({ mot, bloc, repondu, continuer }: ProprietesSens) {
  const { mots, progression } = useApplication()
  const vise = useVise()
  const titre = useDebut()
  // « oreille » : la lecture n'est pas demandée, seulement le sens.
  const [etapes] = useState(() => etapesMot(mot, questionsMot(mot, mots, vise, { oreille: true })))
  const [debut] = useState(() => Date.now())
  const [erreur, setErreur] = useState(false)
  /** Deux appuis pendant l'enregistrement ne comptent que pour une réponse. */
  const note = useRef(false)
  const parti = useRef(false)
  const noter = async (juste: boolean) => {
    if (note.current) return false
    note.current = true
    try {
      await progression.ajouter({
        bloc, typeBloc: 'grammaire', element: cleLire(mot.id), resultat: juste ? 'su' : 'rate', duree: Math.min(Date.now() - debut, dureeMax('grammaire')),
      })
    } catch {
      note.current = false
      setErreur(true)
      return false
    }
    setErreur(false)
    repondu(juste)
    return true
  }
  const suite = () => {
    if (parti.current) return
    parti.current = true
    continuer()
  }
  return (
    <>
      <h1 ref={titre} tabIndex={-1} className="al-demande">{etapes[0].consigne}</h1>
      <CarteTest etapes={etapes} cle={cleLire(mot.id)} noter={noter} continuer={suite}
        correction={(choisi) => <CorrectionCarteMot type="sens" mot={mot} choix={etapes[0].choix.map((c) => c.cle)} choisi={choisi} />}>
        {() => (
          <div className="al-question">
            <p lang="ja">{mot.affixe && '～'}<MotEcrit mot={mot} lu /></p>
            <Ecouter mot={mot} />
          </div>
        )}
      </CarteTest>
      {erreur && <p role="alert">La réponse n’a pas été enregistrée. Réessaie.</p>}
    </>
  )
}
