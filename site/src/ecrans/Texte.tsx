import { createContext, Fragment, useContext, useState, type ReactNode } from 'react'
import { ecrire, motConnu } from '../logique/ecriture'
import { surligner } from '../logique/explication'
import { avecLecture } from '../logique/niveaux'
import type { Mot, Phrase as PhraseMot } from '../logique/types'
import { useApplication } from './contexte'
import { Ecriture, useEcriture } from './Ecriture'

const JAPONAIS = /((?:｛[^｝]+｝|[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef])+)/

/** Un guillemet, « : » ou « ? » ne passe jamais seul à la ligne, et 20 000 n'est jamais coupé. */
const insecables = (t: string) => t.replace(/« /g, '«\u00a0').replace(/ (?=[»:;?!])/g, '\u00a0').replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0')

/** Texte français avec du japonais dedans : chaque passage japonais reçoit sa langue, pour les bons caractères sur iPhone. */
export function Texte({ children }: { children: string }) {
  // Une phrase japonaise entière, avec ses lectures.
  if (children.includes('｛') && !/[a-zà-ÿ]{2}/.test(children)) return <span lang="ja"><Japonais>{children}</Japonais></span>
  return <>{children.split(JAPONAIS).map((t, i) => (i % 2 ? <span key={i} lang="ja"><Morceaux>{t}</Morceaux></span> : insecables(t)))}</>
}

/** Texte japonais d'une question : 【…】 devient le mot visé, （　） le trou, ｛全部|ぜんぶ｝ un mot avec sa lecture au-dessus. */
export function Japonais({ children: brut }: { children: string }) {
  const { ecritures, mode } = useEcriture()
  const children = ecrire(brut, ecritures, mode)
  // Phrase en kana, avec des espaces entre les mots : un mot n'est jamais coupé en fin de ligne.
  if (/[^（]\u3000/.test(children) && children.split(/[\u3000、。「」（）【】？]/).every((m) => m.length < 15)) return <span className="mots-separes"><Morceaux>{children}</Morceaux></span>
  return <Morceaux>{children}</Morceaux>
}

/** Ce qui prend la place du trou （　）, par exemple un champ où écrire. */
export const ContexteTrou = createContext<ReactNode>(null)

function Morceaux({ children }: { children: string }) {
  const trou = useContext(ContexteTrou)
  return (
    <>
      {children.split(/(⟦.+?⟧|【.+?】|（　）|＿＿|★|〔\d〕|｛.+?｝)/).map((t, i) => {
        if (t.startsWith('【')) return <mark key={i} data-role="cible"><Japonais>{t.slice(1, -1)}</Japonais></mark>
        if (t.startsWith('⟦')) return <mark key={i} data-role="preuve"><Morceaux>{t.slice(1, -1)}</Morceaux></mark>
        if (t.startsWith('｛')) {
          const [mot, lecture] = t.slice(1, -1).split('|')
          return <MotLu key={i} kanji={mot} lecture={lecture} />
        }
        if (t.startsWith('〔')) return <span key={i} data-role="autre-trou">{t}</span>
        if (t === '（　）' && trou) return <Fragment key={i}>{trou}</Fragment>
        if (t === '（　）' || t === '＿＿') return <span key={i} data-role="trou" role="img" aria-label="trou">{t}</span>
        if (t === '★') return <span key={i} data-role="etoile" role="img" aria-label="place à trouver">{t}</span>
        return t
      })}
    </>
  )
}

/** ｛昨日|きのう｝ : la lecture au-dessus, sauf pour un mot connu. Un appui la montre. */
function MotLu({ kanji, lecture }: { kanji: string; lecture: string }) {
  const { ecritures, mode, appui } = useEcriture()
  const { progression } = useApplication()
  const [vue, setVue] = useState(false)
  const connu = vue ? null : motConnu(kanji, lecture, ecritures, mode)
  if (connu === null) return <ruby>{kanji}<rp>（</rp><rt>{lecture}</rt><rp>）</rp></ruby>
  if (!appui) return kanji
  const voir = () => {
    setVue(true)
    void progression.regarder(connu)
  }
  return (
    <span role="button" tabIndex={0} className="mot-connu" title="Voir la lecture" onClick={voir}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); voir() } }}>{kanji}</span>
  )
}

/** Un mot, avec sa lecture au-dessus quand elle est donnée. */
export function MotEcrit({ mot, lu }: { mot: Mot; lu: boolean }) {
  return lu ? <Ecriture mode="lu"><Morceaux>{avecLecture(mot)}</Morceaux></Ecriture> : <>{mot.ecriture}</>
}

/** La phrase d'exemple d'un mot, avec ses lectures quand elle en a. */
export function Exemple({ de }: { de: PhraseMot }) {
  return <span lang="ja"><Japonais>{de.lu ?? de.jp}</Japonais></span>
}

export function Phrase({ children }: { children: string }) {
  return <p data-role="phrase" lang="ja"><Japonais>{children}</Japonais></p>
}

interface ProprietesTexte {
  children: string
  /** Passages à surligner, une fois la réponse donnée. */
  preuves?: string[]
  /** Absent pour le japonais. */
  langue?: 'fr'
}

/** Un prix, une heure ou un nombre tient sur une ligne. */
const estCourt = (c: string) => /\d/.test(c) && !c.includes('（') && c.replace(/｛(.+?)\|.+?｝|[⟦⟧]/g, '$1').length <= 8

/** Texte ou document à lire. Les lignes avec ｜ qui se suivent forment un tableau. */
export function TexteALire({ children, preuves = [], langue }: ProprietesTexte) {
  const Ligne = langue ? Texte : Japonais
  const parties: { tableau: boolean; lignes: string[] }[] = []
  for (const brute of children.split('\n')) {
    const l = preuves.length ? surligner(brute, preuves) : brute
    const tableau = l.includes('｜')
    // En français, un paragraphe par ligne.
    if (parties.at(-1)?.tableau === tableau && (tableau || !langue)) parties.at(-1)!.lignes.push(l)
    else parties.push({ tableau, lignes: [l] })
  }
  return (
    <div data-role="texte" lang={langue ?? 'ja'}>
      {parties.map((p, i) => p.tableau
        ? <div key={i} className="tableau"><table><tbody>{p.lignes.map((l, j) => <tr key={j}>{l.split('｜').map((c, k) => <td key={k} data-court={estCourt(c) || undefined}><Ligne>{c}</Ligne></td>)}</tr>)}</tbody></table></div>
        : <p key={i}><Ligne>{p.lignes.join('\n')}</Ligne></p>)}
    </div>
  )
}
