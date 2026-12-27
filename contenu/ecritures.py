"""Comment le site écrit chaque mot : en kanji, ou en hiragana comme 沢山, que l'on écrit たくさん.

Les décisions sont dans ecritures.txt. Le dictionnaire signale les mots à décider : voir signaux().
"""
import collections, json, re, tarfile
from pathlib import Path

ICI = Path(__file__).resolve().parent
KANJI = re.compile(r"[㐀-鿿々]")


class Erreur(Exception):
    pass


def lire_ecritures():
    """identifiant -> écriture montrée"""
    res = {}
    for ligne in (ICI / "ecritures.txt").read_text(encoding="utf-8").splitlines():
        if not ligne.strip() or ligne.startswith(("#", "==")):
            continue
        ident, _, forme = [x.strip() for x in ligne.partition(" = ")]
        lecture = ident.partition("|")[2]
        if not lecture or not forme or ident in res:
            raise Erreur(f"ecritures.txt : ligne incomplète ou en double : {ligne}")
        if not KANJI.search(forme) and forme != lecture:
            raise Erreur(f"ecritures.txt : {ident} : {forme} n'est pas la lecture du mot")
        res[ident] = forme
    return res


def en_kanji(ident, forme):
    """L'écriture en kanji montrée pour information après la réponse. Rien quand elle n'apprend rien de plus."""
    e = ident.partition("|")[0]
    return e if set(KANJI.findall(e)) - set(KANJI.findall(forme)) else None


def en_trop(ids, ecritures):
    """Trouve dans un texte un mot écrit en kanji alors que le site le montre en hiragana."""
    en_kana = {i for i, f in ecritures.items() if not KANJI.search(f)}
    # Ces écritures sont aussi celles d'un autre mot : 一杯 (un verre), 切り (couper), 正直に (franchement), 辛い (épicé), 止める (arrêter une voiture).
    autres = {"一杯", "切り", "大分", "直に", "余り", "振り"} | {i.partition("|")[0] for i in set(ids) - en_kana}
    formes = {e for i in en_kana if len(e := i.partition("|")[0]) > 1} - autres
    return re.compile("|".join(sorted(formes, key=len, reverse=True)))


def signaux():
    """Une fonction qui dit pourquoi un mot écrit en kanji est à décider."""
    def lire(nom):
        with tarfile.open(ICI / "sources" / nom) as t:
            return json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))
    officiels = {c["literal"] for c in lire("kanjidic2-all.tgz")["characters"] if (c["misc"]["grade"] or 99) <= 8}
    index = collections.defaultdict(list)
    for w in lire("jmdict-eng.tgz")["words"]:
        for k in w["kanji"]:
            index[k["text"]].append(w)

    def dire(ecriture, lecture):
        trouves = [w for w in index[ecriture] if any(k["text"] == lecture for k in w["kana"])]
        res = []
        if any("uk" in s["misc"] for w in trouves for s in w["sense"]):
            res.append("d'habitude en hiragana")
        if any({"rK", "sK", "oK", "iK", "io"} & set(k["tags"]) for w in trouves for k in w["kanji"] if k["text"] == ecriture):
            res.append("écriture rare")
        if set(KANJI.findall(ecriture)) - officiels - {"々"}:
            res.append("kanji hors de la liste officielle")
        return res
    return dire
