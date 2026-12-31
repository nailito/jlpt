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

type Unite = Chapitre['unites'][number]
const clavier = (c: Unite['saisie']) => ecrire(c.demande, c.phrase, c.consigne, c.kana, c.pourquoi, {}, c.autres)

function composer({ mots, fr, pourquoi, autres }: Unite['constructions']['test'], graine: number) {
  const phrase = mots.join('') + '。'
  const tuiles = permuter(mots, graine)
  if ([phrase, ...autres].includes(tuiles.join('') + '。')) tuiles.reverse()
  return construire(fr, tuiles.join(' '), phrase, pourquoi, autres)
}

function comparer({ intention, juste, faux, pourquoi }: Unite['contraste'], justeEnPremier: boolean) {
  return choix(intention, justeEnPremier ? [juste, faux] : [faux, juste], justeEnPremier ? 0 : 1, pourquoi)
}

function creer(c: Chapitre): Pilote {
  const pages: Pilote['pages'] = [], comprehension: Pilote['comprehension'] = [], exercices: Pilote['fin']['exercices'] = []
  for (const u of c.unites) {
    const { id, dire, constructions } = u
    const n = [...id].reduce((v, s) => Math.imul(v, 31) + s.charCodeAt(0), 0)
    const propositions = permuter(dire.choix, n)
    const erreurs = Object.fromEntries(dire.raisons.map((r, i) => [propositions.indexOf(dire.choix[i + 1]), r]))
    const situation = choix(dire.situation, propositions, propositions.indexOf(dire.choix[0]), dire.pourquoi, '', undefined, selon(dire.pourquoi, erreurs))
    const onglets = (liste: Unite['exemples']) => liste.map((e, i) => ({ ...e, onglet: 'Ex. ' + (i + 1) }))
    pages.push({
      titre: u.titre, texte: u.quand, exemples: onglets(u.modeles),
      exercices: [exercice('Écrire la forme', id, clavier(u.saisie), clavier(u.bis))],
    }, {
      titre: 'Quelle formulation choisir ?', texte: u.nuance, exemples: onglets(u.exemples),
      exercices: [exercice('En situation', id, situation)],
    }, {
      titre: 'À toi de jouer',
      // Chaque reprise change de situation et teste encore la même chose.
      exercices: [exercice('La nuance', id, comparer(u.piege, !(n & 1)), comparer(u.contraste, !(n & 2))),
        exercice('Construire la phrase', id, composer(constructions.test, n), composer(constructions.reprise, n + 5))],
    })
    const interpretations = permuter(u.choix, n + 47)
    comprehension.push(exercice('Écoute · ' + (comprehension.length + 1), id, ecoute(u.question, interpretations, interpretations.indexOf(u.choix[0]), u.preuve, u.indice)))
    exercices.push(exercice(u.titre, id, composer(constructions.finale, n + 2)))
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
