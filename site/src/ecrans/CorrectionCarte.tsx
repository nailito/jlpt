import { marquer } from '../logique/correction-mot'
import { kanjiExpliques, phrasesMot, raisonsKanji } from '../logique/explication'
import type { KanjiLecon, Lecon } from '../logique/lecons'
import { AUTRES_LECTURES, LECTURES_SEUL } from '../logique/lectures-mot'
import type { Mot } from '../logique/types'
import { useApplication } from './contexte'
import { LeMot } from './CorrectionMot'
import { LesKanji } from './Explication'
import { DansLaPhrase, Partie } from './PartiesCorrection'
import { Texte } from './Texte'
import { useFichesKanji } from './useLecons'

interface Proprietes { choix: string[]; raisons: string[]; choisi: string | null; ja: boolean }

const Ligne = ({ choix, raison, ja }: { choix: string; raison: string; ja: boolean }) =>
  <p>{ja ? <span lang="ja" className="choix-ja">{choix}</span> : <strong><Texte>{choix}</Texte></strong>} : <Texte>{raison}</Texte></p>

function Prise({ choix, raisons, choisi, ja }: Proprietes) {
  const rang = choix.indexOf(choisi ?? '')
  return rang > 0 && <Partie titre="Ta réponse"><Ligne choix={choix[rang]} raison={raisons[rang - 1]} ja={ja} /></Partie>
}

function Autres({ choix, raisons, choisi, ja }: Proprietes) {
  return choisi !== choix[0] && choix.some((c, i) => i > 0 && c !== choisi) && (
    <Partie titre="Les autres choix">
      {choix.slice(1).map((c, i) => c !== choisi && <Ligne key={c} choix={c} raison={raisons[i]} ja={ja} />)}
    </Partie>
  )
}

/** Un mot dans une leçon ou en révision : ta réponse si elle est fausse, le mot, ses kanji, sa phrase, puis les autres choix. Le même ordre que CorrectionMot. */
export function CorrectionCarteMot({ type, mot, choix, choisi }: { type: 'sens' | 'lecture' | 'ecriture'; mot: Mot; choix: string[]; choisi: string | null }) {
  const { mots, motsParId, kanji: fiches } = useApplication()
  const { contenu: lecons } = useFichesKanji()
  const parties = { choix, raisons: phrasesMot(type, mot, choix, mots), choisi, ja: type !== 'sens' }
  // Sans l'autre mot où sert le kanji : c'est souvent une carte à venir.
  const kanji = choisi === choix[0] ? [] : kanjiExpliques({ type: 'lecture_kanji', lien: `mot:${mot.id}` }, lecons ?? [], motsParId, fiches).map((k) => ({ ...k, autre: undefined }))
  return (
    <div className="details-correction correction-en-parties">
      <Prise {...parties} />
      <LeMot appris={{ ecriture: mot.ecriture, lecture: mot.lecture, sens: mot.sens.join(', ') }} mot={mot}>
        {AUTRES_LECTURES[mot.id] && <p>Il se lit aussi <span lang="ja">{AUTRES_LECTURES[mot.id].join('、')}</span>, avec le même sens.</p>}
        {LECTURES_SEUL[mot.id] && <p>Seul, il se lit aussi <span lang="ja">{LECTURES_SEUL[mot.id].join('、')}</span>. Dans un mot composé, la lecture dépend du mot.</p>}
        {mot.enKanji && <p>S’écrit parfois <span lang="ja">{mot.enKanji}</span>.</p>}
      </LeMot>
      <LesKanji kanji={kanji} />
      {mot.phrase && <DansLaPhrase jp={marquer(mot.phrase.lu ?? mot.phrase.jp, mot)} fr={mot.phrase.fr} tatoeba={mot.phrase.id} />}
      <Autres {...parties} />
    </div>
  )
}

/** Un kanji seul : chaque mauvais choix est le sens d'un autre kanji. */
export function CorrectionCarteKanji({ fiche, choix, lecons, choisi }: { fiche: KanjiLecon; choix: string[]; lecons: Lecon[]; choisi: string | null }) {
  const raisons = raisonsKanji(fiche, choix, lecons).map((r) => (r ? `${r.replace('c’est', 'c’est le sens de')}.` : 'c’est le sens d’un autre kanji.'))
  const parties = { choix, raisons, choisi, ja: false }
  return (
    <div className="details-correction correction-en-parties">
      <Prise {...parties} />
      <LesKanji kanji={[{ fiche, lectures: [...fiche.kun, ...fiche.on] }]} />
      <Autres {...parties} />
    </div>
  )
}
