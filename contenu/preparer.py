"""Prépare les mots et kanji N5-N4 pour le site.

Usage : python3 -I contenu/preparer.py [--rapport]
Entrées : contenu/sources/ et contenu/traductions.json
Sorties : site/public/contenu/mots.json, kanji.json
"""
import bz2, collections, csv, json, re, sys, tarfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
SRC = ICI / "sources"
SORTIE = ICI.parent / "site" / "public" / "contenu"
KANJI = re.compile(r"[一-龯々]")


# Coquilles relevées dans la liste d'origine : écriture|lecture -> forme correcte.
CORRECTIONS = {
    "ラジオカセ|ラジオカセ": ("ラジカセ", "ラジカセ"),
    "いくらても|いくらても": ("いくらでも", "いくらでも"),
    "いただく|頂く": ("いただく", "いただく"),
    "お金持ち|かねもち": ("お金持ち", "おかねもち"),
    "伯父|おじさん": ("伯父さん", "おじさん"),
    "堅|かたい": ("堅い", "かたい"),
    "建て|だて": ("建て", "だて"),
    "毎月|まいげつ": ("毎月", "まいつき"),
}
# Phrases de Tatoeba peu naturelles ou trop obscures, relevées à la relecture.
PHRASES_ECARTEES = {"5765380", "1106414", "74036", "79060", "137483", "193882", "233545", "235158", "738506", "1106413", "3697648", "5765378"}


def lire_tgz(nom):
    with tarfile.open(SRC / nom) as t:
        return json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))


def lire_tsv(nom):
    with bz2.open(SRC / nom, "rt", encoding="utf-8") as f:
        for ligne in f:
            yield ligne.rstrip("\n").split("\t")


def nettoyer(texte):
    return re.sub(r"[～~〜\s]|[(（].*?[)）]", "", texte)


def variantes(texte):
    return [nettoyer(v) for v in re.split(r"[;；、,/]", texte) if nettoyer(v)]


def lire_mots():
    vus = {}
    for niveau in (5, 4):
        with open(SRC / f"n{niveau}.csv", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                ecritures, lectures = variantes(r["expression"]), variantes(r["reading"])
                if not ecritures:
                    continue
                e = ecritures[0]
                l = lectures[0] if lectures else e
                e, l = CORRECTIONS.get(f"{e}|{l}", (e, l))
                if l.endswith("する") and not e.endswith("する"):
                    l = l[:-2]
                cle = f"{e}|{l}"
                if cle not in vus:
                    vus[cle] = dict(id=cle, ecriture=e, lecture=l, niveau=niveau, anglais=r["meaning"],
                                    affixe=bool(re.search(r"[～~〜]", r["expression"])))
    return list(vus.values())


def index_francais():
    par_forme = collections.defaultdict(list)
    for w in lire_tgz("jmdict-fre.tgz")["words"]:
        kana = {k["text"] for k in w["kana"]}
        sens = [[g["text"] for g in s["gloss"] if g["lang"] == "fre"] for s in w["sense"]]
        sens = [s for s in sens if s]
        if not sens:
            continue
        commun = any(k.get("common") for k in w["kanji"] + w["kana"])
        for k in {x["text"] for x in w["kanji"]} | kana:
            par_forme[k].append((kana, sens, commun))
    return par_forme


def trouver_sens(mot, index):
    """Renvoie (sens, nombre d'entrées possibles)."""
    for e, l in ((mot["ecriture"], mot["lecture"]), (re.sub("する$", "", mot["ecriture"]), re.sub("する$", "", mot["lecture"]))):
        c = [x for x in index.get(e, []) if l in x[0]]
        c.sort(key=lambda x: not x[2])
        if c:
            sens = []
            for groupe in c[0][1][:2]:
                for g in groupe[:3]:
                    if g not in sens:
                        sens.append(g)
            return sens[:4], len(c)
    return [], 0


def lire_kanji():
    niveaux = json.loads((SRC / "kanji-niveaux.json").read_text(encoding="utf-8"))
    voulus = {k: v["jlpt_new"] for k, v in niveaux.items() if v.get("jlpt_new") in (5, 4)}
    res = {}
    for c in lire_tgz("kanjidic2-all.tgz")["characters"]:
        k = c["literal"]
        if k not in voulus:
            continue
        g = c["readingMeaning"]["groups"]
        lect = [r for x in g for r in x["readings"]]
        res[k] = dict(sens=[m["value"] for x in g for m in x["meanings"] if m["lang"] == "fr"][:4],
                      on=[r["value"] for r in lect if r["type"] == "ja_on"][:3],
                      kun=[r["value"] for r in lect if r["type"] == "ja_kun"][:4],
                      niveau=voulus[k], traits=c["misc"]["strokeCounts"][0])
    return res


def lire_phrases():
    liens = {}
    for a, b in lire_tsv("liens.tsv.bz2"):
        liens.setdefault(a, b)
    jp = {i: t for i, _, t in lire_tsv("jpn.tsv.bz2") if i in liens and i not in PHRASES_ECARTEES and 6 <= len(t) <= 28}
    voulus = {liens[i] for i in jp}
    fr = {i: t for i, _, t in lire_tsv("fra.tsv.bz2") if i in voulus}
    return sorted(((i, t, fr[liens[i]]) for i, t in jp.items() if liens[i] in fr), key=lambda x: (len(x[1]), int(x[0])))


SUITES = {"う": "わいうえおっ", "く": "かきくけこいっ", "ぐ": "がぎぐげごい", "す": "さしすせそ", "つ": "たちつてとっ",
          "ぬ": "なにぬねのん", "ぶ": "ばびぶべぼん", "む": "まみむめもん", "る": "らりるれろっまてたなよ", "い": "いくかけそさ"}
# Mots en kana qui apparaissent souvent à l'intérieur d'un autre mot.
SANS_PHRASE = {"まずい", "それに", "すると", "かける", "はいる", "おわる", "あげる", "やすい", "にくい", "ばかり", "ゆっくりと", "よると", "ついて"}


def motif(mot):
    """Expression qui trouve le mot, conjugué ou non, sans le confondre avec un mot plus long."""
    e = mot["ecriture"]
    if not KANJI.search(e):
        return None if len(e) < 3 or e in SANS_PHRASE else re.compile(rf"(?<![ァ-ヶー]){re.escape(e)}(?![ァ-ヶー])")
    k = "一-龯々"
    if e[-1] in SUITES and len(e) > 1:
        return re.compile(rf"(?<![{k}]){re.escape(e[:-1])}[{SUITES[e[-1]]}]")
    if len(e) == 1:
        return None
    return re.compile(rf"(?<![{k}]){re.escape(e)}(?![{k}])")


def trouver_phrase(mot, phrases, connus, ambigus):
    m = None if mot["affixe"] or mot["ecriture"] in ambigus else motif(mot)
    if not m:
        return None
    permis = connus | set(KANJI.findall(mot["ecriture"]))
    for i, jp, fr in phrases:
        if m.search(jp) and set(KANJI.findall(jp)) <= permis:
            return dict(id=int(i), jp=jp, fr=fr)
    return None


def main():
    mots, index, kanji, phrases = lire_mots(), index_francais(), lire_kanji(), lire_phrases()
    f = ICI / "traductions.json"
    ajouts = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    inconnus = set(ajouts) - {m["id"] for m in mots}
    if inconnus:
        sys.exit(f"traductions.json contient des mots absents de la liste : {sorted(inconnus)}")
    compte = collections.Counter(m["ecriture"] for m in mots)
    ambigus = {e for e, n in compte.items() if n > 1}
    sorties, manquants, doutes, revue = [], [], [], []
    for m in mots:
        sens, n = trouver_sens(m, index)
        a = ajouts.get(m["id"])
        if a:
            sens = a
        elif not sens:
            manquants.append(m)
            continue
        else:
            revue.append((m, sens))
        if not a and (m["affixe"] or n > 1):
            doutes.append((m, sens))
        d = dict(id=m["id"], ecriture=m["ecriture"], lecture=m["lecture"], niveau=m["niveau"], sens=sens,
                 kanji=[k for k in dict.fromkeys(KANJI.findall(m["ecriture"])) if k in kanji])
        if m["affixe"]:
            d["affixe"] = True
        if a:
            d["traductionAjoutee"] = True
        p = trouver_phrase(m, phrases, set(kanji), ambigus)
        if p:
            d["phrase"] = p
        sorties.append(d)
    if "--rapport" in sys.argv:
        print("MANQUANTS", len(manquants))
        for m in manquants: print(m["id"], "#", m["anglais"], "~" if m["affixe"] else "")
        vus = {m["id"] for m, _ in doutes}
        print("REVUE", len(revue))
        for m, s in revue:
            e, _, l = m["id"].partition("|")
            nom = e if e == l else f"{e}[{l}]"
            print(("?" if m["id"] in vus else "") + nom, "=", m["anglais"][:32], "=", ", ".join(s)[:62])
    SORTIE.mkdir(parents=True, exist_ok=True)
    for nom, x in (("mots", sorties), ("kanji", kanji)):
        (SORTIE / f"{nom}.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(mots), "mots lus,", len(sorties), "écrits,", len(manquants), "sans traduction,",
          sum("phrase" in x for x in sorties), "avec phrase,", len(kanji), "kanji")


if __name__ == "__main__":
    main()
