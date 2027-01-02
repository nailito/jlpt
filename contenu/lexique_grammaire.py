"""Repère les mots du catalogue (mots.json) dans une phrase japonaise, pour les leçons et révisions de grammaire.

    from lexique_grammaire import Lexique
    Lexique(mots).reperer("｛明日|あした｝、｛私|わたし｝がご｛連絡|れんらく｝（　）。")

Un mot oublié vaut mieux qu'un mot inventé : un faux positif pourrait bloquer une leçon. En cas de doute, rien n'est rendu.
Le découpage vient de SudachiPy. Une lecture donnée par la phrase (｛漢字|かんじ｝ ou ‹漢字|かんじ›) prime toujours sur la sienne.
Ne sont pas rendus : particules, auxiliaires, préfixes et suffixes, noms propres hors catalogue, noms purement
grammaticaux (こと, はず, ため…), et les verbes employés comme auxiliaires (食べている, お待ちください, 勉強する…).

Lancer avec : uv run --offline --with sudachipy==0.7.0 --with sudachidict_core==20261015 python …
"""
import re
from collections import defaultdict, namedtuple

from sudachipy import dictionary, tokenizer

LECTURE = re.compile(r"[｛‹]([^｛｝‹›|]+)\|([^｛｝‹›|]+)[｝›]")
TROU = re.compile(r"[（(][\s　0-9０-９]*[）)]|[＿_★]+")
KANJI = re.compile("[㐀-鿿々〆]")
HIRAGANA = re.compile("[ぁ-ゖ]+")
MARQUE = "。"  # Remplace un trou : Sudachi y coupe toujours, et aucun mot ne peut l'enjamber.

# Entrées du catalogue qui sont elles-mêmes de la grammaire : les points de grammaire les enseignent déjà.
GRAMMAIRE = set("""お ご と より だけ など くらい ずつ ばかり ほど がる すぎ たち さん ちゃん くん さま まま よると ついて やすい
にくい だす おわる かもしれない こと よう ため はず つもり わけ きり ふり とたん せい おかげ ころ おき よる ございます いけない なし
ほう""".split())
# Noms pleins ailleurs, grammaticaux dès qu'une proposition ou un nom les précise (行くとき, 日本のうち).
NOMS_OUTILS = {"とき", "うち", "ところ", "もの", "くせ", "とおり", "さいちゅう", "かわり", "たび", "かぎり"}
# Verbes figés dans une tournure : に関して, に対する, にしたがって, に比べて, を通じて.
TOURNURES = {"かんする", "たいする", "もとづく", "したがう", "つれる", "ともなう", "わたる", "つうじる", "くらべる", "かぎる", "おける", "とる",
             "くわえる", "つく", "はんする"}
# Verbes et adjectifs qui servent aussi d'auxiliaires, par leur forme du dictionnaire en kana.
AUXILIAIRES = set("""いる ある おる みる くる いく しまう おく くれる もらう あげる やる くださる ください いただく さしあげる いらっしゃる
ござる まいる なる する いたす なさる できる いい よい ほしい ない よろしい はじめる おわる つづける だす すぎる
いける かまう すむ たまる おいで""".split())
# Ces verbes, collés à un autre verbe, ne font que préciser son déroulement (食べ始める).
DEROULEMENT = {"はじめる", "おわる", "つづける", "だす", "すぎる", "あう", "なおす", "きる", "かける", "やすい", "にくい", "きれる", "なさる"}
EXCLUS = {"違いない|ちがいない"}  # N'existe que dans に違いない.
FORMELS = {"こと", "よう", "はず", "わけ", "つもり", "ほう", "もの", "ため", "とき"}
TITRES = {"さん", "くん", "ちゃん", "さま", "氏", "君", "様"}
# Ces graphies désignent aussi une quantité : 十分 (dix minutes), 一杯 (un verre, même lecture que « plein »).
# 方 est tantôt une personne (かた), tantôt un côté ou un point de grammaire (ほう). Seule la lecture tranche.
AMBIGUS = {"十分": "じゅうぶん", "一杯": "", "方": "かた"}
# Deux lectures du même niveau, dont une seule est neutre.
USUELLES = {"私": "わたし"}
# Au-delà, une suite de hiragana sans kanji, espace ni ponctuation se découpe mal : わたしはいしゃ contient はいしゃ.
LONGUEUR_SURE = 8
VIDES = ("助詞", "助動詞", "接頭辞", "接尾辞", "補助記号", "記号", "空白")
NOMINAUX = {"名詞", "形状詞", "副詞"}
# Changements de son devant un compteur ou à la fin d'un nombre : 三本, 一杯, 六分.
INITIALES = str.maketrans("がぎぐげござじずぜぞばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそはひふへほはひふへほ")
VARIANTES = {a: [b for b in map(chr, INITIALES) if INITIALES[ord(b)] == ord(a)] for a in map(chr, INITIALES.values())}
NOM = ("名詞", "普通名詞", "一般", "*", "*", "*")
CLASSES_VARIABLES = ("動詞", "形容詞")

Jeton = namedtuple("Jeton", "surface lemme norme lecture pos debut fin donnee colle")
Entree = namedtuple("Entree", "id ecriture graphies lecture niveau affixe classes conjugaisons normes")


def hiragana(texte):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in texte)


def classe(pos):
    return "nominal" if pos[0] in NOMINAUX else pos[0]


def conjugaison(pos):
    """五段-カ行, 上一段… : sépare いる (要る) de いる (居る)."""
    return pos[4] if pos[0] == "動詞" else ""


def lire(texte):
    """Texte nu, et lectures données : {début: (fin, lecture)}. Les trous deviennent des coupures."""
    nu, lectures, fin = "", {}, 0
    texte = TROU.sub(MARQUE, texte)
    for m in LECTURE.finditer(texte):
        nu += texte[fin:m.start()]
        lectures[len(nu)] = len(nu) + len(m[1]), hiragana(m[2])
        nu += m[1]
        fin = m.end()
    return nu + texte[fin:], lectures


class Lexique:
    def __init__(self, mots):
        self._dico = dictionary.Dictionary(dict="core")
        creer = getattr(self._dico, "tokenizer", None) or self._dico.create
        self._sudachi = creer()
        self._suites, self._normes = defaultdict(list), defaultdict(list)
        self._lectures, self._longueur = defaultdict(list), 1
        entrees = [self._entree(m) for m in mots]
        for e in entrees:
            self._lectures[e.lecture].append(e)
            if e.id in EXCLUS or e.lecture in GRAMMAIRE and (e.affixe or not KANJI.search(e.ecriture)):
                continue
            # La lecture en kana ne sert qu'aux suites de plusieurs mots : un mot seul en kana passe par sa norme.
            longues = len(e.lecture) > 3 or any(len(self._decouper(g)) > 1 for g in e.graphies)
            for forme in dict.fromkeys([*e.graphies, e.lecture]):
                jetons = self._decouper(forme)
                cle = (forme,) if len(jetons) == 1 and self._radical(jetons[0]) else self._cle(jetons)
                if forme not in e.graphies and (len(cle) == 1 or not longues):
                    continue  # 板 (いた) ne doit pas se cacher dans い + た.
                if e not in self._suites[cle]:
                    self._suites[cle].append(e)
                # おっしゃる peut être analysé en deux morceaux isolément et en un seul
                # verbe dans une phrase. Indexer aussi le lemme dans ce second cas.
                if len(cle) > 1 and forme in e.graphies and jetons[0].pos[0] == "動詞" and jetons[-1].pos[0] == "助動詞":
                    self._suites[(forme,)].append(e)
                self._longueur = max(self._longueur, len(cle))
                # « ゆっくりと » et « すぐに » s'emploient aussi sans leur particule.
                if len(jetons) == 2 and jetons[0].pos[0] == "副詞" and jetons[1].surface in "とに":
                    self._normes[jetons[0].norme].append(e)
            for n in e.normes:
                self._normes[n].append(e)

    def _entree(self, mot):
        graphies = list(dict.fromkeys([mot["ecriture"], mot["id"].split("|")[0]]))
        seuls = [j[0] for j in map(self._decouper, graphies) if len(j) == 1]
        classes, normes = {classe(j.pos) for j in seuls}, {j.norme for j in seuls}
        if any(self._radical(j) for j in seuls):  # 行き, 泳ぎ : des noms, à ne pas confondre avec 行きます.
            classes, normes = {"nominal"}, set(graphies)
        return Entree(mot["id"], mot["ecriture"], graphies, hiragana(mot["lecture"]), mot["niveau"],
                      bool(mot.get("affixe")), classes, {conjugaison(j.pos) for j in seuls} - {""}, normes)

    @staticmethod
    def _radical(jeton):
        return jeton.pos[0] == "動詞" and jeton.surface != jeton.lemme

    # Découpage

    def _decouper(self, texte, lectures=None, mode=tokenizer.Tokenizer.SplitMode.C, decalage=0):
        morceaux = self._sudachi.tokenize(texte, mode)
        jetons, precedent = [], None
        for m in morceaux:
            debut, fin = m.begin() + decalage, m.end() + decalage
            jetons.append(Jeton(m.surface(), m.dictionary_form(), m.normalized_form(), hiragana(m.reading_form()),
                                m.part_of_speech(), debut, fin, None, precedent == debut))
            precedent = fin
        return [j._replace(donnee=self._donnee(j, jetons, lectures)) for j in jetons] if lectures else jetons

    @staticmethod
    def _donnee(jeton, jetons, lectures):
        """Lecture du jeton d'après la phrase, None si elle ne dit rien, "" si elle ne se laisse pas découper."""
        lu, i, vue = "", jeton.debut, False
        while i < jeton.fin:
            if i in lectures and lectures[i][0] <= jeton.fin:
                fin, morceau = lectures[i]
                lu, i, vue = lu + morceau, fin, True
                continue
            for debut, (fin, lecture) in lectures.items():
                if debut <= i < fin:  # Un seul crochet pour plusieurs mots : ｛四月|しがつ｝.
                    dedans = [j for j in jetons if debut <= j.debut and j.fin <= fin]
                    return Lexique._partager(dedans, lecture).get(jeton.debut, "")
            lu, i = lu + hiragana(jeton.surface[i - jeton.debut]), i + 1
        return lu if vue else None

    @staticmethod
    def _partager(jetons, lecture):
        """Répartit une lecture entre des jetons : au plus un d'entre eux se lit autrement que Sudachi ne le dit."""
        lus = [j.lecture for j in jetons]
        solutions = []
        for k in range(len(lus)):
            avant, apres = "".join(lus[:k]), "".join(lus[k + 1:])
            milieu = lecture[len(avant):len(lecture) - len(apres)]
            if milieu and lecture == avant + milieu + apres:
                solution = [*lus[:k], milieu, *lus[k + 1:]]
                if solution not in solutions:
                    solutions.append(solution)
        if not solutions and any(j.pos[1] == "数詞" for j in jetons):  # 二十分 : にじゅっぷん change deux sons.
            solutions = [[]]
            for lu in lus:
                finales = {lu, lu[:-1] + "っ"}
                formes = {f for f in finales if f} | {c + f[1:] for f in finales if f for c in VARIANTES.get(f[0], "")}
                solutions = [[*s, f] for s in solutions for f in formes if lecture.startswith("".join(s) + f)]
            solutions = [s for s in solutions if "".join(s) == lecture]
        return {j.debut: lu for j, lu in zip(jetons, solutions[0])} if len(solutions) == 1 else {}

    @staticmethod
    def _cle(jetons):
        *debut, dernier = jetons
        return (*(j.surface for j in debut), dernier.lemme if dernier.pos[0] in CLASSES_VARIABLES else dernier.surface)

    # Accord entre un passage et une entrée

    def _se_lit(self, jetons, e):
        """La lecture du passage peut-elle être celle de l'entrée ? None : la phrase ne permet pas de le dire."""
        connues = [j.donnee for j in jetons]
        if "" in connues:
            return False
        surface = "".join(j.surface for j in jetons)
        if not KANJI.search(surface):
            lu, sure = hiragana(surface), True
        else:
            # Chaque kanji doit être lu par la phrase pour que l'on soit sûr.
            sure = all(j.donnee is not None and not KANJI.search(j.donnee) or not KANJI.search(j.surface) for j in jetons)
            lu = "".join(j.lecture if j.donnee is None else j.donnee for j in jetons)
        fin = jetons[-1]
        if fin.pos[0] in CLASSES_VARIABLES and e.lecture != lu:
            radical = e.lecture[:-1]
            if e.lecture.endswith("する"):
                radical = e.lecture[:-2]
            elif e.lecture.endswith("くる"):
                ok = lu.startswith(tuple(radical[:-1] + k for k in "くきこ")) if radical.endswith("く") else False
                return ok if ok or sure else None
            elif fin.pos[0] == "形容詞" and e.lecture == "いい":
                return lu.startswith(("いい", "よ"))
            ok = bool(radical) and lu.startswith(radical)
        else:
            ok = lu == e.lecture
        return ok if ok or sure else None

    def _accorde(self, jeton, e):
        """Même sorte de mot, et même conjugaison pour un verbe écrit en kana."""
        if e.classes and classe(jeton.pos) not in e.classes:
            return False
        if jeton.pos[0] == "動詞" and e.conjugaisons:
            # 眠れる vient de 眠る : Sudachi le dit par la norme, avec une autre conjugaison.
            return conjugaison(jeton.pos) in e.conjugaisons or jeton.norme != jeton.lemme and jeton.norme in e.normes \
                and conjugaison(jeton.pos).startswith("下一段") and jeton.lemme != e.lecture
        return True

    def _choisir(self, jetons, candidats):
        """La seule entrée possible pour ce passage, ou None."""
        surface = "".join(j.surface for j in jetons)
        lus = [(e, self._se_lit(jetons, e)) for i, e in enumerate(candidats) if e not in candidats[:i]]
        if KANJI.search(surface):
            # 山を下りる n'est pas 降りる, 手を挙げる n'est pas 上げる : il faut un kanji commun.
            lus = [(e, lu) for e, lu in lus if set(KANJI.findall(surface)) & set(KANJI.findall("".join(e.graphies)))
                   or not any(KANJI.search(g) for g in e.graphies)]
            surs = [e for e, lu in lus if lu]
            entier = all(j.donnee is not None for j in jetons if KANJI.search(j.surface))
            if entier:
                return self._seul(surs, jetons[-1].lemme if len(jetons) == 1 else surface)
            # Sans lecture dans la phrase, une graphie à plusieurs lectures reste douteuse.
            possibles = [e for e, lu in lus if lu is not False]
            exacts = [e for e, _ in lus if surface in e.graphies]
            if not possibles and len(exacts) == 1 and all(j.donnee is None for j in jetons):
                possibles = exacts  # 再来月 : Sudachi le lit autrement, mais le catalogue ne lui connaît qu'une lecture.
            if len(possibles) > 1:
                affichees = [e for e in possibles if KANJI.search(e.ecriture)]
                possibles = affichees if len(affichees) == 1 else self._courante(affichees)
                surs = possibles
            if len(possibles) == 1:
                e = possibles[0]
                return e if e in surs or len(KANJI.findall(surface)) > 1 else None
            return None
        # En kana : un homophone de même nature suffit à semer le doute.
        bons, norme = [e for e, lu in lus if lu], jetons[-1].norme
        if len(bons) > 1:
            bons = [e for e in bons if norme in e.graphies]
        if len(bons) != 1:
            return None
        e = bons[0]
        rivaux = [r for r in self._lectures[e.lecture] if r.id != e.id and not r.affixe
                  and (not r.classes or not e.classes or r.classes & e.classes)
                  and (r.conjugaisons & e.conjugaisons or not e.conjugaisons or not r.conjugaisons)
                  and not self._departage(e, r, norme)]
        return None if rivaux else e

    @staticmethod
    def _departage(e, rival, norme):
        """Le mot retenu s'écrit d'ordinaire en kana, et Sudachi n'a pas reconnu son rival écrit en kanji."""
        if norme in e.graphies and not any(KANJI.search(g) for g in rival.graphies):
            return True
        if norme in e.normes and e.niveau - rival.niveau > 1:
            return True  # きのう : 昨日, appris au N5, plutôt que 機能, appris au N3.
        return not any(KANJI.search(g) for g in e.graphies) and norme not in rival.graphies

    @staticmethod
    def _seul(entrees, surface):
        if len(entrees) > 1:
            entrees = [e for e in entrees if e.ecriture == surface] or [e for e in entrees if surface in e.graphies]
        return entrees[0] if len(entrees) == 1 else None

    @staticmethod
    def _courante(entrees):
        """La plus élémentaire des lectures, si elle est la seule de son niveau : 私 se lit わたし avant わたくし."""
        if any(KANJI.search(e.ecriture) and "動詞" in e.classes for e in entrees):
            return []  # 開いた : あいた et ひらいた sont aussi courants l'un que l'autre.
        usuelles = [e for e in entrees if USUELLES.get(e.ecriture) == e.lecture]
        if usuelles:
            return usuelles
        haut = max((e.niveau for e in entrees), default=0)
        entrees = [e for e in entrees if e.niveau == haut]
        return entrees if len(entrees) == 1 else []

    # Rôle dans la phrase

    def _est_outil(self, jetons, i, trou):
        """Le jeton i sert-il de grammaire ici ? trou : positions des trous dans le texte nu."""
        j = jetons[i]
        lemme = hiragana(j.lemme) if not KANJI.search(j.lemme) else self._lemme_lu(j)
        avant = jetons[i - 1] if i else None
        avant2 = jetons[i - 2] if i > 1 else None
        apres_trou = avant is not None and avant.surface == MARQUE and avant.debut in trou
        if j.pos[0] in VIDES or "助動詞語幹" in j.pos[1]:
            return True
        if j.surface in ("違い", "ちがい") and avant is not None and avant.surface == "に":
            return True  # に違いない
        if lemme in NOMS_OUTILS and j.pos[0] == "名詞" and not (KANJI.search(j.surface) and lemme in {"ところ", "もの"}):
            return apres_trou or avant is not None and (
                avant.pos[0] in ("動詞", "形容詞", "助動詞", "連体詞") or avant.surface in ("の", "な"))
        if j.pos[0] not in CLASSES_VARIABLES:
            return False
        if avant is None or avant.surface == MARQUE and not apres_trou:
            return lemme in {"ない", "する"}
        if lemme == "ある" and (avant.surface == "しか" or avant.surface in ("は", "も") and avant2 is not None and avant2.surface == "で"):
            return True  # 帰るしかありません, 元気なわけではありません
        if lemme == "いく" and "".join(t.surface for t in jetons[max(0, i - 3):i]) == "わけには":
            return True  # わけにはいかない
        if lemme == "いう" and avant.surface == "と" and not KANJI.search(j.surface) and (
                j.surface == "いう" or j.surface == "いっ" and i + 1 < len(jetons) and jetons[i + 1].surface == "て"):
            return True  # 「さくら」という店, 若いからといって
        if lemme == "すぎる" and avant.pos[0] in ("形容詞", "形状詞") and j.colle:
            return True  # 大きすぎる
        if lemme in TOURNURES and avant.surface in ("に", "を", "と") and self._figee(jetons, i, lemme):
            return True
        if lemme in DEROULEMENT and avant.pos[0] == "動詞" and avant.pos[5].startswith("連用形"):
            return True
        if lemme not in AUXILIAIRES:
            return False
        if apres_trou:
            return True
        # 食べている, 食べてもいい, 食べてはいけない
        k = i - 1
        while k > 0 and jetons[k].surface in ("は", "も"):
            k -= 1
        if jetons[k].pos[:2] == ("助詞", "接続助詞") or jetons[k].pos[0] == "助動詞" and lemme in {"ある", "ない", "いい", "よい"}:
            return True
        if lemme == "する":  # 勉強する, 静かにする, 食べたりする ; reste スポーツをする
            return avant.surface != "を"
        if lemme == "ください":
            return avant.surface != "を"
        if lemme == "くださる" and j.pos[5].startswith("命令形"):
            return avant.surface != "を"
        if lemme in {"いい", "よい", "よろしい"}:
            return avant.surface in ("と", "も", "ば") or avant.surface == "が" and avant2 is not None and \
                (avant2.lemme in ("ほう", "方"))
        # お帰りになる, ご連絡いたす, お願いできる
        for p in range(max(0, i - 4), i):
            if jetons[p].pos[0] == "接頭辞" and hiragana(jetons[p].surface) in ("お", "ご", "御") and \
                    lemme in {"なる", "いたす", "なさる", "くださる", "いただく", "できる"} and \
                    all(x.pos[0] in ("名詞", "動詞", "形状詞") or x.surface == "に" for x in jetons[p + 1:i]):
                return True
        if avant.pos[0] == "名詞" and "サ変可能" in avant.pos[2] and lemme in {"いたす", "なさる", "できる", "くださる", "いただく"}:
            return True
        # ことがある, ようになる, ことができる, はずがない
        if avant.surface in ("が", "は", "も", "に", "と", "の", "で") and avant2 is not None:
            base = avant2
            if hiragana(base.lemme) in FORMELS or base.lemme in ("事", "様", "物", "訳", "方"):
                return True
        if lemme == "ない":
            return avant.surface not in ("が", "は", "も") or avant2 is None or avant2.surface in ("で", "じゃ") \
                or avant2.pos[0] in CLASSES_VARIABLES
        if lemme == "なる" and avant.surface in ("と", "ば"):
            return True
        return lemme == "ある" and avant.surface == "で"

    @staticmethod
    def _figee(jetons, i, lemme):
        """に関して, に関する, にとって : la forme figée, et non 手に取った ou 駅に着いた."""
        avant, j = jetons[i - 1].surface, jetons[i]
        suite = jetons[i + 1].surface if i + 1 < len(jetons) else ""
        if lemme in {"とる", "つく"}:  # En kana seulement : 手に取って et 席に着いて sont de vrais verbes.
            return avant == "に" and suite in ("て", "で") and not KANJI.search(j.surface)
        if (lemme == "つうじる") != (avant == "を") or avant == "と":
            return False
        if lemme == "かぎる":
            return True
        return suite in ("て", "た") or j.pos[5].startswith(("連体形", "終止形", "連用形")) and lemme not in {"くらべる", "くわえる", "つれる"}

    @staticmethod
    def _mal_coupe(jetons, i):
        """Coupures en kana que Sudachi rate : はいりません pour は＋いりません, ほしがる, ておこう, はじめまして."""
        j, avant = jetons[i], jetons[i - 1] if i else None
        suite = [x.surface for x in jetons[i + 1:i + 3]]
        if KANJI.search(j.surface):
            return False
        if j.pos[0] == "動詞" and (suite[:1] and jetons[i + 1].lemme == "がる" or j.surface == "はじめ" and suite == ["まし", "て"]):
            return True
        if avant is None or not j.colle:
            return False
        return j.lemme == "はいる" and avant.pos[0] in ("名詞", "接尾辞") or j.pos[0] == "副詞" and avant.surface == "お"

    def _lemme_lu(self, j):
        """Forme du dictionnaire en kana d'un verbe écrit en kanji, d'après sa lecture."""
        lu = j.donnee or j.lecture
        kana = re.search(r"[ぁ-ゖ]*$", j.lemme)[0]
        kanji = len(j.surface) - len(re.search(r"[ぁ-ゖ]*$", j.surface)[0])
        suite = len(j.surface) - kanji
        if j.lemme in ("来る", "為る"):
            return "くる" if j.lemme == "来る" else "する"
        return (lu[:-suite] if suite else lu) + kana

    @staticmethod
    def _verbe_honorifique(jetons, i):
        """お＋radical＋に＋なる, ou お＋radical＋ください, する, いたす, できる."""
        if not i or jetons[i].pos[0] != "名詞" or jetons[i - 1].surface not in ("お", "御"):
            return False
        suite = [hiragana(j.lemme) for j in jetons[i + 1:i + 3]]
        return suite == ["に", "なる"] or suite[:1] in (["くださる"], ["ください"], ["する"], ["いたす"], ["できる"])

    def _nom_de_famille(self, jetons, i):
        """林さん, 森先生 : un nom propre, même quand Sudachi y voit un nom commun."""
        suivant = jetons[i + 1] if i + 1 < len(jetons) else None
        if suivant is None or not KANJI.search(jetons[i].surface):
            return False
        if hiragana(suivant.surface) not in TITRES and suivant.surface not in ("先生", "部長", "課長", "社長"):
            return False
        try:
            return any("人名" in m.part_of_speech()[2] for m in self._dico.lookup(jetons[i].surface))
        except AttributeError:
            return len(jetons[i].surface) < 3

    # Mot seul

    def _compteur(self, jetons, i):
        """Le jeton suit-il un nombre ?"""
        return i > 0 and (jetons[i - 1].pos[1] == "数詞" or jetons[i - 1].surface in ("何", "数")) and \
            ("助数詞" in jetons[i].pos[1] + jetons[i].pos[2])

    def _mot(self, jetons, i, trou):
        j = jetons[i]
        if self._compteur(jetons, i):
            lu = j.donnee if j.donnee is not None else j.lecture
            trouves = [e for e in self._suites.get((j.surface,), []) if e.affixe
                       and e.lecture.translate(INITIALES) == (lu or "").translate(INITIALES)]
            return trouves[0] if len(trouves) == 1 else None
        if self._est_outil(jetons, i, trou) or self._mal_coupe(jetons, i) or self._nom_de_famille(jetons, i):
            return None
        if j.pos[1] == "数詞":
            # 三 : Sudachi le ramène au chiffre 3, seule la graphie compte. 一 se lit aussi いっ devant un compteur.
            if not KANJI.fullmatch(j.surface):
                return None
            entrees = self._suites.get((j.surface,), [])
            if j.donnee is None and len(entrees) > 1:
                return None
            lu = j.donnee if j.donnee is not None else j.lecture
            trouves = [e for e in entrees
                       if e.lecture == lu or lu.endswith("っ") and e.lecture[:-1] == lu[:-1]]
            return trouves[0] if len(trouves) == 1 else None
        if self._verbe_honorifique(jetons, i):  # お帰りになる : le verbe 帰る, et non le nom 帰り.
            verbe = self._decouper(j.surface + "ます")[0]
            if verbe.pos[0] == "動詞" and verbe.surface == j.surface:
                j = verbe._replace(donnee=j.donnee, debut=j.debut, fin=j.fin)
        if j.surface == "今晩は":
            # Sudachi y voit toujours le salut ; suivi d'autre chose, c'est « ce soir ».
            suivant = jetons[i + 1] if i + 1 < len(jetons) else None
            if suivant is not None and suivant.pos[0] not in ("補助記号", "空白"):
                j = j._replace(surface="今晩", lemme="今晩", norme="今晩", lecture="こんばん", pos=NOM,
                               donnee=j.donnee and j.donnee[:-1])
        propre = j.pos[1] == "固有名詞"
        directs = [e for e in self._suites.get((j.lemme,), []) if not e.affixe or classe(j.pos) == "動詞"]
        if propre:
            return self._choisir([j], [e for e in directs if j.pos[2] == "地名"])
        if j.lemme == "行う" and j.surface == "行っ" and not j.donnee:
            return None  # いった ou おこなった
        if j.surface in AMBIGUS and j.donnee != AMBIGUS[j.surface]:
            return None
        if j.pos[0] in ("接続詞", "感動詞") and i and jetons[i - 1].pos[0] not in ("補助記号", "記号", "空白"):
            return None
        if j.lemme == "ある" and j.pos[0] == "連体詞":  # ある日 : « un certain », et non « il y a ».
            return next((e for e in directs if e.id == "ある|ある"), None)
        if not KANJI.search(j.surface) and len(j.surface) < 2 and j.pos[0] not in ("動詞", "感動詞"):
            return None
        if j.lemme == "よい" and j.surface != "よい" and not KANJI.search(j.surface):
            directs = self._suites.get(("いい",), [])  # よかった, よくない : いい à une autre forme.
            return self._choisir([j], directs)
        if j.surface == "ください":
            return self._choisir([j], self._suites.get(("ください",), []))
        candidats = [e for e in directs if self._accorde(j, e)]
        # Une graphie kana affichée par le catalogue peut cacher un autre mot : la norme de Sudachi doit concorder.
        if not KANJI.search(j.surface):
            candidats = [e for e in candidats if len(e.graphies) == 1 or j.norme in e.normes or j.norme == j.lemme]
        candidats += [e for e in self._normes.get(j.norme, []) if not e.affixe and e not in candidats and self._accorde(j, e)]
        return self._choisir([j], candidats)

    def _en_kana(self, morceau):
        """｛何|なに｝も et ご｛覧|らん｝になる, que le catalogue n'écrit qu'en kana."""
        if not any(KANJI.search(j.surface) for j in morceau) or morceau[-1].surface == "は":  # 今晩は n'est pas こんばんは.
            return None
        surfaces = [j.donnee or (j.lecture if KANJI.search(j.surface) else j.surface) for j in morceau[:-1]]
        dernier = morceau[-1].donnee or self._cle(morceau[-1:])[0]
        return [e for e in self._suites.get((*surfaces, dernier), []) if not any(KANJI.search(g) for g in e.graphies)]

    def _suite(self, jetons, i, trou):
        """Plus longue entrée faite de plusieurs jetons, découpée comme Sudachi la découpe seule."""
        for n in range(min(self._longueur, len(jetons) - i), 1, -1):
            morceau = jetons[i:i + n]
            if any(j.surface == MARQUE for j in morceau):
                continue
            candidats = self._suites.get(self._cle(morceau)) or self._en_kana(morceau)
            if not candidats and n == 2 and morceau[0].pos[0] == "接頭辞" and KANJI.search(morceau[0].surface):
                # 再＋来月 dans une phrase, mais 再来月 d'un bloc quand Sudachi le lit seul.
                candidats = self._suites.get((morceau[0].surface + morceau[1].surface,))
            if not candidats or candidats[0].affixe:
                continue
            suivant = jetons[i + n] if i + n < len(jetons) else None
            if morceau[-1].surface == "は" and suivant is not None and suivant.pos[0] not in ("補助記号", "空白"):
                continue  # 今晩は勉強する n'est pas こんばんは.
            if n == 2 and morceau[-1].surface == "か" and (suivant is None or suivant.pos[1] != "格助詞"):
                continue  # どこか行く ou どこか分からない : douteux.
            if morceau[-1].surface in ("が", "で", "と", "に", "も") and morceau[0].pos[0] not in ("副詞", "形状詞") and \
                    i and jetons[i - 1].pos[0] not in ("補助記号", "空白"):
                continue  # それと, だが : mot de liaison seulement en tête de proposition.
            if i and jetons[i - 1].pos[1] == "数詞" and morceau[0].pos[1] == "数詞":
                continue  # 十二日 n'est pas 二日.
            if i and jetons[i - 1].pos[0] not in ("補助記号", "空白") and \
                    (morceau[0].pos[0] in ("助詞", "助動詞", "接続詞") or
                     morceau[0].pos[0] in CLASSES_VARIABLES and self._est_outil(jetons, i, trou)):
                continue  # 辞書では, 月曜日だから, 寝てしまった : de la grammaire, et non では, だから, しまった.
            e = self._choisir(morceau, candidats)
            if e:
                return e, n
            if morceau[0].pos[1] == "数詞" and len(candidats) > 1:
                return None, -n  # 一日 : いちにち ou ついたち. Ses morceaux n'en diraient pas plus.
        return None, 1

    def reperer(self, texte):
        """Identifiants du catalogue présents dans la phrase, sans doublon, dans l'ordre."""
        nu, lectures = lire(texte)
        trou, pos = set(), 0
        for m in re.finditer(r"[｛‹]([^｛｝‹›|]+)\|[^｛｝‹›|]+[｝›]|" + TROU.pattern + "|.", texte, re.S):
            if TROU.fullmatch(m[0]):
                trou.add(pos)
            pos += len(m[1]) if m[1] else 1
        jetons = self._decouper(nu, lectures or None)
        trouves, i = [], 0
        while i < len(jetons):
            e, n = self._suite(jetons, i, trou)
            if n < 0:
                n = -n
            elif e is None:
                e = self._mot(jetons, i, trou)
                if e is None:
                    trouves += self._parties(jetons, i, lectures, trou)
            if e:
                if not self._noye(nu, jetons[i], jetons[i + n - 1], e):
                    trouves.append(e)
            i += n
        return list(dict.fromkeys(e.id for e in trouves))

    @staticmethod
    def _noye(nu, premier, dernier, e):
        """Mot court, écrit d'ordinaire en kanji, au milieu d'une longue suite de hiragana."""
        if len(e.lecture) > 3 or not KANJI.search(e.ecriture):
            return False
        suite = next((m for m in HIRAGANA.finditer(nu) if m.start() <= premier.debut and dernier.fin <= m.end()), None)
        return suite is not None and len(suite[0]) > LONGUEUR_SURE

    def _parties(self, jetons, i, lectures, trou):
        """会議室 : le composé manque au catalogue, mais 会議 s'y trouve. Jamais un kanji isolé ni un nom propre."""
        j = jetons[i]
        if j.pos[0] not in ("名詞", "動詞", "形容詞") or j.pos[1] in ("固有名詞", "数詞") or self._nom_de_famille(jetons, i):
            return []
        petits = self._decouper(j.surface, lectures or None, tokenizer.Tokenizer.SplitMode.A, j.debut) \
            if not lectures else self._petits(j, lectures)
        if len(petits) < 2:
            return []
        trouves = []
        for k, p in enumerate(petits):
            verbal = p.pos[0] in CLASSES_VARIABLES
            if len(p.surface) < 2 or p.pos[1] == "固有名詞" or verbal and k:
                continue
            e = self._mot(petits, k, trou)
            if e:
                trouves.append(e)
        return trouves

    def _petits(self, j, lectures):
        """Découpage court d'un jeton, avec les lectures de la phrase ramenées à sa position."""
        return self._decouper(j.surface, lectures, tokenizer.Tokenizer.SplitMode.A, j.debut)
