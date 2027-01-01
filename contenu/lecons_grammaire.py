"""Prépare les leçons de grammaire, après questions.py.

Usage : python3 -I contenu/lecons_grammaire.py
Entrées : lecons-grammaire-n5.txt, n4 et n3, lectures.json, grammaire.json et mots.json déjà préparés
Sortie : site/public/contenu/lecons-grammaire.json

Une leçon : « # numéro | titre | situation », le dialogue « F: 文 = traduction », une question « ? demande | bon | faux | faux »,
« corrigé: répliques qui donnent la réponse | pourquoi | raison du 1er faux | raison du 2e faux » (N3 : les dialogues N5 et N4 sont corrigés dans ateliers-ecoute),
« mots: », des lignes « expression: japonais | traduction », puis ses règles « * identifiant | répliques du dialogue qui la montrent » avec :
observer: morceau du dialogue = rôle / morceau suivant = rôle
nuance: différence avec une construction proche
produire: consigne | phrase avec （　） | réponse / variante éventuelle | « la traduction de la phrase. », puis pourquoi cette règle et comment construire la réponse
  N5 et N4 : la réponse porte ses kanji et leurs lectures. Une même réponse sous un autre kanji (｛見|み｝る / ｛観|み｝る) est une écriture de plus. N3 : hiragana
rappel: même format, dans une nouvelle situation réservée aux révisions
Ces cinq lignes portent toutes leurs lectures, même au milieu du français.
+ schéma | exemple | traduction
quand: quand l'employer
faux: phrase fausse > phrase juste = pourquoi
dire: situation | bon = pourquoi | faux = raison | faux = raison, chacun avec « la traduction », puis ce qui va ou ne va pas dans cette situation
ordre: morceau / morceau = traduction, et « ou: » pour un autre ordre juste
pourquoi: comment trouver l'ordre des morceaux. N5 et N4 : ici pour g5-1, g4-1 et g4-21, sinon la ligne « ordre » de corriges-n5.txt et corriges-n4.txt
Le numéro (g5-1) retient les leçons faites et nomme l'audio : ne jamais le changer. L'ordre des leçons est celui du fichier.
Les lectures des phrases s'écrivent ｛漢字|かんじ｝. Celles du japonais cité en français (schéma, quand, pourquoi, raisons) viennent de lectures.py.
"""
import json, re, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
D = ICI.parent / "site" / "public" / "contenu"
sys.path.insert(0, str(ICI))
from ateliers import lire_corriges  # noqa: E402
from questions import Erreur, aider_francais, lire_dans  # noqa: E402


def couper(texte, separateur, nombre):
    # Le « | » d'une lecture ｛漢字|かんじ｝ ne sépare rien.
    res = [x.strip() for x in re.split(rf"{re.escape(separateur)}(?![^｛]*｝)", texte)]
    if len(res) != nombre:
        raise Erreur(f"{nombre} parties séparées par « {separateur.strip()} » attendues : {texte}")
    return res


def lire(chemin, niveau, par_forme):
    lecons, regles = [], {}
    for bloc in re.split(r"\n(?=# )", "\n" + chemin.read_text(encoding="utf-8"))[1:]:
        lignes = [l.strip() for l in bloc.strip().splitlines() if l.strip()]
        ident, titre, situation = couper(lignes[0][2:], " | ", 3)
        if not re.fullmatch(rf"g{niveau}-\d+", ident) or any(l["id"] == ident for l in lecons):
            raise Erreur(f"numéro absent, faux ou en double : {lignes[0]}")
        l = dict(id=ident, niveau=niveau, titre=titre, situation=situation, dialogue=[], audio=f"lecon-{ident}", regles=[], mots=[], expressions=[])
        r = None
        for x in lignes[1:]:
            tete, _, reste = x.partition(" ")
            if tete in ("F:", "M:"):
                jp, fr = couper(reste, " = ", 2)
                l["dialogue"].append(dict(qui=tete[0], jp=jp, fr=fr))
            elif tete == "?":
                demande, *choix = couper(reste, " | ", 4)
                l["question"] = dict(demande=demande, choix=choix)
            elif tete == "corrigé:":
                repliques, pourquoi, *raisons = couper(reste, " | ", 4)
                l["question"] |= dict(repliques=[int(n) - 1 for n in repliques.split()], pourquoi=pourquoi, raisons=raisons)
            elif tete == "mots:":
                for m in reste.split():
                    trouves = par_forme.get(m, [])
                    if len(trouves) != 1:
                        raise Erreur(f"{ident} : mot absent ou double : {m} {trouves}")
                    l["mots"].append(trouves[0])
            elif tete == "expression:":
                jp, fr = couper(reste, " | ", 2)
                l["expressions"].append(dict(jp=jp, fr=fr))
            elif tete == "*":
                nom, repliques = couper(reste, " | ", 2)
                r = regles[nom] = dict(repliques=[int(n) - 1 for n in repliques.split()], construire=[])
                l["regles"].append(nom)
            elif tete in ("observer:", "nuance:", "produire:", "rappel:"):
                cle = tete[:-1]
                if r is None or cle in r:
                    raise Erreur(f"{ident} : {tete} hors règle ou en double")
                if cle == "observer":
                    parties = [couper(t, " = ", 2) for t in reste.split(" / ")]
                    r[cle] = [dict(jp=jp, role=role) for jp, role in parties]
                elif cle == "nuance":
                    r[cle] = reste
                else:
                    consigne, phrase, solutions, pourquoi = couper(reste, " | ", 4)
                    ecritures = solutions.split(" / ")
                    reponses = list(dict.fromkeys(re.sub(r"｛[^|]+\|([^｝]+)｝", r"\1", s) for s in ecritures))
                    # Aux niveaux N5 et N4, on écrit dans la phrase, en kana ou en kanji.
                    r[cle] = dict(consigne=consigne, phrase=phrase, reponses=reponses, **(dict(ecritures=ecritures) if niveau > 3 else {}), pourquoi=pourquoi)
            elif tete == "+":
                schema, jp, fr = couper(reste, " | ", 3)
                r["construire"].append(dict(schema=schema, jp=jp, fr=fr))
            elif tete == "quand:":
                r["quand"] = reste
            elif tete == "faux:":
                faux, suite = couper(reste, " > ", 2)
                juste, pourquoi = couper(suite, " = ", 2)
                r["piege"] = dict(faux=faux, juste=juste, pourquoi=pourquoi)
            elif tete == "dire:":
                demande, *choix = couper(reste, " | ", 4)
                choix = [couper(c, " = ", 2) for c in choix]
                r["dire"] = dict(situation=demande, choix=[c for c, _ in choix], pourquoi=choix[0][1], raisons=[p for _, p in choix[1:]])
            elif tete == "ordre:":
                jp, fr = couper(reste, " = ", 2)
                r["ordre"] = dict(morceaux=jp.split(" / "), autres=[], fr=fr)
            elif tete == "ou:":
                r["ordre"]["autres"].append(reste.split(" / "))
            elif tete == "pourquoi:":
                r["ordre"]["pourquoi"] = reste
            else:
                raise Erreur(f"{ident} : ligne inconnue : {x}")
        lecons.append(l)
    return lecons, regles


def aider_lecons(lecons, regles, lire):
    """Les textes français où du japonais est cité."""
    for l in lecons:
        for x in l["dialogue"]:
            x["fr"] = aider_francais(x["fr"], lire)
        if "pourquoi" in l["question"]:
            l["question"]["pourquoi"] = aider_francais(l["question"]["pourquoi"], lire)
            l["question"]["raisons"] = [aider_francais(x, lire) for x in l["question"]["raisons"]]
    for r in regles.values():
        for x in r["construire"]:
            x["schema"] = aider_francais(x["schema"], lire)
        r["quand"] = aider_francais(r["quand"], lire)
        r["piege"]["pourquoi"] = aider_francais(r["piege"]["pourquoi"], lire)
        r["dire"]["situation"] = aider_francais(r["dire"]["situation"], lire)
        r["dire"]["pourquoi"] = aider_francais(r["dire"]["pourquoi"], lire)
        r["ordre"]["pourquoi"] = aider_francais(r["ordre"]["pourquoi"], lire)
        r["dire"]["raisons"] = [aider_francais(x, lire) for x in r["dire"]["raisons"]]


def tout_lire():
    par_forme = {}
    for m in json.loads((D / "mots.json").read_text(encoding="utf-8")):
        for f in {m["ecriture"], m["id"]}:
            par_forme.setdefault(f, []).append(m["id"])
    lecons, regles = [], {}
    for n in (5, 4, 3):
        l, r = lire(ICI / f"lecons-grammaire-n{n}.txt", n, par_forme)
        if n > 3:
            for nom, corrige in lire_corriges(n).items():
                r[nom]["ordre"]["pourquoi"] = corrige["ordre"]
        lecons += l
        regles |= r
    return lecons, regles


def main():
    try:
        lecons, regles = tout_lire()
        aider_lecons(lecons, regles, lire_dans(json.loads((ICI / "lectures.json").read_text(encoding="utf-8"))))
    except Erreur as e:
        sys.exit(str(e))
    texte = json.dumps(dict(lecons=lecons, regles=regles), ensure_ascii=False, separators=(",", ":")).replace("'", "’")
    # Un « ? » ne passe jamais seul à la ligne.
    texte = re.sub(r" (?=[?!:;»])|(?<=«) ", "\u00a0", texte)
    (D / "lecons-grammaire.json").write_text(texte, encoding="utf-8")
    print(len(lecons), "leçons de grammaire,", len(regles), "règles")


if __name__ == "__main__":
    main()
