"""Montre les dernières questions signalées sur le site, pour en discuter.

Usage : python3 -I contenu/signalements.py [nombre, 5 par défaut]
Lit la fonction « signalements » de supabase/schema.sql. L'adresse et la clé publiable viennent des variables du dépôt GitHub (outil gh).
"""
import json, re, subprocess, sys, urllib.error, urllib.request
from datetime import datetime
from pathlib import Path

ICI = Path(__file__).resolve().parent
D = ICI.parent / "site" / "public" / "contenu"
charger = lambda nom: json.loads((D / f"{nom}.json").read_text(encoding="utf-8"))
GENRES = {"mot": "carte de révision", "ecoute": "carte à l'écoute", "gram": "fiche de grammaire", "kanji": "flashcard de kanji",
          "lecture": "mini-quiz, lecture", "sens": "mini-quiz, sens", "ecriture": "mini-quiz, écriture",
          "produire": "leçon de grammaire, production", "rappel": "révision de grammaire, production", "expression": "expression en contexte",
          "dire": "leçon de grammaire, « Que dis-tu ? »", "ordre": "leçon de grammaire, phrase en ordre", "dialogue": "leçon de grammaire, question sur le dialogue"}


def variable(nom):
    return subprocess.run(["gh", "variable", "get", nom], cwd=ICI, check=True, capture_output=True, text=True).stdout.strip()


def lire():
    cle = variable("SUPABASE_PUBLISHABLE_KEY")
    r = urllib.request.Request(variable("SUPABASE_URL") + "/rest/v1/rpc/signalements", b"{}", {"apikey": cle, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=30) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        sys.exit("La fonction « signalements » n'existe pas encore dans Supabase : coller sa partie de supabase/schema.sql dans SQL Editor."
                 if e.code == 404 else f"Supabase refuse : {e.code} {e.read().decode()}")


def decrire(cle, questions, mots, regles):
    if q := questions.get(cle):
        return f"exercice {q['type']}, N{q['niveau']}", {k: v for k, v in q.items() if k not in ("id", "type", "niveau")}
    genre, _, ident = cle.partition(":")
    if genre in ("dire", "ordre", "produire", "rappel") and ident in regles:
        return GENRES[genre], regles[ident][genre]
    return GENRES.get(genre, genre), mots.get(ident) or regles.get(ident) or ident


def main():
    nombre = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    questions, mots = ({x["id"]: x for x in charger(n)} for n in ("questions", "mots"))
    regles = charger("lecons-grammaire")["regles"]
    lignes = lire()
    print(f"{len(lignes)} signalement(s), le plus récent d'abord.")
    for l in lignes[:nombre]:
        # Même format que site/src/logique/signalement.ts.
        cle, *suite = re.sub("^q:", "", l["element"]).split("¦")
        genre, contenu = decrire(cle, questions, mots, regles)
        print(f"\n{datetime.fromisoformat(l['date']).astimezone():%d/%m %H:%M} | {cle} | {genre}")
        if suite:
            print("  réponse choisie :", suite[0] or "Je ne sais pas")
            print("  choix, le bon d'abord :", " / ".join(suite[1:]))
        print(" ", json.dumps(contenu, ensure_ascii=False))


if __name__ == "__main__":
    main()
