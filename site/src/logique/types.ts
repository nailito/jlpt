/** « id » : numéro de la phrase sur Tatoeba. Absent quand la phrase a été écrite pour ce site. */
export interface Phrase {
  id?: number
  jp: string
  /** Pour un mot N5 : la même phrase, avec la lecture au-dessus de tous les kanji, comme à l'examen N5. */
  lu?: string
  fr: string
}

export interface Mot {
  id: string
  ecriture: string
  lecture: string
  niveau: 5 | 4 | 3
  sens: string[]
  kanji: string[]
  /** 沢山 pour un mot montré en hiragana, たくさん : dit seulement après la réponse. Voir contenu/ecritures.txt. */
  enKanji?: string
  /** Mot avec un kanji plus difficile que son niveau : niveau visé à partir duquel sa lecture est demandée. 0 : jamais (挨拶). Voir lectureDonnee. */
  lireDes?: 4 | 3 | 0
  /** Ce qui relie les kanji au sens, pour un mot qui en a au moins deux. Voir contenu/pourquoi-kanji.txt. */
  pourquoi?: string
  affixe?: true
  traductionAjoutee?: true
  phrase?: Phrase
  /** Une autre phrase, pour la correction des exercices de kanji. */
  exemple?: Phrase
}

export interface FicheKanji { sens: string[]; on: string[]; kun: string[]; niveau: 5 | 4 | 3; traits: number }

/**
 * Types d'exercice, avec le nom donné dans le vrai test :
 * vocabulaire 漢字読み, 表記, 文脈規定, 言い換え, 用法 ; grammaire 文の文法, 文の組み立て, 文章の文法 ;
 * lecture 短文, 中文, 長文, 情報検索 ; écoute 課題理解, ポイント理解, 概要理解, 発話表現, 即時応答.
 * 長文 et 概要理解 n'existent qu'à partir du N3.
 * « lecture » et « ecoute » tout court ne servent qu'au test de niveau.
 * « ecoute_dictee » n'existe pas à l'examen : recomposer une phrase entendue.
 */
export type TypeQuestion =
  | 'lecture_kanji' | 'orthographe' | 'contexte' | 'paraphrase' | 'usage'
  | 'forme' | 'ordre' | 'texte_trous'
  | 'lecture' | 'lecture_courte' | 'lecture_moyenne' | 'lecture_longue' | 'lecture_info'
  | 'ecoute' | 'ecoute_tache' | 'ecoute_points' | 'ecoute_generale' | 'ecoute_expression' | 'ecoute_reponse' | 'ecoute_dictee'

export interface Question {
  id: string
  type: TypeQuestion
  niveau: 5 | 4 | 3
  /** Carte à revoir en cas de faute. */
  lien?: string
  /** Texte à lire avant la question. 〔1〕 marque les trous des autres questions, ｜ sépare les cases d'un tableau. */
  texte?: string
  /** Questions posées sur le même texte. */
  groupe?: string
  /** Situation en français, à la place du dessin du vrai test. */
  situation?: string
  /** 【…】 entoure le mot visé, （　） marque un trou, ＿ et ★ les places à remplir. */
  phrase: string
  /** Le premier choix est le bon : l'écran les mélange. */
  choix: string[]
  /** Pourquoi le bon choix va ici. Présent, chaque choix a son explication écrite en entier. */
  pourquoi?: string
  /** Pourquoi chaque mauvais choix est faux, dans l'ordre, à partir du deuxième. */
  raisons: string[]
  explication: string
  /** Nom du fichier dans contenu/audio/, sans extension. */
  audio?: string
  /** Choix entendus et non écrits : leur rang dans « choix », dans l'ordre du son. */
  ordre?: number[]
  /** Phrase à remettre en ordre : le sens de chaque morceau, dans l'ordre de la phrase. « pourquoi » dit comment trouver cet ordre. */
  sensMorceaux?: string[]
  /** Écoute : la traduction de chaque phrase clé du dialogue. « explication » les donne en japonais, une par ligne. */
  cles?: string[]
  /** Dictée : les morceaux de la phrase, dans l'ordre entendu. */
  morceaux?: string[]
  /** Dictée : les morceaux en trop. « raisons » donne le sens de chacun. */
  pieges?: string[]
  /** Texte du dialogue, montré après la réponse. */
  script?: string
  /** Vocabulaire N5 et N4 : la phrase et les choix en kana, avec les kanji à côté, ‹昨日|きのう›. Voir ecriture.ts. */
  avecKanji?: { phrase?: string; choix?: (string | null)[] }
  /** Réservée au test de niveau. */
  test?: true
  /** Réservée aux examens blancs : jamais posée à l'entraînement avant. */
  examen?: true
}

export interface PointGrammaire { id: string; titre: string; niveau: 5 | 4 | 3; sens: string; formation: string; explication: string }

export type TypeBloc = 'revisions' | 'nouveaux' | 'tri' | 'grammaire' | 'questions' | 'lecture' | 'ecoute' | 'test'
/** « difficile » n'est plus donné : il reste dans d'anciennes réponses. */
export type Note = 'rate' | 'difficile' | 'su'
export type Resultat = Note | 'connu' | 'a_apprendre' | 'juste' | 'faux' | 'signale' | 'termine'

/** Une ligne du journal. Le journal est la seule source de vérité : on ajoute, on ne modifie jamais. */
export interface Entree {
  id: string
  appareil: string
  /** Date ISO en UTC. */
  date: string
  bloc: string
  typeBloc: TypeBloc
  /** Clé de carte (voir cartes.ts) ou de question (voir questions.ts), vide pour « termine ». */
  element: string
  resultat: Resultat
  /** Millisecondes. */
  duree: number
}

export interface Reglages {
  niveauVise: 'N5' | 'N4' | 'N3'
  objectif: number
  /** Plus demandée ni utilisée. Gardée car une ancienne version du site refuse des réglages sans elle. */
  dateExamen: string
  /** Redessiner les kanji confondus après une erreur d'écriture. Absent : oui. */
  retracer?: false
  /** Date ISO de la dernière modification : la plus récente l'emporte. */
  modifieLe: string
  /** Date ISO de la dernière remise à zéro : les réponses données jusque-là ne comptent plus. */
  repartirDe?: string
}

export const REGLAGES_DEPART: Reglages = { niveauVise: 'N4', objectif: 2, dateExamen: '2027-07-04', modifieLe: '1970-01-01T00:00:00.000Z' }
