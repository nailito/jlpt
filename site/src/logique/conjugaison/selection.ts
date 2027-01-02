import type { Forme, Tentative, Verbe } from './types'

/** Les verbes les plus courants ouvrent chaque famille : on découvre la règle avant le vocabulaire rare. */
const COMMUNS = new Set(('買う 待つ 帰る 切る 着る 飲む 読む 遊ぶ 死ぬ 書く 聞く 泳ぐ 急ぐ 話す 貸す 食べる 見る 起きる 寝る 教える '
  + 'する 来る 行く 使う 作る 持つ 呼ぶ 取る 洗う 開ける').split(' '))

/** Une famille vient d'être « rétablie » après ce nombre de réussites de suite : elle redevient une famille comme les autres. */
const RETABLIE = 2
/** Les réponses de la forme regardées pour ne pas insister sur une seule famille. */
const FENETRE = 8
/** Un verbe posé depuis moins de questions que cela, toutes formes confondues, laisse sa place aux autres. */
const REPOS = 10

/** 帰る, 切る, 走る : un godan qui ressemble à 食べる ou 見る. */
const fauxIchidan = (v: Verbe) => v.groupe === 'godan' && /[いきぎしじちにひびぴみりえけげせぜてでねへべぺめれ]る$/.test(v.kana)
const estPiege = (v: Verbe) => v.groupe === 'irregulier' || v.jp === '行く' || fauxIchidan(v)

function tirer<T>(liste: T[], poids: (x: T) => number, hasard: () => number): T {
  const valeurs = liste.map(poids)
  let reste = hasard() * valeurs.reduce((a, b) => a + b, 0)
  for (let i = 0; i < liste.length; i++) if ((reste -= valeurs[i]) < 0) return liste[i]
  return liste[liste.length - 1]
}

/** Ce que disent les réponses d'une famille. `ecart` : les questions posées depuis la dernière, toutes formes confondues. */
interface Bilan { ecart: number; rate: boolean; difficulte: number; recentes: number }

function bilanDe(reponses: { t: Tentative; i: number }[], total: number, recentes: number): Bilan {
  const derniere = reponses[reponses.length - 1]
  const suite = reponses.length - 1 - reponses.findLastIndex(({ t }) => !t.juste)
  // Les dernières réponses pèsent plus : une vieille erreur s'efface.
  let fautes = 0, somme = 0, poids = 1
  for (const { t } of reponses.slice(-5).reverse()) {
    somme += poids
    if (!t.juste) fautes += poids
    poids *= 0.6
  }
  return { ecart: total - 1 - derniere.i, rate: !derniere.t.juste, difficulte: suite >= RETABLIE ? 0 : fautes / somme, recentes }
}

/**
 * Le prochain verbe à conjuguer. On choisit d'abord une famille, puis un verbe dedans : une famille nombreuse n'étouffe pas する ou 来る.
 *
 * - Famille ratée : elle revient après une ou deux autres questions, avec un autre verbe quand il y en a un.
 * - Elle garde un peu d'avance jusqu'à deux réussites de suite, puis redevient normale.
 * - Après deux reprises de suite, une autre famille passe, s'il y en a une.
 * - Une famille jamais vue passe plus souvent. Une famille trop présente dans les dernières réponses n'est plus prioritaire.
 *
 * Seules les réponses de la forme demandée disent si une famille est difficile. `historique` : de la plus ancienne à la plus récente.
 * `famille` doit rendre le même nom que celui gardé dans les réponses.
 */
export function choisirVerbe(forme: Forme, candidats: Verbe[], historique: Tentative[], famille: (verbe: Verbe) => string, hasard: () => number = Math.random): Verbe {
  if (!candidats.length) throw new Error('Aucun verbe à choisir')
  const total = historique.length, precedente = historique[total - 1]
  const autres = candidats.filter((v) => v.jp !== precedente?.verbe)
  const possibles = autres.length ? autres : candidats

  const familles = new Map<string, Verbe[]>()
  for (const v of possibles) {
    const f = famille(v)
    familles.set(f, [...(familles.get(f) ?? []), v])
  }
  const deLaForme = historique.map((t, i) => ({ t, i })).filter(({ t }) => t.forme === forme)
  const fenetre = deLaForme.slice(-FENETRE)
  const bilans = new Map<string, Bilan>()
  for (const f of familles.keys()) {
    const reponses = deLaForme.filter(({ t }) => t.famille === f)
    if (reponses.length) bilans.set(f, bilanDe(reponses, total, fenetre.filter(({ t }) => t.famille === f).length))
  }

  const choisie = choisirFamille([...familles.keys()], bilans, deuxReprises(deLaForme.map(({ t }) => t)), hasard)
  return choisirDans(familles.get(choisie)!, choisie, deLaForme, historique, hasard)
}

/** Les deux dernières questions reprenaient-elles déjà une famille ratée ? */
const deuxReprises = (reponses: Tentative[]) => reponses.length > 2 && [1, 2].every((n) => {
  const i = reponses.length - n
  return reponses.slice(0, i).findLast((t) => t.famille === reponses[i].famille)?.juste === false
})

function choisirFamille(noms: string[], bilans: Map<string, Bilan>, pause: boolean, hasard: () => number): string {
  // Jamais deux fois la même famille de suite, sauf s'il n'y en a qu'une.
  const ouvertes = noms.filter((f) => bilans.get(f)?.ecart !== 0)
  if (!ouvertes.length) return noms[0]
  // Avec peu de familles, chacune revient forcément plus souvent.
  const limite = Math.max(3, Math.ceil(2 * FENETRE / noms.length))
  const aReprendre = ouvertes.filter((f) => { const b = bilans.get(f); return b?.rate && b.recentes < limite })
    .sort((a, b) => bilans.get(b)!.ecart - bilans.get(a)!.ecart)
  // Une question est passée : une fois sur deux, on en attend une autre. Après deux, la famille revient.
  // Après deux reprises de suite, une place va aux autres : sinon, quand tout est faux, trois familles tournent en rond.
  if (!pause && aReprendre.length && (bilans.get(aReprendre[0])!.ecart >= 2 || hasard() < 0.5)) return aReprendre[0]
  const attente = new Set(aReprendre)
  const reste = ouvertes.filter((f) => !attente.has(f))
  return tirer(reste.length ? reste : ouvertes, (f) => {
    const b = bilans.get(f)
    if (!b) return 2.5
    return (1 + 2 * b.difficulte) * (b.ecart === 1 ? 0.5 : 1) * (b.recentes >= limite ? 0.3 : 1)
  }, hasard)
}

function choisirDans(verbes: Verbe[], nom: string, deLaForme: { t: Tentative }[], historique: Tentative[], hasard: () => number): Verbe {
  const reponses = deLaForme.filter(({ t }) => t.famille === nom).map(({ t }) => t)
  const derniere = reponses[reponses.length - 1]
  // Reprendre la règle, pas la réponse qu'on vient de lire.
  const differents = derniere && !derniere.juste ? verbes.filter((v) => v.jp !== derniere.verbe) : verbes
  const reussites = reponses.filter((t) => t.juste).length
  return tirer(differents.length ? differents : verbes, (v) => {
    const vu = historique.findLastIndex((t) => t.verbe === v.jp)
    const recent = vu >= 0 && historique.length - vu <= REPOS
    const ici = reponses.findLast((t) => t.verbe === v.jp)
    return (COMMUNS.has(v.jp) ? (reussites < 2 ? 4 : 1.5) : 1)
      * (estPiege(v) ? 1.6 : 1)
      * (recent ? 0.15 : 1)
      * (!ici ? 1.5 : ici.juste ? 1 : 2)
  }, hasard)
}
