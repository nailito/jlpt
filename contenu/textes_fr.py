#!/usr/bin/env python3
"""Traductions des textes à lire et des dialogues, montrées dans la correction.

    python3 -I contenu/textes_fr.py            écrit site/public/contenu/textes-fr.json
    python3 -I contenu/textes_fr.py --manque   montre ce qui reste à traduire

textes-fr.txt : « # clé | empreinte », puis une ligne de français par ligne de japonais, dans l'ordre de --manque.
L'empreinte est ajoutée toute seule. Quand le japonais change, elle ne va plus : relire la traduction, puis effacer l'empreinte.
"""
import json
import pathlib
import re
import sys
import zlib

ICI = pathlib.Path(__file__).resolve().parent
SORTIE = ICI.parent / "site" / "public" / "contenu"
SOURCE = ICI / "textes-fr.txt"
TROU = re.compile("（　）|〔\\d〕")


def nu(t):
    return re.sub(r"｛(.+?)\|.+?｝", r"\1", t)


def cle(q):
    """Un texte partagé par plusieurs questions n'est traduit qu'une fois."""
    return q.get("groupe") or q["id"]


def rempli(questions):
    """Le texte à trous complet, avec les bonnes réponses."""
    texte = questions[0]["texte"]
    bons = {}
    for q in questions:
        bons[[m == "（　）" for m in TROU.findall(q["texte"])].index(True)] = q["choix"][0]
    rang = iter(range(len(bons)))
    return TROU.sub(lambda _: bons[next(rang)], texte)


def a_traduire(questions):
    """{clé: [(rôle, japonais)]}. Rôles : « t » une ligne du texte ou du dialogue, « ? » la question, « + » la bonne réponse."""
    groupes = {}
    for q in questions:
        # La traduction d'une dictée est déjà dans son explication.
        if (q.get("texte") or q.get("script")) and q["type"] != "ecoute_dictee":
            groupes.setdefault(cle(q), []).append(q)
    res = {}
    for k, l in groupes.items():
        if l[0].get("script"):
            q, = l
            # La question, dite deux fois, et les numéros ne sont traduits qu'une fois ou pas du tout.
            lignes = [("t", x) for x in dict.fromkeys(nu(q["script"]).split("\n")) if not re.fullmatch(r"N: \d", x)]
            res[k] = lignes if q.get("ordre") else [*lignes, ("+", nu(q["choix"][0]))]
        else:
            trous = l[0]["type"] == "texte_trous"
            res[k] = [("t", x) for x in nu(rempli(l) if trous else l[0]["texte"]).split("\n") if x.strip()]
            if not trous:
                res[k] += [x for q in l for x in (("?", nu(q["phrase"])), ("+", nu(q["choix"][0])))]
    return res


def empreinte(lignes):
    return f"{zlib.crc32(chr(10).join(x for _, x in lignes).encode()):08x}"


def lire_source():
    """{clé: (empreinte ou "", [français])}"""
    res = {}
    for bloc in re.split(r"\n(?=# )", "\n" + SOURCE.read_text(encoding="utf-8"))[1:]:
        tete, *lignes = bloc.strip().split("\n")
        k, _, e = tete[2:].partition(" | ")
        if k in res:
            sys.exit(f"{k} : traduit deux fois")
        res[k] = (e, [x.strip() for x in lignes if x.strip()])
    return res


def assembler(questions):
    """Traductions par identifiant, et liste des erreurs."""
    attendu, source, erreurs, res = a_traduire(questions), lire_source(), [], {}
    par_cle = {}
    for q in questions:
        par_cle.setdefault(cle(q), []).append(q)
    erreurs += [f"{k} : traduction d'un texte qui n'existe plus" for k in source if k not in attendu]
    for k, lignes in attendu.items():
        if k not in source:
            erreurs.append(f"{k} : à traduire")
            continue
        e, fr = source[k]
        if e and e != empreinte(lignes):
            erreurs.append(f"{k} : le japonais a changé, traduction à relire")
        if len(fr) != len(lignes):
            erreurs.append(f"{k} : {len(fr)} lignes en français, {len(lignes)} en japonais")
            continue
        if any(re.search("[㐀-鿿]", re.sub(r"[㐀-鿿々]+（[ぁ-ゖー]+）", "", f)) for f in fr):
            erreurs.append(f"{k} : kanji sans lecture dans la traduction")
        l = par_cle[k]
        if l[0].get("script"):
            traduit = dict(zip((x for _, x in lignes), fr))
            res[k] = {"lignes": [traduit.get(x, "") for x in nu(l[0]["script"]).split("\n")]}
            if not l[0].get("ordre"):
                res[k]["reponse"] = fr[-1]
        else:
            suite = iter(fr)
            res[k] = {"lignes": [next(suite) if x.strip() else "" for x in l[0]["texte"].split("\n")]}
            for q in l if l[0]["type"] != "texte_trous" else []:
                res.setdefault(q["id"], {}).update(question=next(suite), reponse=next(suite))
    return res, erreurs


def typographie(res):
    return json.loads(json.dumps(res, ensure_ascii=False).replace("'", "’"))


def main():
    questions = json.loads((SORTIE / "questions.json").read_text(encoding="utf-8"))
    attendu = a_traduire(questions)
    if "--manque" in sys.argv:
        source = lire_source()
        for k, lignes in attendu.items():
            if k not in source:
                print(f"# {k}", *(f"{'' if r == 't' else r + ' '}{x}" for r, x in lignes), sep="\n")
        return
    res, erreurs = assembler(questions)
    if erreurs:
        sys.exit("\n".join(erreurs))
    SOURCE.write_text("\n\n".join("\n".join([f"# {k} | {empreinte(attendu[k])}", *fr]) for k, (_, fr) in lire_source().items()) + "\n", encoding="utf-8")
    (SORTIE / "textes-fr.json").write_text(json.dumps(typographie(res), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(attendu), "textes et dialogues traduits")


if __name__ == "__main__":
    main()
