"""Refuse un contenu invalide. Usage : python3 -I contenu/verifier.py"""
import collections, json, re, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import textes_fr  # noqa: E402
from audio import dialogues, empreinte, nom  # noqa: E402
from ecritures import en_kanji, en_trop, lire_ecritures  # noqa: E402
from questions import COURANTS, ecart  # noqa: E402

D = Path(__file__).resolve().parent.parent / "site" / "public" / "contenu"
mots, kanji, grammaire, questions, lecons, traits = (json.loads((D / f"{n}.json").read_text(encoding="utf-8")) for n in ("mots", "kanji", "grammaire", "questions", "lecons", "traits"))
KANA = re.compile(r"[ぁ-ゖァ-ヺー]+")
erreurs = []
vus = set()


def sans_lectures(t):
    return re.sub(r"｛(.+?)\|.+?｝", r"\1", t)


# Aide à la lecture, d'après les sujets d'exemple officiels de 2018 (jlpt.jp/samples/sample2018) : kanji qui restent nus.
# N5 : aucun. N4 : les plus courants. N3 : ceux du N5 et du N4. Les autres portent leur lecture, ou sont écrits en kana
# dans les questions de vocabulaire du N5 et du N4. À l'écoute, seuls les kanji d'un niveau plus difficile ont une lecture.
KANJI = re.compile(r"[㐀-鿿]")
du_niveau = lambda n: {k for k, f in kanji.items() if f["niveau"] >= n}
SANS_AIDE = {5: lambda t: du_niveau(5) if t == "ecoute" else set(), 4: lambda t: du_niveau(4) if t == "ecoute" else COURANTS, 3: lambda t: du_niveau(3) if t == "ecoute" else du_niveau(4)}
# Mots dont la lecture change dans une phrase : 来ます, 二杯.
LUS_AUTREMENT = {"来る|くる", "杯|はい"}
hira = lambda t: "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in t)


def bien_lu(i, lu):
    """Le mot de la carte a la même lecture dans sa phrase : 鶏肉 se lit とりにく, pas けいにく."""
    e, l = map(hira, i.split("|"))
    while e and l and e[-1] == l[-1]: e, l = e[:-1], l[:-1]
    return not KANJI.search(e) or e not in sans_lectures(hira(lu)) or l in hira(re.sub(r"｛.+?\|(.+?)｝", r"\1", lu))


VOCABULAIRE = {"lecture_kanji", "orthographe", "contexte", "paraphrase", "usage"}


def ecrit(q):
    """Ce qui est lu à l'écran, sans le mot testé ni les kanji à choisir."""
    if q["type"] in ("lecture_kanji", "orthographe"): return re.sub("【.+?】", "", q["phrase"])
    return "".join([q.get("texte", ""), q["phrase"], *q["choix"]])


ORAUX = {"ecoute_expression", "ecoute_reponse"}
ECOUTE = {"ecoute", "ecoute_tache", "ecoute_points", "ecoute_generale", "ecoute_dictee"} | ORAUX
# Longueur des textes, en caractères, autour de celle annoncée pour chaque niveau.
LONGUEURS = {5: {"lecture_courte": (70, 150), "lecture_moyenne": (200, 340), "lecture_info": (110, 330), "texte_trous": (130, 260)},
             4: {"lecture_courte": (90, 230), "lecture_moyenne": (350, 520), "lecture_info": (180, 450), "texte_trous": (180, 420)},
             3: {"lecture_courte": (130, 250), "lecture_moyenne": (330, 450), "lecture_longue": (500, 720), "lecture_info": (330, 650), "texte_trous": (250, 450)}}
LECTURE = {"lecture", "lecture_courte", "lecture_moyenne", "lecture_longue", "lecture_info"}
# Exercices qui ne sont pas fabriqués à partir des mots : 15 questions au moins de chaque.
MINIMUM = {"contexte", "paraphrase", "usage", "ordre", "texte_trous", "lecture_courte", "lecture_moyenne", "lecture_info", "ecoute_tache", "ecoute_points", "ecoute_dictee"} | ORAUX
MINIMUM = {5: MINIMUM - {"usage"}, 4: MINIMUM, 3: MINIMUM | {"lecture_longue", "ecoute_generale"}}
sons = json.loads((ICI / "audio.json").read_text()) if (ICI / "audio.json").exists() else {}
ecritures = lire_ecritures()
for m in mots:
    i = m["id"]
    if i in vus: erreurs.append(f"{i} : en double")
    vus.add(i)
    origine, _, lecture = i.partition("|")
    if lecture != m["lecture"] or m["ecriture"] != ecritures.get(i, origine) or m.get("enKanji") != en_kanji(i, m["ecriture"]): erreurs.append(f"{i} : écriture différente de ecritures.txt. Lancer preparer.py")
    if not KANA.fullmatch(m["lecture"]): erreurs.append(f"{i} : lecture pas en kana")
    if not m["sens"] or any(not s.strip() for s in m["sens"]): erreurs.append(f"{i} : sens vide")
    if m["niveau"] not in (3, 4, 5): erreurs.append(f"{i} : niveau inconnu")
    if any(k not in kanji for k in m["kanji"]): erreurs.append(f"{i} : kanji sans fiche")
    p = m.get("phrase")
    if m["niveau"] == 5 and p and KANJI.search(p["jp"]) and (sans_lectures(p.get("lu", "")) != p["jp"] or KANJI.search(re.sub("｛.+?｝", "", p["lu"]))): erreurs.append(f"{i} : phrase N5 sans toutes ses lectures. Lancer lectures.py puis questions.py")
    if p and p.get("lu") and i not in LUS_AUTREMENT and not bien_lu(i, p["lu"]): erreurs.append(f"{i} : lecture différente dans sa phrase, {p['lu']}. À corriger dans lectures-corrections.json")
    if m.get("lireDes") == 0 and p and KANJI.search(p["jp"]) and sans_lectures(p.get("lu", "")) != p["jp"]: erreurs.append(f"{i} : phrase d'un mot trop dur sans ses lectures. Lancer lectures.py puis questions.py")
    if p and not (p["jp"] and p["fr"]): erreurs.append(f"{i} : phrase incomplète")
# Deux cartes qui montrent le même mot et le même sens : une seule suffit.
memes = collections.defaultdict(list)
for m in mots:
    for x in m["sens"]: memes[m["ecriture"], m["lecture"], x].append(m["id"])
erreurs += [f"{' et '.join(l)} : même mot et même sens" for l in memes.values() if len(l) > 1]
erreurs += [f"ecritures.txt : mot absent du site : {i}" for i in ecritures if i not in vus]
for k, v in kanji.items():
    if not v["sens"] or not (v["on"] or v["kun"]): erreurs.append(f"{k} : fiche incomplète")
if len(mots) < 3400 or len(kanji) != 898: erreurs.append(f"volume inattendu : {len(mots)} mots, {len(kanji)} kanji")
liens = {f"mot:{m['id']}" for m in mots} | {f"gram:{g['id']}" for g in grammaire}
ids = [g["id"] for g in grammaire] + [q["id"] for q in questions]
erreurs += [f"{i} : en double" for i, n in collections.Counter(ids).items() if n > 1]
for g in grammaire:
    if any(not str(g[c]).strip() for c in ("titre", "sens", "formation", "explication")) or g["niveau"] not in (3, 4, 5): erreurs.append(f"{g['id']} : fiche incomplète")
    n = sum(q.get("lien") == f"gram:{g['id']}" and q["type"] == "forme" and not q.get("test") and not q.get("examen") for q in questions)
    if n < 4: erreurs.append(f"{g['id']} : {n} phrases au lieu de 4")
for q in questions:
    i = q["id"]
    nb = 3 if q["type"] in ORAUX else 4
    if q["type"] == "ecoute_dictee":
        l = [*q["morceaux"], *q["pieges"]]
        if "".join(q["morceaux"]) != q["phrase"][:-1] or q["choix"] != [q["phrase"]]: erreurs.append(f"{i} : les morceaux ne font pas la phrase")
        if len(set(map(sans_lectures, l))) != len(l) or len(q["morceaux"]) < 4 or not 1 <= len(q["pieges"]) <= 2 or len(l) > 9: erreurs.append(f"{i} : 4 morceaux au moins, 1 ou 2 en trop, 9 en tout, tous différents")
        if len(q["raisons"]) != len(q["pieges"]) or not all(q["raisons"]): erreurs.append(f"{i} : raison manquante")
        # Deux mots qui se prononcent pareil ne se distinguent pas à l'oreille.
        lus = [hira(re.sub(r"｛.+?\|(.+?)｝", r"\1", x)) for x in l]
        if len(set(lus)) != len(lus): erreurs.append(f"{i} : deux morceaux se prononcent pareil")
        nus = "".join(sorted(set(KANJI.findall(re.sub(r"｛.+?｝", "", "".join(l)))) - SANS_AIDE[q["niveau"]]("texte")))
        if nus: erreurs.append(f"{i} : kanji sans lecture {nus}")
    elif len(q["choix"]) != nb or len(set(q["choix"])) != nb or not all(q["choix"]): erreurs.append(f"{i} : il faut {nb} choix différents")
    if q["type"] != "ecoute_dictee" and len(q["raisons"]) != nb - 1 or not all(q["raisons"]): erreurs.append(f"{i} : raison manquante")
    # Chaque choix dit ce qu'il veut dire et pourquoi il va ou non : trop court, on ne comprend pas.
    # La correction d'un mot ou d'une règle montre le sens de chaque choix à part, puis la raison : elle les sépare au « : ».
    if q["type"] in (MOTS := ("contexte", "paraphrase", "usage")) + ("forme", "texte_trous"):
        for t in (*([q["pourquoi"]] if q["type"] in MOTS else []), *q["raisons"]):
            if not re.match(r"« [^»]+ »[^:.]* : .", t): erreurs.append(f"{q['id']} : commencer par « le sens » : puis la raison, {t}")
        if q["type"] != "texte_trous" and (q["type"] in MOTS or not q.get("lien")) and not re.match(r"[^A-Za-zÀ-ÿ]+ : .+\n.", q["explication"]): erreurs.append(f"{q['id']} : la dernière ligne commence par mot（lecture） : sens, puis la traduction")
    # La correction montre les phrases du dialogue ou du texte qui donnent la réponse.
    if q["type"] in ECOUTE - ORAUX - {"ecoute_dictee"} | LECTURE:
        if not q.get("cles") or len(q["cles"]) != len(q["explication"].split("\n")) or not all(q["cles"]): erreurs.append(f"{i} : écrire les phrases clés du dialogue ou du texte et leur traduction (« ! »)")
        for t in (q.get("pourquoi", ""), *q["raisons"]):
            if not re.match(r"« [^»]+ »[^:.]* : .", t): erreurs.append(f"{i} : commencer par « le sens » : puis la raison, {t}")
    # Une réponse entendue : sa traduction est dans textes-fr.txt, l'explication dit pourquoi elle va avec la phrase ou la situation.
    if q["type"] in ORAUX:
        for t in (q["explication"], *q["raisons"]):
            if len(sans_lectures(t)) < 40: erreurs.append(f"{i} : explication trop courte : {t}")
    if q["type"] in ("lecture_kanji", "orthographe"):
        for t in q["raisons"]:
            if not re.match(r"(« [^»]+ »|Ce mot n’existe pas|Ce n’est pas [^:«».]+) : .{15,}", t): erreurs.append(f"{i} : dire ce que veut dire ce choix, puis pourquoi il est faux, {t}")
        if not q.get("lien") or not re.match(r"[^A-Za-zÀ-ÿ]+ : .+\n.", q["explication"]): erreurs.append(f"{i} : il faut la carte du mot, et l'explication mot（lecture） : sens, puis la traduction")
    if q["type"] in ("forme", "contexte", "paraphrase", "usage", "texte_trous") or "pourquoi" in q:
        # Les « raisons » d'une phrase à remettre en ordre disent seulement la place de chaque morceau.
        for t in (q.get("pourquoi", ""), *(q["raisons"] if q["type"] != "ordre" else [])):
            if len(sans_lectures(t)) < 40: erreurs.append(f"{i} : explication trop courte : {t}")
    if q["type"] == "ordre" and (not q.get("pourquoi") or len(q.get("sensMorceaux", [])) != 4 or not all(q["sensMorceaux"])): erreurs.append(f"{i} : écrire le sens des 4 morceaux (« * ») et comment trouver l'ordre (« > »)")
    if not q["phrase"] or not q["explication"]: erreurs.append(f"{i} : texte manquant")
    if q["type"] in VOCABULAIRE | {"forme", "ordre", "texte_trous"} and "\n" not in q["explication"]: erreurs.append(f"{i} : le sens ou la règle, puis la traduction, sur deux lignes")
    if q.get("lien") and q["lien"] not in liens: erreurs.append(f"{i} : carte inconnue {q['lien']}")
    if not q.get("lien") and not q.get("test") and q["type"] not in LECTURE | ECOUTE: erreurs.append(f"{i} : sans carte liée")
    marque = {"forme": "（　）", "contexte": "（　）", "ordre": "★", "lecture_kanji": "【", "orthographe": "【", "paraphrase": "【", "usage": "【", "texte_trous": "（　）"}.get(q["type"], "")
    if q["phrase"].count(marque) != 1 and marque: erreurs.append(f"{i} : repère {marque} attendu une fois")
    if q.get("audio") and sum(x.get("audio") == q["audio"] for x in questions) > 1: erreurs.append(f"{i} : fichier audio partagé avec une autre question")
    if len(i) > 190: erreurs.append(f"{i} : identifiant trop long")
    if q["type"] in ECOUTE:
        if not (D / "audio" / f"{q['audio']}.mp3").is_file(): erreurs.append(f"{i} : audio absent")
        elif sons.get(q["audio"]) != empreinte(q): erreurs.append(f"{i} : audio à refaire, le texte a changé")
    if q.get("test") or q["type"] not in ECOUTE:
        nus = "".join(sorted(set(KANJI.findall(re.sub(r"｛.+?｝", "", ecrit(q)))) - SANS_AIDE[q["niveau"]](q["type"])))
        if nus: erreurs.append(f"{i} : kanji sans lecture {nus}")
        if q["niveau"] > 3 and q["type"] in VOCABULAIRE and "｛" in ecrit(q): erreurs.append(f"{i} : à écrire en kana, sans lecture au-dessus")
    if a := q.get("avecKanji"):
        en_kana_seul = lambda t: re.sub(r"‹.+?\|(.+?)›", r"\1", t)
        paires = [(a.get("phrase"), q["phrase"]), *zip(a.get("choix", []), q["choix"])]
        if any(x and (en_kana_seul(x) != y or "‹" not in x) for x, y in paires): erreurs.append(f"{i} : la phrase avec ses kanji ne correspond plus à la phrase en kana")
        if q.get("test") or q.get("examen"): erreurs.append(f"{i} : un examen garde ses kana")
    # Le dialogue écrit, affiché après la réponse, porte les mêmes lectures qu'un texte à lire du même niveau.
    if q["type"] in ECOUTE:
        nus = "".join(sorted(set(KANJI.findall(re.sub(r"｛.+?｝", "", q["script"]))) - SANS_AIDE[q["niveau"]]("texte")))
        if nus: erreurs.append(f"{i} : dialogue écrit, kanji sans lecture {nus}")
    if q["type"] in LECTURE | {"texte_trous"} and not q.get("texte"): erreurs.append(f"{i} : texte à lire absent")
    if q["type"] in ORAUX | {"ecoute_generale"} and sorted(q["ordre"]) != list(range(nb)): erreurs.append(f"{i} : ordre des choix invalide")
    if (q["type"] == "ecoute_expression") != bool(q.get("situation")): erreurs.append(f"{i} : situation absente ou de trop")
    if q["type"] == "texte_trous" and q["texte"].count("（　）") != 1: erreurs.append(f"{i} : un seul trou attendu dans le texte")
    if q["type"] in LONGUEURS.get(q["niveau"], {}):
        bas, haut = LONGUEURS[q["niveau"]][q["type"]]
        n = len(re.sub(r"[\s｜●　]", "", sans_lectures(q["texte"])))
        if not bas <= n <= haut: erreurs.append(f"{i} : {n} caractères, {bas} à {haut} attendus")
    # Écoute : dans les choix écrits, un kanji d'un niveau plus difficile est en kana ou porte sa lecture.
    if q["type"] in ECOUTE - ORAUX - {"ecoute"}:
        hors = sorted(set(re.findall(r"[㐀-鿿]", re.sub(r"｛.+?｝", "", "".join(q["choix"])))) - {k for k, f in kanji.items() if f["niveau"] >= q["niveau"]})
        if hors: erreurs.append(f"{i} : kanji hors niveau {''.join(hors)}")
# Un mot que l'on écrit en hiragana ne revient nulle part en kanji : ni question sur ses kanji, ni phrase, ni explication.
en_kana = {i for i, f in ecritures.items() if not KANJI.search(f)}
erreurs += [f"{q['id']} : question de kanji sur un mot écrit en hiragana" for q in questions if q["type"] in ("lecture_kanji", "orthographe") and q.get("lien", "")[4:] in en_kana]
interdits = en_trop(vus, ecritures)
textes = [(m["id"], m["phrase"]["jp"]) for m in mots if m.get("phrase")] + [(x.get("id", "?"), json.dumps(x, ensure_ascii=False)) for x in [*grammaire, *questions, *(y for v in json.loads((D / "lecons-grammaire.json").read_text(encoding="utf-8")).values() for y in (v if isinstance(v, list) else [{"id": k, **z} for k, z in v.items()]))]]
for i, t in textes:
    # Les identifiants « 沢山|たくさん » ne sont jamais montrés.
    t = re.sub(r'"(?:id|lien|mots)": (?:"[^"]*"|\[[^\]]*\])', "", t)
    if x := interdits.search(sans_lectures(t)): erreurs.append(f"{i} : {x[0]} s'écrit en hiragana")
for n, types in MINIMUM.items():
    volumes = collections.Counter(q["type"] for q in questions if not q.get("test") and not q.get("examen") and q["niveau"] == n)
    erreurs += [f"{t} : {volumes[t]} questions N{n} au lieu de 15" for t in sorted(types) if volumes[t] < 15]
# Choix des questions de kanji : prendre la réponse la plus proche des trois autres, ou la plus éloignée, ne doit pas donner la bonne.
for type_ in ("lecture_kanji", "orthographe"):
    for n in (5, 4, 3):
        gains = {"proche": [], "éloignée": []}
        for q in questions:
            if q["type"] == type_ and q["niveau"] == n:
                loin = [sum(ecart(a, b) for b in q["choix"]) for a in q["choix"]]
                for ruse, but in (("proche", min(loin)), ("éloignée", max(loin))):
                    gains[ruse].append((loin[0] == but) / loin.count(but))
        erreurs += [f"{type_} N{n} : {100 * sum(l) / len(l):.0f} % de bonnes réponses en prenant la plus {ruse} des autres" for ruse, l in gains.items() if sum(l) / len(l) > 0.35]
# Ni en écartant les kanji que le site n'enseigne pas.
for n in (5, 4, 3):
    for test in (False, True):
        l = [[sum("㐀" <= c <= "鿿" and c not in kanji for c in x) for x in q["choix"]] for q in questions if q["type"] == "orthographe" and q["niveau"] == n and bool(q.get("test")) == test]
        gain = sum((x[0] == min(x)) / x.count(min(x)) for x in l) / len(l)
        if gain > 0.35: erreurs.append(f"orthographe N{n}{' (test)' if test else ''} : {100 * gain:.0f} % de bonnes réponses en écartant les kanji que le site n'enseigne pas")
# Réserve du test de niveau : de quoi tirer dix tests différents. Un test est décrit par TEST dans site/src/logique/questions.ts.
TEST = {"lecture_kanji": 1, "orthographe": 1, "contexte": 1, "paraphrase": 1, "forme": 2, "ordre": 1, "lecture": 2, "ecoute": 3}
for n in (5, 4, 3):
    c = collections.Counter(q["type"] for q in questions if q.get("test") and q["niveau"] == n)
    if c != {t: 10 * nb for t, nb in TEST.items()}: erreurs.append(f"test N{n} : répartition {dict(c)}")
for champ in ("phrase", "texte"):
    vues = collections.Counter((q.get("texte", ""), q["phrase"]) if champ == "phrase" else q["texte"] for q in questions if q.get("test") and (champ == "phrase" or q.get("texte")) and q["type"] != "ecoute")
    erreurs += [f"test : {champ} en double, {x}" for x, nb in vues.items() if nb > 1]
entrainement = {sans_lectures(q["phrase"]) for q in questions if not q.get("test")}
erreurs += [f"{q['id']} : phrase déjà vue à l'entraînement" for q in questions if q.get("test") and q["type"] not in ("lecture", "ecoute") and sans_lectures(q["phrase"]) in entrainement]
# Réserve des examens blancs : de quoi en passer quatre au N3, deux au N5 et un au N4, sans revoir une question. Au N5, le reste vient de l'entraînement. Un examen est décrit par PLAN dans site/src/logique/examen.ts.
EXAMEN = {5: (2, {"contexte": 6, "paraphrase": 3, "ordre": 2}),
          4: (1, {"contexte": 8, "paraphrase": 4, "usage": 4, "ordre": 4, "texte_trous": 1, "lecture_courte": 3, "lecture_moyenne": 1, "lecture_info": 1, "ecoute_tache": 8, "ecoute_points": 7, "ecoute_expression": 5, "ecoute_reponse": 8}),
          3: (4, {"contexte": 11, "paraphrase": 5, "usage": 5, "ordre": 5, "texte_trous": 1, "lecture_courte": 4, "lecture_moyenne": 2, "lecture_longue": 1, "lecture_info": 1, "ecoute_tache": 6, "ecoute_points": 6, "ecoute_generale": 3, "ecoute_expression": 4, "ecoute_reponse": 9})}
for n, (nb, plan) in EXAMEN.items():
    # Un texte à lire compte pour un, avec toutes ses questions.
    c = collections.Counter(t for t, _ in {(q["type"], q.get("groupe") or q["id"]) for q in questions if q.get("examen") and q["niveau"] == n})
    if c != {t: nb * x for t, x in plan.items()}: erreurs.append(f"examen N{n} : répartition {dict(c)}")
    # Le tirage écarte deux questions sur le même mot ou la même règle : dans la réserve, chacun ne sert qu'une fois, sauf entre deux textes.
    liens = {}
    for q in questions:
        if q.get("examen") and q["niveau"] == n and q.get("lien"): liens.setdefault(q["lien"], []).append(q)
    erreurs += [f"examen N{n} : {k} sert deux fois, {' et '.join(q['id'] for q in l)}" for k, l in liens.items() if len(l) > 1 and not all(q.get("groupe") for q in l)]
hors_examen = {(sans_lectures(q.get("texte", "")), sans_lectures(q["phrase"]), q.get("script", "")) for q in questions if not q.get("examen")}
erreurs += [f"{q['id']} : question d'examen déjà vue à l'entraînement" for q in questions if q.get("examen") and (sans_lectures(q.get("texte", "")), sans_lectures(q["phrase"]), q.get("script", "")) in hors_examen]
# Leçons : chaque kanji une seule fois, avec son tracé et des mots qui existent.
appris = [f["kanji"] for l in lecons for f in l["kanji"]]
erreurs += [f"leçon {i} : en double" for i, n in collections.Counter(l["id"] for l in lecons).items() if n > 1]
erreurs += [f"leçons : {k} en double" for k, n in collections.Counter(appris).items() if n > 1]
erreurs += [f"leçons : {k} absent" for k in kanji if k not in set(appris)]
for l in lecons:
    if l["niveau"] not in (3, 4, 5) or not l["titre"] or not l["kanji"]: erreurs.append(f"leçon {l['id']} : incomplète")
    for f in l["kanji"]:
        k = f["kanji"]
        if not f["sens"] or not (f["on"] or f["kun"]): erreurs.append(f"leçon {l['id']} : {k} incomplet")
        if any(m not in vus or k not in ecritures.get(m, m) for m in f["mots"]): erreurs.append(f"leçon {l['id']} : mot inconnu pour {k}")
        if not traits.get(k) or len(traits[k]) != kanji.get(k, {}).get("traits", len(traits.get(k, []))): erreurs.append(f"leçon {l['id']} : tracé de {k} absent ou faux")
# Un mot raté se retrace en entier, même avec des kanji sans leçon. Relancer lecons.py après avoir ajouté un mot.
traits_mots = json.loads((D / "traits-mots.json").read_text(encoding="utf-8"))
des_mots = {k for m in mots for k in KANJI.findall(m["ecriture"])}
if des_mots - set(traits) != set(traits_mots): erreurs.append(f"traits-mots : à refaire avec lecons.py, écart sur {(des_mots - set(traits)) ^ set(traits_mots)}")
# Révision des kana : un tracé pour chaque kana simple, avec ou sans accent.
kana = json.loads((D / "kana.json").read_text(encoding="utf-8"))
if len(kana) != 142 or not all(re.fullmatch("[ぁ-ゖァ-ヺ]", k) and 1 <= len(t) <= 6 for k, t in kana.items()): erreurs.append(f"kana : {len(kana)} tracés, 142 attendus")
# Un son enregistré par lecture. Les 104 kana en ont 101 : を se lit comme お, ぢ comme じ et づ comme ず.
sons_kana = json.loads((D / "sons-kana.json").read_text(encoding="utf-8"))
if len(sons_kana) != 101 or min(map(len, sons_kana.values())) < 2000: erreurs.append(f"kana : {len(sons_kana)} sons, 101 attendus")
# Chaque mot a sa voix, et chaque voix son mot.
voix = {nom(m["id"]) for m in mots}
fichiers = {f.stem for f in (D / "voix").glob("*.mp3") if f.stat().st_size > 1500}
if len(voix) != len(mots) or voix != fichiers: erreurs.append(f"voix des mots : {len(voix - fichiers)} absentes, {len(fichiers - voix)} en trop. Lancer sons_mots.py")
# Leçons de grammaire : chaque règle une seule fois, avec toute son explication et ses exercices.
g = json.loads((D / "lecons-grammaire.json").read_text(encoding="utf-8"))
niveaux = {x["id"]: x["niveau"] for x in grammaire}
# Le japonais cité en français a toutes ses lectures, sauf un mot déjà suivi de la sienne : 方（かた）.
cites = [(x["id"], x[c]) for x in grammaire for c in ("titre", "formation", "explication")] + [(l["id"], x["fr"]) for l in g["lecons"] for x in l["dialogue"]] + [(l["id"], t) for l in g["lecons"] for t in (l["question"].get("pourquoi", ""), *l["question"].get("raisons", []))]
for nom, x in g["regles"].items():
    cites += [(nom, t) for t in [*(c["schema"] for c in x["construire"]), x["quand"], x["piege"]["pourquoi"], x["dire"]["situation"], x["dire"]["pourquoi"], *x["dire"]["raisons"], x["ordre"].get("pourquoi", "")]]
erreurs += [f"{nom} : kanji sans lecture : {t}" for nom, t in cites if re.search("[㐀-鿿]", re.sub("｛.+?｝|[㐀-鿿]（[ぁ-ゖ]{2,}）", "", t))]
vues = collections.Counter(r for l in g["lecons"] for r in l["regles"])
erreurs += [f"leçons de grammaire : {r} {vues[r]} fois" for r in niveaux if vues[r] != 1]
erreurs += [f"leçon {q['audio']} : audio absent ou à refaire" for q in dialogues() if q["audio"].startswith("lecon-") and not ((D / "audio" / f"{q['audio']}.mp3").is_file() and sons.get(q["audio"]) == empreinte(q))]
def extrait(t):
    return re.sub(r"[。、？！」「…\s]", "", sans_lectures(t))


for l in g["lecons"]:
    i, textes = f"leçon {l['id']}", [x["jp"] for x in l["dialogue"]]
    if len(l["dialogue"]) < 6 or len(l["mots"]) < 4 or len(set(l["mots"])) != len(l["mots"]) or not l["titre"] or not l["situation"]: erreurs.append(f"{i} : incomplète")
    if any(m not in vus for m in l["mots"]): erreurs.append(f"{i} : mot inconnu")
    expressions = l.get("expressions", [])
    if (len(expressions) < 3 or any(not e["jp"] or not e["fr"] for e in expressions)
            or any(len({sans_lectures(e[champ]) for e in expressions}) != len(expressions) for champ in ("jp", "fr"))):
        erreurs.append(f"{i} : trois expressions distinctes et traduites attendues")
    textes += [t for e in expressions for t in (e["jp"], e["fr"])]
    if len(set(l["question"]["choix"])) != 3: erreurs.append(f"{i} : question sur le dialogue incomplète")
    # Au N3, la correction montre la réplique qui répond, puis pourquoi chaque choix va ou non. Aux autres niveaux, voir ateliers-ecoute.
    if l["niveau"] == 3:
        q = l["question"]
        if not q.get("repliques") or any(not 0 <= n < len(l["dialogue"]) for n in q["repliques"]): erreurs.append(f"{i} : réplique qui donne la réponse absente")
        for t, minimum in [(q.get("pourquoi", ""), 60), *((t, 50) for t in q.get("raisons", ["", ""]))]:
            if len(re.sub(r"｛(.+?)\|.+?｝", r"\1", t)) < minimum: erreurs.append(f"{i} : question sur le dialogue : explication trop courte : {t}")
    for nom in l["regles"]:
        x = g["regles"][nom]
        if niveaux.get(nom) != l["niveau"]: erreurs.append(f"{i} : {nom} n'est pas une règle N{l['niveau']}")
        if any(not x.get(c) for c in ("repliques", "construire", "quand", "piege", "dire", "ordre", "observer", "nuance", "produire", "rappel")): erreurs.append(f"{i} : {nom} incomplète"); continue
        if any(not 0 <= n < len(l["dialogue"]) for n in x["repliques"]): erreurs.append(f"{i} : {nom} renvoie à une réplique absente"); continue
        parties = x["observer"]
        phrase = extrait("".join(p["jp"] for p in parties))
        if len(parties) < 2 or any(not p["jp"] or not p["role"] for p in parties):
            erreurs.append(f"{i} : {nom} : décomposition incomplète")
        if not any(phrase in extrait(l["dialogue"][n]["jp"]) for n in x["repliques"]):
            erreurs.append(f"{i} : {nom} : extrait absent des répliques indiquées : {phrase}")
        textes += [x["nuance"], *(t for p in parties for t in (p["jp"], p["role"]))]
        for type_exercice in ("produire", "rappel"):
            ex = x[type_exercice]
            textes += [ex["consigne"], ex["phrase"], ex["pourquoi"]]
            if not ex["consigne"] or not ex["pourquoi"] or ex["phrase"].count("（　）") != 1:
                erreurs.append(f"{i} : {nom} : {type_exercice} attend une consigne, un seul trou et une correction")
            # La correction montre la traduction de la phrase, puis pourquoi c'est cette règle et comment construire la réponse.
            explique = re.fullmatch(r"«\s[^»]+[.!?…]\s» (.+)", ex["pourquoi"])
            if not explique or len(re.sub(r"｛(.+?)\|.+?｝", r"\1", explique[1])) < 60:
                erreurs.append(f"{i} : {nom} : {type_exercice} : commencer par « la traduction. », puis expliquer la règle en 60 caractères au moins : {ex['pourquoi']}")
            solutions = ex["reponses"]
            if not solutions or len(set(solutions)) != len(solutions) or any(not re.fullmatch("[ぁ-ゖー]+", s) for s in solutions):
                erreurs.append(f"{i} : {nom} : {type_exercice} attend des réponses distinctes en hiragana")
            ecritures = ex.get("ecritures", [])
            if (l["niveau"] > 3) != bool(ecritures): erreurs.append(f"{i} : {nom} : {type_exercice} : écritures en kanji attendues aux niveaux N5 et N4 seulement")
            if ecritures and (len(set(ecritures)) != len(ecritures) or list(dict.fromkeys(re.sub(r"｛[^|]+\|([^｝]+)｝", r"\1", e) for e in ecritures)) != solutions
                    or any(not re.fullmatch("(?:[ぁ-ゖー]|｛[一-龯々]+\\|[ぁ-ゖー]+｝)+", e) for e in ecritures)):
                erreurs.append(f"{i} : {nom} : {type_exercice} : écritures en double, sans lecture ou différentes des réponses")
            textes += ecritures
        if extrait(x["produire"]["phrase"]) == extrait(x["rappel"]["phrase"]):
            erreurs.append(f"{i} : {nom} : le rappel doit proposer une autre phrase")
        for t in (x["dire"]["pourquoi"], *x["dire"]["raisons"]):
            # La correction montre la traduction à part, puis la raison.
            if not re.match(r"(«\s[^»]+[.!?…]\s»|[^«».]+(«\s[^»]+\s»)?\.) [^a-z,:]", t): erreurs.append(f"{i} : {nom} : commencer par « la traduction. », puis la raison, {t}")
            if len(re.sub(r"｛(.+?)\|.+?｝", r"\1", t)) < 60: erreurs.append(f"{i} : {nom} : explication trop courte : {t}")
        if len(set(x["dire"]["choix"])) != 3 or len(x["dire"]["raisons"]) != 2 or not all(x["dire"]["raisons"]): erreurs.append(f"{i} : {nom} : trois choix et deux raisons attendus")
        if x["piege"]["faux"] == x["piege"]["juste"]: erreurs.append(f"{i} : {nom} : piège identique à la phrase juste")
        m = x["ordre"]["morceaux"]
        if len(m) < 4 or any(sorted(a) != sorted(m) or a == m for a in x["ordre"]["autres"]): erreurs.append(f"{i} : {nom} : morceaux incohérents")
        if len(re.sub(r"｛(.+?)\|.+?｝", r"\1", x["ordre"].get("pourquoi", ""))) < 60: erreurs.append(f"{i} : {nom} : dire comment trouver l'ordre, en 60 caractères au moins")
        textes += [c["jp"] for c in x["construire"]] + [x["piege"]["faux"], x["piege"]["juste"], *x["dire"]["choix"], *m]
    nus = [t for t in textes if re.search("[㐀-鿿]", re.sub("｛.+?｝", "", t))]
    erreurs += [f"{i} : kanji sans lecture : {t}" for t in nus]
# Chaque texte et chaque dialogue a sa traduction pour la correction, et elle suit le japonais.
traductions, manques = textes_fr.assembler(questions)
erreurs += manques
fichier = D / "textes-fr.json"
if not manques and (not fichier.is_file() or json.loads(fichier.read_text(encoding="utf-8")) != textes_fr.typographie(traductions)): erreurs.append("textes-fr.json n'est pas à jour : relancer textes_fr.py")
print("\n".join(erreurs) or f"Contenu valide : {len(mots)} mots, {len(kanji)} kanji, {len(grammaire)} points de grammaire, {len(questions)} questions, {len(lecons)} leçons de kanji, {len(g['lecons'])} de grammaire")
sys.exit(bool(erreurs))
