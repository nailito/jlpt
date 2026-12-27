"""Prépare les leçons de kanji et l'ordre des traits, kana compris.

Usage : python3 -I contenu/lecons.py
Entrées : contenu/lecons-kanji.txt, contenu/sources/kanjivg.xml.gz, mots.json et kanji.json déjà préparés
Sorties : site/public/contenu/lecons.json, traits.json, traits-mots.json (les kanji des mots qui n'ont pas de leçon), kana.json
"""
import collections, gzip, json, re, sys, tarfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
D = ICI.parent / "site" / "public" / "contenu"
MOTS_PAR_KANJI = 2
# Oubliés par la liste de niveaux d'origine (jlpt_new vide), mais présents dans plusieurs mots du site.
AJOUTS = {"分": 5, "無": 3, "身": 3, "的": 3, "可": 3}
KANJI = re.compile(r"[㐀-鿿々]")
VERS_HIRAGANA = {i: i - 0x60 for i in range(0x30A1, 0x30F7)}
SONORES = dict(zip("かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"))
KANA = {chr(c + d) for c in range(ord("あ"), ord("ん") + 1) for d in (0, 0x60)} - set("ぃぅぇぉっゃゅょゎゐゑィゥェォッャュョヮヰヱ")
PLOSIVES = dict(zip("はひふへほ", "ぱぴぷぺぽ"))


def lire_lecons():
    niveau, res = None, []
    for ligne in (ICI / "lecons-kanji.txt").read_text(encoding="utf-8").splitlines():
        if ligne.startswith("== "):
            niveau = int(ligne[3:])
        elif ligne.strip() and not ligne.startswith("#"):
            titre, _, reste = ligne.partition(" : ")
            fiches = [x.strip().partition(" ")[::2] for x in reste.split(" | ")]
            res.append(dict(niveau=niveau, titre=titre.strip(), fiches=fiches))
    return res


def kanjidic():
    with tarfile.open(ICI / "sources" / "kanjidic2-all.tgz") as t:
        return json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))["characters"]


def fiches_ajoutees(tous):
    res = {}
    for c in tous:
        if c["literal"] in AJOUTS:
            lect = [r for g in c["readingMeaning"]["groups"] for r in g["readings"]]
            res[c["literal"]] = dict(niveau=AJOUTS[c["literal"]], traits=c["misc"]["strokeCounts"][0],
                                     **{n: [r["value"] for r in lect if r["type"] == f"ja_{n}"] for n in ("on", "kun")})
    return res


def formes(lecture):
    """Formes que prend une lecture dans un mot composé : sonore au début, っ à la fin."""
    debut = {lecture[0], SONORES.get(lecture[0], lecture[0]), PLOSIVES.get(lecture[0], lecture[0])}
    fins = {lecture[1:]} | ({lecture[1:-1] + "っ"} if len(lecture) > 1 and lecture[-1] in "つくちき" else set())
    return {d + f for d in debut for f in fins}


def se_lit(k, lecture, mot):
    """Vrai si ce kanji peut se lire ainsi à sa place dans le mot."""
    e, l = mot["ecriture"], mot["lecture"]
    if e == k:
        return l == lecture
    f = formes(lecture)
    if e.startswith(k):
        return any(l.startswith(x) for x in f if x[0] == lecture[0])
    if e.endswith(k):
        return any(l.endswith(x) for x in f if not x.endswith("っ") or lecture.endswith("っ"))
    return any(x in l[1:] for x in f)


# 上手 se lit じょうず d'un bloc : ズ n'est pas une lecture à apprendre pour 手.
EXCEPTIONS = {("手", "ズ"), ("結", "ケチ"), ("蔵", "ソウ")}


def lectures_utiles(k, fiche, mots, niveau, choisis):
    """Seulement les lectures qui servent dans les mots du site, ceux du niveau d'abord. Sinon la première."""
    # Une lecture reste montrée quand son mot s'écrit plutôt en hiragana : サン dans 沢山. Seuls les mots d'exemple changent.
    mots = [m | dict(ecriture=m["enKanji"]) if "enKanji" in m else m for m in mots]
    concernes = [m for m in mots if k in m["ecriture"]]
    concernes = [m for m in concernes if m["niveau"] >= niveau or m["id"] in choisis] or concernes
    # Un mot fait d'un kanji et de kana montre une lecture japonaise, les composés surtout une lecture chinoise.
    composes = [m for m in concernes if len(KANJI.findall(m["ecriture"])) > 1 or m["ecriture"] == k]
    par = {r: {m["id"] for m in composes if se_lit(k, r.translate(VERS_HIRAGANA), m)} for r in fiche["on"]}
    # ツ ne compte pas pour un mot que ツウ explique déjà.
    on = [r for r in par if par[r] - set().union(*(par[x] for x in par if x != r and x.startswith(r)))]
    on = [r for r in on if (k, r) not in EXCEPTIONS]
    kun = []
    for r in fiche["kun"]:
        base, _, suite = r.strip("-").partition(".")
        if base + suite not in kun and any(m["ecriture"] == k + suite and m["lecture"] == base + suite for m in concernes):
            kun.append(base + suite)
    if not kun:
        # 屋 dans 本屋 : la lecture japonaise n'apparaît qu'à l'intérieur d'un mot.
        kun = [r.strip("-") for r in fiche["kun"] if "." not in r and any(se_lit(k, r.strip("-"), m) for m in composes)][:1]
    if not on and not kun:
        on, kun = fiche["on"][:1], [r.strip("-").replace(".", "") for r in fiche["kun"][:1]]
    return on[:2], kun[:3]


def choisir_mots(lecons, mots):
    """Deux mots par kanji au plus, chacun dans une seule leçon, sans kanji pas encore vu ni mot d'un niveau plus difficile."""
    par, ids = collections.defaultdict(list), {m["id"] for m in mots}
    for m in mots:
        par[m["ecriture"]].append(m["id"])
    # « 日 jour > 日曜日 毎日 » : mots choisis à la main, écriture seule ou écriture|lecture.
    choix = {}
    for l in lecons:
        for k, texte in l["fiches"]:
            voulus = texte.partition(" > ")[2].split()
            choix[k] = [v if v in ids else par[v][0] if par[v] else sys.exit(f"{k} : mot absent du site : {v}") for v in voulus]
    pris, connus = {i for l in choix.values() for i in l}, set()
    for l in lecons:
        connus |= {k for k, _ in l["fiches"]}
        for k, _ in l["fiches"]:
            if choix[k]:
                continue
            def note(m):
                return (m.get("affixe", False), -m["niveau"], not m["ecriture"].startswith(k), "phrase" not in m, len(m["ecriture"]))
            possibles = sorted((m for m in mots if k in m["ecriture"] and m["id"] not in pris), key=note)
            lisibles = [m for m in possibles if set(KANJI.findall(m["ecriture"])) <= connus]
            choix[k] = [m["id"] for m in [m for m in lisibles if m["niveau"] >= l["niveau"]][:MOTS_PAR_KANJI] or lisibles[:1] or possibles[:1]]
            pris |= set(choix[k])
    # Tous ses mots sont déjà pris : 康 montre 健康, comme 健.
    for k in choix:
        choix[k] = choix[k] or [m["id"] for m in sorted((m for m in mots if k in m["ecriture"] and set(KANJI.findall(m["ecriture"])) <= connus), key=lambda m: -m["niveau"])][:1]
    return choix


def lire_traits(voulus):
    texte = gzip.open(ICI / "sources" / "kanjivg.xml.gz", "rt", encoding="utf-8").read()
    res = {}
    for code, corps in re.findall(r'<kanji id="kvg:kanji_([0-9a-f]+)">(.*?)</kanji>', texte, re.S):
        if chr(int(code, 16)) in voulus:
            res[chr(int(code, 16))] = re.findall(r'<path[^>]* d="([^"]+)"', corps)
    return res


def main():
    mots, kanji = (json.loads((D / f"{n}.json").read_text(encoding="utf-8")) for n in ("mots", "kanji"))
    tous = kanjidic()
    kanji |= fiches_ajoutees(tous)
    lecons = lire_lecons()
    compte = collections.Counter(k for l in lecons for k, _ in l["fiches"])
    problemes = [f"en double : {k}" for k, n in compte.items() if n > 1] + [f"absent des leçons : {k} (N{kanji[k]['niveau']})" for k in kanji if k not in compte]
    problemes += [f"{k} : pas dans la liste N{l['niveau']}" for l in lecons for k, _ in l["fiches"] if kanji.get(k, {}).get("niveau") != l["niveau"]]
    problemes += [f"{k} : sans sens" for l in lecons for k, s in l["fiches"] if not s.strip()]
    if problemes:
        sys.exit("\n".join(problemes))
    choix, rangs, sorties = choisir_mots(lecons, mots), collections.Counter(), []
    for l in lecons:
        rangs[l["niveau"]] += 1
        fiches = []
        for k, sens in l["fiches"]:
            on, kun = lectures_utiles(k, kanji[k], mots, l["niveau"], choix[k])
            fiches.append(dict(kanji=k, sens=sens.partition(" > ")[0], on=on, kun=kun, mots=choix[k]))
        sorties.append(dict(id=f"n{l['niveau']}-{rangs[l['niveau']]}", niveau=l["niveau"], titre=l["titre"], kanji=fiches))
    # Pour retracer un mot raté en entier, même quand un de ses kanji n'a pas de leçon.
    autres = {k for m in mots for k in KANJI.findall(m["ecriture"])} - set(kanji) - {"々"}
    traits, traits_mots = lire_traits(set(kanji)), dict(sorted(lire_traits(autres).items()))
    faux = [k for k in kanji if len(traits.get(k, [])) != kanji[k]["traits"]]
    # Quelques kanji ont deux formes admises, comme 謎.
    comptes = {c["literal"]: c["misc"]["strokeCounts"] for c in tous}
    faux += [k for k in autres if len(traits_mots.get(k, [])) not in comptes.get(k, [])]
    if faux:
        sys.exit(f"nombre de traits différent de KANJIDIC2 : {faux}")
    kana = dict(sorted(lire_traits(KANA).items()))
    if len(kana) != 142:
        sys.exit(f"tracé absent : {KANA - set(kana)}")
    for nom, x in (("lecons", sorties), ("traits", traits), ("traits-mots", traits_mots), ("kana", kana)):
        (D / f"{nom}.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n = [len(f["mots"]) for l in sorties for f in l["kanji"]]
    print(dict(rangs), "leçons,", sum(n), "mots,", n.count(0), "kanji sans mot,", len(traits), "tracés,", len(traits_mots), "tracés de plus pour les mots,", len(kana), "kana")
    if "--liste" in sys.argv:
        par = {m["id"]: m for m in mots}
        for l in sorties:
            print(f"\n{l['id']} {l['titre']}")
            for f in l["kanji"]:
                print(f"  {f['kanji']} {f['sens']} | {'、'.join(f['on'] + f['kun'])} | " + " / ".join(f"{par[i]['ecriture']}（{par[i]['lecture']}）{par[i]['sens'][0]}" for i in f["mots"]))


if __name__ == "__main__":
    main()
