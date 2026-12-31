"""Les mots en kanji qui se lisent autrement avec un autre sens : 一日 (いちにち, ついたち), 空 (そら, から).

Usage : python3 -I contenu/homographes.py
Entrées : contenu/sources/jmdict-eng.tgz, mots.json déjà préparé
Sortie : site/src/logique/homographes.json, la liste de ces écritures

Quand le site demande d'écrire leur lecture, il montre la phrase d'exemple : sans elle, plusieurs réponses seraient justes.
C'est large exprès : une phrase en trop ne gêne pas. À relancer après avoir ajouté un mot, sinon les tests échouent s'il en manque un.
Les autres lectures d'un même sens (明日 : あした, あす) sont écrites à la main dans site/src/logique/lecture.ts.
"""
import collections, json, re, tarfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
SITE = ICI.parent / "site"
KANJI = re.compile(r"[㐀-鿿々]")


def main():
    mots = [m for m in json.loads((SITE / "public/contenu/mots.json").read_text(encoding="utf-8")) if KANJI.search(m["ecriture"]) and m.get("lireDes") != 0]
    lectures = collections.defaultdict(set)
    for m in mots:
        lectures[m["ecriture"]].add(m["lecture"])
    with tarfile.open(ICI / "sources/jmdict-eng.tgz") as t:
        dico = json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))["words"]
    res = {e for e, l in lectures.items() if len(l) > 1}
    for w in dico:
        for e in {k["text"] for k in w["kanji"]} & lectures.keys():
            siennes = [r for r in w["kana"] if {"*", e} & set(r["appliesToKanji"])]
            if any(r["common"] for r in siennes) and not any(r["text"] in lectures[e] for r in siennes):
                res.add(e)
    (SITE / "src/logique/homographes.json").write_text(json.dumps(sorted(res), ensure_ascii=False) + "\n", encoding="utf-8")
    print(len(res), "homographes")


main()
