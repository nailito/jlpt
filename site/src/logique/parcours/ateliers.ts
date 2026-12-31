import donnees from './ateliers.json' with { type: 'json' }
import { choix, construire, ecrire, ecoute, exercice, selon, type Pilote } from './format.ts'

type Chapitre = typeof donnees[number]

// Permutations stables pour relire une réponse enregistrée après interruption.
function permuter<T>(liste: T[], graine: number) {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i--) {
    graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0
    const j = (graine >>> 12) % (i + 1)
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
  }
  return copie
}

function clavier([base, demande, phrase, kana, pourquoi]: string[]) {
  const consigne = base.startsWith('un ') ? 'Utilise ' + base + '.' : 'Complète à partir de *' + base + '*.'
  const poli = /(?:ます|ました|ません|です)\]/.test(phrase)
  const variantes: Record<string, string[]> = {
    'いそがしいんです': ['忙しいのです', 'いそがしいのです'],
    'やすみなんです': ['休みなのです', 'やすみなのです'],
    'たべおわりました': ['食べおわりました'],
    'よみおわりました': ['読みおわりました'],
    'おかえりになりました': ['御帰りになりました'],
    'ごらんになりました': ['御覧になりました'],
    'おもちします': ['御持ちします'],
  }
  return ecrire(demande, phrase, consigne + (poli ? ' Termine à la forme polie.' : ''), kana, pourquoi, {}, variantes[kana])
}

function composer(mots: string[], fr: string, raison: string, graine: number, variantes: string[] = []) {
  const phrase = mots.join('') + '。'
  const tuiles = permuter(mots, graine)
  if ([phrase, ...variantes].includes(tuiles.join('') + '。')) tuiles.reverse()
  return construire(fr, tuiles.join(' '), phrase, raison, variantes)
}

function creer(c: Chapitre): Pilote {
  const pages: Pilote['pages'] = [], comprehension: Pilote['comprehension'] = [], exercices: Pilote['fin']['exercices'] = []
  for (const u of c.unites) {
    const { id, dire, piege } = u
    const n = [...id].reduce((v, s) => Math.imul(v, 31) + s.charCodeAt(0), 0)
    const propositions = permuter(dire.choix, n)
    const erreurs = Object.fromEntries(dire.raisons.map((r, i) => [propositions.indexOf(dire.choix[i + 1]), r]))
    const options = n & 1 ? [piege.faux, piege.juste] : [piege.juste, piege.faux]
    const contraste = choix(u.intention, options, options.indexOf(piege.juste), piege.pourquoi)
    const situation = choix(dire.situation, propositions, propositions.indexOf(dire.choix[0]), dire.pourquoi, '', undefined, selon(dire.pourquoi, erreurs))
    const reponse = u.saisie[2].match(/\[(.+?)\]/)![1]
    const modeles = u.exemples.filter(e => !e.jp.includes(reponse))
    const premiere = modeles[0]
    if (!premiere || u.exemples.length < 2) throw new Error('Modèles insuffisants pour ' + id)
    const onglets = (liste: typeof modeles) => liste.map((e, i) => ({ ...e, onglet: 'Ex. ' + (i + 1) }))
    pages.push({
      titre: u.titre, texte: u.quand, exemples: onglets([premiere]),
      exercices: [exercice('Écrire la forme', id, clavier(u.saisie), clavier(u.bis))],
    }, {
      titre: 'Quelle formulation choisir ?', texte: u.nuance, exemples: onglets(u.exemples.filter(e => e !== premiere)),
      exercices: [exercice('En situation', id, situation)],
    }, {
      titre: 'À toi de jouer',
      exercices: [exercice('La nuance', id, contraste),
        exercice('Construire la phrase', id, composer(u.groupes, u.fr, u.quand, n), clavier(u.bis))],
    })
    const interpretations = permuter(u.choix, n + 47)
    comprehension.push(exercice('Écoute · ' + (comprehension.length + 1), id, ecoute(u.question, interpretations, interpretations.indexOf(u.choix[0]), u.preuve, u.indice)))
    exercices.push(exercice(u.titre, id, composer(u.morceaux, u.objectif, u.nuance, n + 2, u.autres)))
  }
  return {
    id: c.id, introduction: c.situation, objectif: c.objectif,
    etapes: ['Travaille une forme à la fois.', c.situation, 'Repère les nuances à l’oreille.', 'Construis les phrases du chapitre.'],
    pages, dialogue: { titre: c.titre, consigne: c.situation, onglets: c.onglets },
    comprehension, fin: { titre: 'À toi de parler', exercices }, nbObjectifs: exercices.length,
    lexique: Object.fromEntries(Object.entries(c.lexique).map(([m, [lu, sens]]) => [m, [lu, sens] as [string, string]])),
    couleurs: [['と', 'なら', 'ても', 'ので', 'ながら', 'までに', 'ように', 'そうです', 'はず', 'ばかり', 'ところ', 'しか', 'つもり', 'まま'], ['ない', 'ません', 'ありません', 'のに', 'し', 'ほうがいいです']],
  }
}

export const ateliers = donnees.map(c => ({ titre: c.titre, pilote: creer(c) }))
