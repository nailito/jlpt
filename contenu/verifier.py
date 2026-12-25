"""Refuse un contenu invalide. Usage : python3 -I contenu/verifier.py"""
import collections, json, re, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from audio import empreinte  # noqa: E402

D = Path(__file__).resolve().parent.parent / "site" / "public" / "contenu"
mots, kanji, grammaire, questions = (json.loads((D / f"{n}.json").read_text(encoding="utf-8")) for n in ("mots", "kanji", "grammaire", "questions"))
KANA = re.compile(r"[ぁ-ゖァ-ヺー]+")
erreurs = []
vus = set()


def sans_lectures(t):
    return re.sub(r"｛(.+?)\|.+?｝", r"\1", t)


ORAUX = {"ecoute_expression", "ecoute_reponse"}
ECOUTE = {"ecoute", "ecoute_tache", "ecoute_points"} | ORAUX
# Longueur des textes, en caractères, autour de celle annoncée pour le N4.
LONGUEURS = {"lecture_courte": (90, 230), "lecture_moyenne": (350, 520), "lecture_info": (180, 450), "texte_trous": (180, 420)}
LECTURE = {"lecture", "lecture_courte", "lecture_moyenne", "lecture_info"}
# Exercices du N4 qui ne sont pas fabriqués à partir des mots : 15 questions au moins de chaque.
MINIMUM = {"contexte", "paraphrase", "usage", "ordre", "texte_trous", "lecture_courte", "lecture_moyenne", "lecture_info", "ecoute_tache", "ecoute_points"} | ORAUX
sons = json.loads((ICI / "audio.json").read_text()) if (ICI / "audio.json").exists() else {}
for m in mots:
    i = m["id"]
    if i in vus: erreurs.append(f"{i} : en double")
    vus.add(i)
    if i != f"{m['ecriture']}|{m['lecture']}": erreurs.append(f"{i} : identifiant incohérent")
    if not KANA.fullmatch(m["lecture"]): erreurs.append(f"{i} : lecture pas en kana")
    if not m["sens"] or any(not s.strip() for s in m["sens"]): erreurs.append(f"{i} : sens vide")
    if m["niveau"] not in (4, 5): erreurs.append(f"{i} : niveau inconnu")
    if any(k not in kanji for k in m["kanji"]): erreurs.append(f"{i} : kanji sans fiche")
    p = m.get("phrase")
    if p and not (p["jp"] and p["fr"] and p["id"]): erreurs.append(f"{i} : phrase incomplète")
for k, v in kanji.items():
    if not v["sens"] or not (v["on"] or v["kun"]): erreurs.append(f"{k} : fiche incomplète")
if len(mots) < 1300 or len(kanji) != 245: erreurs.append(f"volume inattendu : {len(mots)} mots, {len(kanji)} kanji")
liens = {f"mot:{m['id']}" for m in mots} | {f"gram:{g['id']}" for g in grammaire}
ids = [g["id"] for g in grammaire] + [q["id"] for q in questions]
erreurs += [f"{i} : en double" for i, n in collections.Counter(ids).items() if n > 1]
for g in grammaire:
    if any(not str(g[c]).strip() for c in ("titre", "sens", "formation", "explication")) or g["niveau"] not in (4, 5): erreurs.append(f"{g['id']} : fiche incomplète")
    n = sum(q.get("lien") == f"gram:{g['id']}" and q["type"] == "forme" and not q.get("test") for q in questions)
    if n < 4: erreurs.append(f"{g['id']} : {n} phrases au lieu de 4")
for q in questions:
    i = q["id"]
    nb = 3 if q["type"] in ORAUX else 4
    if len(q["choix"]) != nb or len(set(q["choix"])) != nb or not all(q["choix"]): erreurs.append(f"{i} : il faut {nb} choix différents")
    if len(q["raisons"]) != nb - 1 or not all(q["raisons"]): erreurs.append(f"{i} : raison manquante")
    if not q["phrase"] or not q["explication"]: erreurs.append(f"{i} : texte manquant")
    if q.get("lien") and q["lien"] not in liens: erreurs.append(f"{i} : carte inconnue {q['lien']}")
    if not q.get("lien") and not q.get("test") and q["type"] not in LECTURE | ECOUTE: erreurs.append(f"{i} : sans carte liée")
    marque = {"forme": "（　）", "contexte": "（　）", "ordre": "★", "lecture_kanji": "【", "orthographe": "【", "paraphrase": "【", "usage": "【", "texte_trous": "（　）"}.get(q["type"], "")
    if q["phrase"].count(marque) != 1 and marque: erreurs.append(f"{i} : repère {marque} attendu une fois")
    if len(i) > 190: erreurs.append(f"{i} : identifiant trop long")
    if q["type"] in ECOUTE:
        if not (D / "audio" / f"{q['audio']}.mp3").is_file(): erreurs.append(f"{i} : audio absent")
        elif sons.get(q["audio"]) != empreinte(q): erreurs.append(f"{i} : audio à refaire, le texte a changé")
    if q["type"] in LECTURE | {"texte_trous"} and not q.get("texte"): erreurs.append(f"{i} : texte à lire absent")
    if q["type"] in ORAUX and sorted(q["ordre"]) != [0, 1, 2]: erreurs.append(f"{i} : ordre des choix invalide")
    if (q["type"] == "ecoute_expression") != bool(q.get("situation")): erreurs.append(f"{i} : situation absente ou de trop")
    if q["type"] == "texte_trous" and q["texte"].count("（　）") != 1: erreurs.append(f"{i} : un seul trou attendu dans le texte")
    if q["type"] in LONGUEURS:
        bas, haut = LONGUEURS[q["type"]]
        n = len(re.sub(r"[\s｜●　]", "", sans_lectures(q["texte"])))
        if not bas <= n <= haut: erreurs.append(f"{i} : {n} caractères, {bas} à {haut} attendus")
    # Au N4, un kanji d'un autre niveau est écrit en kana ou porte sa lecture : ｛全部|ぜんぶ｝.
    if not q.get("test") and q["type"] in MINIMUM - ORAUX - {"contexte", "paraphrase", "ordre"}:
        lu = "".join([q.get("texte", ""), *q["choix"], "" if q["type"] in ECOUTE | {"usage"} else q["phrase"]])
        hors = sorted(set(re.findall(r"[㐀-鿿]", re.sub(r"｛.+?｝", "", lu))) - set(kanji))
        if hors: erreurs.append(f"{i} : kanji hors niveau {''.join(hors)}")
volumes = collections.Counter(q["type"] for q in questions if not q.get("test") and q["niveau"] == 4)
erreurs += [f"{t} : {volumes[t]} questions N4 au lieu de 15" for t in sorted(MINIMUM) if volumes[t] < 15]
# Répartition prévue pour le test : par niveau, 4 vocabulaire et kanji, 3 grammaire, 2 lecture, 3 écoute.
PARTIE = {"lecture_kanji": "v", "orthographe": "v", "contexte": "v", "paraphrase": "v", "forme": "g", "ordre": "g", "lecture": "l", "ecoute": "e"}
for n in (5, 4, 3):
    c = collections.Counter(PARTIE[q["type"]] for q in questions if q.get("test") and q["niveau"] == n)
    if c != {"v": 4, "g": 3, "l": 2, "e": 3}: erreurs.append(f"test N{n} : répartition {dict(c)}")
print("\n".join(erreurs) or f"Contenu valide : {len(mots)} mots, {len(kanji)} kanji, {len(grammaire)} points de grammaire, {len(questions)} questions")
sys.exit(bool(erreurs))
