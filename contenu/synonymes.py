"""Les paires de mots qui peuvent vouloir dire la même chose, pour ne jamais les proposer dans la même question.

Usage : python3 -I contenu/synonymes.py
Entrées : contenu/sources/jmdict-eng.tgz, mots.json déjà préparé, les familles de site/src/logique/familles.ts
Sortie : site/src/logique/synonymes.json, {mot: [mots à ne pas mettre en face]}

Deux mots sont mis ensemble quand le dictionnaire anglais leur donne une traduction en commun : 服 et 着物, « clothes ».
Seulement les mots que le site rapproche, par un kanji ou une famille en commun.
C'est large exprès : mieux vaut perdre un bon piège que poser une question avec deux bonnes réponses.
"""
import collections, itertools, json, re, tarfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
SITE = ICI.parent / "site"
SENS, TRADUCTIONS = 3, 3
# Trop vagues pour rapprocher deux mots, ou vraies seulement dans un emploi rare.
VAGUES = {"you", "brother-in-law", "sister-in-law", "arm", "founder"}


KANJI = re.compile(r"[㐀-鿿々]")


def familles():
    """{kanji: les kanji de ses familles, lui compris}."""
    texte = (SITE / "src/logique/familles.ts").read_text(encoding="utf-8").partition("FAMILLES = `")[2].partition("`")[0]
    res = collections.defaultdict(set)
    for f in texte.split():
        for k in f:
            res[k] |= set(f)
    return res


def nue(t):
    return re.sub(r"\(.*?\)|^to (be )?|^(a|the) ", "", t.lower()).strip()


def main():
    mots = json.loads((SITE / "public/contenu/mots.json").read_text(encoding="utf-8"))
    par = collections.defaultdict(list)
    for m in mots:
        for e in {m["ecriture"], m.get("enKanji", m["ecriture"]), m["id"].partition("|")[0]}:
            par[e, m["lecture"]].append(m["id"])
    with tarfile.open(ICI / "sources/jmdict-eng.tgz") as t:
        dico = json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))["words"]
    gloses = collections.defaultdict(set)
    for w in dico:
        lectures = [r["text"] for r in w["kana"]]
        trouves = {i for e in [k["text"] for k in w["kanji"]] + lectures for r in lectures for i in par.get((e, r), [])}
        for i in trouves:
            for s in w["sense"][:SENS]:
                for g in s["gloss"][:TRADUCTIONS]:
                    gloses[nue(g["text"])].add(i)
    paires = {p for g, ids in gloses.items() if g and g not in VAGUES for p in itertools.combinations(sorted(ids), 2)}
    voisins = familles()
    kanji = {m["id"]: set(KANJI.findall(m.get("enKanji", m["ecriture"]))) for m in mots}
    proches = {i: k.union(*(voisins[x] for x in k)) for i, k in kanji.items()}
    paires = sorted(p for p in paires if proches[p[0]] & kanji[p[1]])
    res = collections.defaultdict(list)
    for a, b in paires:
        res[a].append(b)
    lignes = ",\n".join(f"{json.dumps(a, ensure_ascii=False)}: {json.dumps(b, ensure_ascii=False)}" for a, b in res.items())
    (SITE / "src/logique/synonymes.json").write_text("{\n" + lignes + "\n}\n", encoding="utf-8")
    print(len(paires), "paires,", len({i for p in paires for i in p}), "mots concernés sur", len(mots))


if __name__ == "__main__":
    main()
