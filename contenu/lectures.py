"""Prépare l'aide à la lecture des exercices d'entraînement, comme dans les sujets d'exemple officiels du JLPT.

Les phrases de vocabulaire du N5 et du N4 sont en kana, comme à l'examen. Une seconde version, « m5: », garde les kanji à côté :
‹昨日|きのう›. Le site montre l'une ou l'autre selon ce que la personne sait lire (site/src/logique/ecriture.ts).

Usage : uv run --with sudachipy --with sudachidict_core python contenu/lectures.py
Entrée : les exercices et les fiches, tels que questions.py les fabrique, les leçons de grammaire et les ateliers N4. Sortie : lectures.json, que questions.py relit.
À relancer quand questions.py dit qu'il manque des lectures. Relire ensuite les lignes nouvelles de lectures.json :
l'outil se trompe parfois, et les corrections se mettent dans lectures-corrections.json.
"""
import difflib, json, re, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from ateliers_n4 import assembler as assembler_ateliers  # noqa: E402
from lecons_grammaire import aider_lecons, tout_lire  # noqa: E402
from questions import COURANTS, SORTIE, aider_mots, aider_points, aides, assembler, phrases_entieres, sans_lectures  # noqa: E402
from sudachipy import dictionary, tokenizer  # noqa: E402

FICHES = json.loads((SORTIE / "kanji.json").read_text(encoding="utf-8"))
# Kanji laissés sans aide à chaque niveau.
NUS = {5: set(), 4: COURANTS | {"ヶ"}, 3: {k for k, f in FICHES.items() if f["niveau"] >= 4} | {"ヶ"}}
KANJI = re.compile("[㐀-鿿々ヶ]")
SUITES = re.compile("[㐀-鿿々ヶ]+|[^㐀-鿿々ヶ]+")
CHIFFRES = re.compile("[0-9０-９.,．，]+")
NOMBRES = "(?:いち|いっ|に|さん|よん|よ|ご|ろく|ろっ|なな|しち|はち|はっ|きゅう|く|じゅう|じゅっ|ひゃく|せん)+"
# Lecture d'un mot, d'un mot précédé d'un autre (« 前·mot »), entre deux mots (« 前·mot·後 »), ou d'un nombre avec son compteur (« =十分 »).
# Un mot cité seul dans une correction : « seul:昨夜 », ou « r3:辛い » pour un seul niveau, avec le texte à afficher. Deux lectures possibles : sans aide.
CORRECTIONS = json.loads((ICI / "lectures-corrections.json").read_text(encoding="utf-8"))
IRREGULIERS = {"上手", "下手", "大人", "今朝"}
COMPTEURS = "十人|時半|時間|時|年間|年|か月|月|人|枚|階|分|十分|冊|本|回|度|日|週間|歳|匹|台|杯|番|円|つ"
# Mots mal coupés par l'outil dans les phrases écrites en kana.
ESPACES = [("電話　ばんごう", "電話ばんごう"), ("ま　どの", "まどの"), ("なんよう　ひ", "なんようび"), ("このは　この", "この　はこの"), ("しゅ　くだい", "しゅくだい"), ("よくにて", "よく　にて"), ("のとにて", "のと　にて"), ("】　いのも", "】いのも"), ("】　こあり", "】こ　あり"), ("】のみました", "】　のみました"), ("】　ページ", "】ページ"), ("】　ばんの", "】ばんの"), ("】の　もとで　やすみ", "】の　したで　やすみ"),
           ("おあい　しま", "おあいしま"), ("おねがい　しま", "おねがいしま"), ("ひる　ごはん", "ひるごはん"), ("三　じゅっぷん", "三十ぷん"), ("三十ふん", "三十ぷん")]
# (mot, lecture) écrits en kanji sur le site. Sans ceux qu'une phrase écrit souvent en kana, ou que l'outil confond : 〜とき, 〜という, 〜ほうがいい, あげる, はじめまして.
MOTS = {(m["ecriture"], m["lecture"]) for m in json.loads((SORTIE / "mots.json").read_text(encoding="utf-8")) if KANJI.search(m["ecriture"])} - {
    ("時", "とき"), ("所", "ところ"), ("言う", "いう"), ("行く", "いく"), ("来る", "くる"), ("上がる", "あがる"), ("見る", "みる"),
    ("上げる", "あげる"), ("方", "ほう"), ("過ぎる", "すぎる"), ("後", "あと"), ("何", "なん"), ("始める", "はじめる"), ("下りる", "おりる")}
decoupe = dictionary.Dictionary(dict="core").create()
MODE = tokenizer.Tokenizer.SplitMode.C


def hira(t):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in t)


def lecture(mots, i):
    s, avant = mots[i].surface(), mots[i - 1].surface() if i else ""
    apres = mots[i + 1].surface() if i + 1 < len(mots) else ""
    for cle in (f"{avant}·{s}·{apres}", f"{avant}·{s}", f"{s}·{apres}·", s):
        if cle in CORRECTIONS:
            return CORRECTIONS[cle]
    if s == "何":
        return "なん" if apres in ("です", "で", "の", "だ", "と", "でし", "でしょう", "人", "回", "度", "分", "時", "時間", "年", "日", "か月", "冊", "枚", "番") else "なに"
    return hira(mots[i].reading_form())


def partager(mots, i):
    """Le mot en morceaux, avec la lecture de chaque suite de kanji : [("１", None), ("万", "まん")]."""
    s, lue = mots[i].surface(), lecture(mots, i)
    parts = SUITES.findall(s)
    if "/" in lue:  # « もの/かず » : une lecture par suite de kanji
        lues = iter(lue.split("/"))
        return [(p, next(lues) if KANJI.match(p) else None) for p in parts]
    motif = "".join("(.+?)" if KANJI.match(p) else NOMBRES if CHIFFRES.fullmatch(p) else re.escape(hira(p)) for p in parts)
    trouve = re.fullmatch(motif, lue)
    if not trouve or KANJI.search("".join(trouve.groups())):
        sys.exit(f"Lecture impossible : {s} {lue} dans {''.join(m.surface() for m in mots)}")
    lues = iter(trouve.groups())
    return [(p, next(lues) if KANJI.match(p) else None) for p in parts]


def au_dessus(texte, niveau):
    """食べます devient ｛食|た｝べます."""
    res, mots = "", list(decoupe.tokenize(texte, MODE))
    for i, m in enumerate(mots):
        s = m.surface()
        if all(k in NUS[niveau] for k in KANJI.findall(s)) and not (niveau > 3 and s in IRREGULIERS):
            res += s
            continue
        res += "".join(f"｛{p}|{l}｝" if l else p for p, l in partager(mots, i))

    def reunir(m):
        """Un nombre et son compteur forment un seul mot."""
        mot = m[1] + m[3]
        return f"｛{mot}|{CORRECTIONS.get(f"={mot}", m[2] + m[4])}｝"
    res = re.sub(rf"｛([一二三四五六七八九十百千]+)\|([^｝]+)｝｛({COMPTEURS})\|([^｝]+)｝", reunir, res)
    res = res.replace("｛一|いち｝か｛月", "｛一|いっ｝か｛月").replace("｛六|ろく｝か｛月", "｛六|ろっ｝か｛月")
    res = re.sub(r"｛何曜\|なんよう｝(?:｛日\|[^｝]+｝|日)", "｛何曜日|なんようび｝", res)
    # Le nombre reste nu à partir du N4 : seul 分 a sa lecture, qui dépend du nombre.
    res = re.sub(r"(?<=[二三四五])｛十分\|じゅっぷん｝", "十｛分|ぷん｝", res)
    return re.sub(r"(?<=[一三四六八十何013468])｛分\|ふん｝|(?<=[一三四六八十])｛分\|ぶん｝(?!の[一二三])", "｛分|ぷん｝", res)


def en_kana(texte, niveau):
    """新しい本を買う devient あたらしい　ほんを　かう. Le mot entre 【】 ne change pas."""
    res, dans, mots = "", False, list(decoupe.tokenize(texte.replace("（　）", "◯"), MODE))
    for i, m in enumerate(mots):
        s, nature = m.surface(), m.part_of_speech()
        if s == "】":
            res, dans = res + s, False
            continue
        espace = s in "【◯" or nature[0] not in {"助詞", "助動詞", "接尾辞", "補助記号", "空白"}
        if espace and i:
            p = mots[i - 1]
            avant = p.part_of_speech()
            espace = not (avant[0] == "接頭辞" or p.surface() in "「『"
                          or m.dictionary_form() == "する" and (avant[0] == "名詞" or p.surface() in "】◯")
                          or m.dictionary_form() in ("ない", "無い") and avant[0] == "形容詞"
                          or s == "なさい" or s == "そう" and avant[0] == "動詞" and avant[5].startswith("連用形")
                          or avant[1] == "数詞" and (nature[1] == "数詞" or nature[2] == "助数詞可能"))
        if espace and res and not dans:
            res += "　"
        if s == "【":
            res, dans = res + s, True
        elif s == "◯":
            res += "（　）"
        else:
            res += s if dans or all(k in NUS[niveau] for k in KANJI.findall(s)) else "".join(l or p for p, l in partager(mots, i))
    res = re.sub("([、。？！])　", r"\1", res)
    res = re.sub("([０-９]|　なん)　（　）", r"\1（　）", res)  # un compteur à trouver suit le nombre : 「２（　）」
    res = res.replace("０ふん", "０ぷん")
    for a, b in ESPACES:
        res = res.replace(a, b)
    return res


def morceaux_kana(m):
    """Un mot écrit en kana dans la phrase d'origine, avec les kanji que le site lui donne : きのう, かい(ました)."""
    s, base = m.surface(), hira(m.dictionary_form())
    mot = m.normalized_form()
    if (mot, base) not in MOTS or m.part_of_speech()[0] in {"助詞", "助動詞"} or m.surface() != hira(m.surface()):
        return None
    parts = SUITES.findall(mot)
    if len(parts) == 1:
        return [(mot, s)] if s == base else None
    if len(parts) == 2 and KANJI.match(parts[0]):  # 買う : か reste devant toutes les formes
        l = base[:len(base) - len(parts[1])]
        return [(parts[0], l), (s[len(l):], None)] if base.endswith(parts[1]) and s.startswith(l) and l else None
    return None


def remettre_kanji(texte, kana, niveau):
    """« きのう　がっこうへ　行きました » devient « ‹昨日|きのう›　‹学校|がっこう›へ　行きました » : le site montre l'une ou l'autre écriture.
    On suit la phrase en kana telle qu'elle est, corrections comprises : un mot qu'on n'y retrouve pas reste en kana."""
    lue, mots_lus, dans = "", [], False
    mots = list(decoupe.tokenize(texte.replace("（　）", "◯"), MODE))
    for i, m in enumerate(mots):
        s = m.surface()
        if s in "【】":
            dans = s == "【"
        kana_seul = None if dans or KANJI.search(s) else morceaux_kana(m)
        if not kana_seul and (s == "◯" or dans or all(k in NUS[niveau] for k in KANJI.findall(s))):
            lue += s
            continue
        for p, l in kana_seul or partager(mots, i):
            if l and KANJI.match(p):
                mots_lus.append((len(lue), len(lue) + len(l), p))
            lue += l or p
    k = kana.replace("（　）", "◯\0\0")
    places = [i for i, c in enumerate(k) if c not in "\u3000\0"]
    res = list(kana)
    for a, b, n in difflib.SequenceMatcher(None, lue, "".join(k[i] for i in places), autojunk=False).get_matching_blocks():
        for debut, fin, kanji in mots_lus:
            x, y = (places[b + min(max(r - a, 0), n - 1)] if n else 0 for r in (debut, fin - 1))
            if a <= debut and fin <= a + n and y - x == fin - debut - 1:
                res[x] = f"‹{kanji}|{res[x]}"
                res[y] += "›"
    marque = "".join(res)
    if re.sub(r"‹.+?\|(.+?)›", r"\1", marque) != kana:
        sys.exit(f"Kanji mal remis : {marque} / {kana}")
    return marque


def main():
    table = {}
    points, questions = assembler()
    for q in questions:
        for cle, texte in aides(q):
            texte, niveau = sans_lectures(texte), q["niveau"]
            tout = CORRECTIONS.get(cle, CORRECTIONS.get(f"seul:{texte}") if cle[0] == "r" else None)
            f = en_kana if cle[0] == "k" else au_dessus
            if tout:
                table[cle] = tout
            elif f is en_kana and q["type"] in ("paraphrase", "usage"):  # 【】 entoure toute la phrase, pas un mot de kanji à deviner
                m = re.fullmatch("(【?)(.+?)(】?)", texte)
                table[cle] = m[1] + f(m[2], niveau) + m[3]
            else:
                table[cle] = "\n".join("｜".join(f(c, niveau) for c in l.split("｜")) for l in texte.split("\n"))
            if cle[0] == "k" and not q.get("examen") and "‹" in (marque := remettre_kanji(re.sub("[【】]", "", texte) if q["type"] in ("paraphrase", "usage") else texte, table[cle], niveau)):
                table[f"m{cle[1:]}"] = marque

    def lire(t, niveau=5):
        cle = f"r{niveau}:{t}"
        table[cle] = CORRECTIONS.get(cle) or CORRECTIONS.get(f"seul:{t}") or "".join(au_dessus(x, niveau) for x in re.split("(（.*?）)", t))  # 以上（は） : « （は） » n'est pas la lecture
        return table[cle]
    aider_points(points, lire)
    for _, phrase in phrases_entieres(questions):
        lire(phrase)
    aider_mots(json.loads((SORTIE / "mots.json").read_text(encoding="utf-8")), lire)
    aider_lecons(*tout_lire(), lire)
    assembler_ateliers(lire)
    (ICI / "lectures.json").write_text(json.dumps(table, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
    print(len(table), "textes")


if __name__ == "__main__":
    main()
