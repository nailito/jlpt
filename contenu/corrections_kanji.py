"""Écrit la correction des exercices de kanji (lecture_kanji et orthographe), pour questions.py.

Chaque mauvais choix dit d'abord ce qu'il veut dire (« professeur » : …) ou « Ce mot n'existe pas : … », puis d'où vient l'erreur
et ce qu'il fallait : la lecture prise dans un autre mot, un son trop court, un kanji qui ressemble à un autre.
Entrées : les mots et les leçons du site, kanji-proches.txt, JMdict, Kanjidic, KanjiVG.
"""
import collections, functools, gzip, re
import xml.etree.ElementTree as ET
from pathlib import Path

from preparer import KANJI, lire_tgz

ICI = Path(__file__).resolve().parent
VOISE = dict(zip("かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"))
SOURD = {v: k for k, v in VOISE.items()}
# À l'intérieur d'un mot, ち et つ voisés s'écrivent plutôt じ et ず : 一日中（いちにちじゅう）.
VOISE_ECRIT = {"ち": "じ", "つ": "ず"}
FINALES = "うくぐすつぬぶむるい"
RONDS = dict(zip("はひふへほ", "ぱぴぷぺぽ"))
LONGUES = "ういおえあー"
NOMS = re.compile("(Afrique|Amérique|Asie|Bouddha|Dieu|États-Unis|Europe|France|Japon|Noël|Nouvel An|Tokyo|Chine|Corée)")
# Les morceaux de KanjiVG, écrits avec des signes que tous les appareils affichent.
MORCEAUX = {"⻌": "辶", "⻍": "辶", "⻖": "阝", "⻏": "阝", "⺨": "犭", "飠": "食", "礻": "ネ", "⺮": "竹", "⺡": "氵"}
PLACES = {"left": "à gauche", "right": "à droite", "top": "en haut", "bottom": "en bas", "nyo": "à gauche", "tare": "au-dessus", "kamae": "autour"}
# Le radical d'un verbe dans un mot composé : 入る（いる） donne いり dans 入口.
RADICAL = dict(zip("うくぐすつぬぶむる", "いきぎしちにびみり"))
# Lectures courtes que le dictionnaire ne donne pas à ces kanji.
DECOUPES = {("本当", "ほんと"): ["ほん", "と"], ("切符", "きっぷ"): ["きっ", "ぷ"], ("真っ赤", "まっか"): ["ま", "っ", "か"], ("日本", "にほん"): ["に", "ほん"]}
hira = lambda t: "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in t)
debut = lambda t: t[0].upper() + t[1:]


def lire_proches():
    """kanji-proches.txt : {clé: {partie: texte}}, où la partie est « différences », « morceaux », « sens » ou « mots »."""
    res, partie = collections.defaultdict(dict), None
    for l in (ICI / "kanji-proches.txt").read_text(encoding="utf-8").splitlines():
        if l.startswith("== "):
            partie = l[3:]
        elif l.strip() and l[0] != "#":
            cle, _, texte = l.partition(" =")
            res["".join(sorted(cle)) if partie == "différences" else cle][partie] = texte.strip().replace("'", "’")
    return res


def lire_morceaux():
    """Les deux morceaux d'un kanji, quand il en a exactement deux et qu'ils font tout le kanji : 持 = 扌 à gauche, 寺 à droite."""
    ns, res = "{http://kanjivg.tagaini.net}", {}
    traits = lambda g: len(list(g.iter("path")))

    def premiers(g):
        for x in g.findall("g"):
            if x.get(ns + "position") and x.get(ns + "element"):
                yield x.get(ns + "position"), MORCEAUX.get(x.get(ns + "element"), x.get(ns + "element")), traits(x)
            else:
                yield from premiers(x)
    for k in ET.fromstring(gzip.open(ICI / "sources" / "kanjivg.xml.gz").read()).iter("kanji"):
        g = k.find("g")
        l = list(premiers(g))
        if len(l) == 2 and sum(n for *_, n in l) == traits(g) and all(p in PLACES and "一" <= e <= "鿿" for p, e, _ in l):
            res.setdefault(g.get(ns + "element"), [(p, e) for p, e, _ in l])
    return res


class Correcteur:
    """« situer » vient de questions.py, « proches » dit quels kanji se ressemblent."""

    def __init__(self, mots, sens_lecons, kanji, connus, proches, situer):
        self.mots, self.kanji, self.connus, self.proches, self.situer = mots, kanji, connus, proches, situer
        self.decouper, self.formes = functools.lru_cache(None)(self.decouper), functools.lru_cache(None)(self.formes)
        notes = lire_proches()
        self.notes, self.morceaux = notes, lire_morceaux()
        self.sens_kanji = {**{k: s.replace(" ; ", ", ") for k, s in sens_lecons.items()}, **{k: n["sens"] for k, n in notes.items() if "sens" in n}}
        self.erreurs_possibles = functools.lru_cache(None)(self.erreurs_possibles)
        # Le premier kanji qui a cette lecture chinoise. La lecture japonaise d'un kanji sans rapport n'explique rien.
        self.lectures_chinoises = {}
        for rang, cout in ((slice(1), 3), (slice(1, None), 3.5)):
            for k in self.sens_kanji:
                for v in kanji.get(k, {"on": []})["on"][rang]:
                    self.lectures_chinoises.setdefault(v, (k, cout))
        self.par_ecriture, self.par_lecture = {}, {}
        # Un mot plus facile passe avant ses homonymes.
        for m in sorted(mots, key=lambda m: -m["niveau"]):
            mot = (m["ecriture"], m["lecture"], self.court(m["sens"][0]))
            self.par_ecriture.setdefault(m["ecriture"], mot)
            self.par_lecture.setdefault(hira(m["lecture"]), mot)
        courants = []
        for w in lire_tgz("jmdict-fre.tgz")["words"]:
            kj, kn = [[x["text"] for x in w[c] if x["common"]] for c in ("kanji", "kana")]
            sens = next((g["text"] for s in w["sense"] for g in s["gloss"]), "")
            corrige = notes.get(kj[0], {}).get("mots") if kj else None
            # Un kanji seul n'est souvent pas un mot : le dictionnaire donne alors un sens rare, sauf s'il est corrigé à la main.
            if kj and kn and sens and corrige != "-" and (corrige or len(kj[0]) > 1):
                courants.append((kj[0], kn[0], corrige or self.court(sens)))
        for e, l, s in courants:
            self.par_ecriture.setdefault(e, (e, l, s))
            self.par_lecture.setdefault(hira(l), (e, l, s))
        # Dans quel mot un kanji se lit ainsi. Les mots du site d'abord, les plus faciles et les plus courts devant.
        self.emplois = collections.defaultdict(list)
        du_site = [(m["ecriture"], m["lecture"], self.court(m["sens"][0]), 5 - m["niveau"]) for m in mots]
        for e, l, s, rang in [*du_site, *((*x, 9) for x in courants)]:
            if len(e) > 4 or rang == 9 and (len(KANJI.findall(e)) < 2 or any(k not in self.sens_kanji for k in KANJI.findall(e))):
                continue
            for c, p in zip(e, self.decouper(e, hira(l)) or ()):
                if KANJI.match(c):
                    self.emplois[c, p].append((rang, len(e), e, l, s))
        for l in self.emplois.values():
            l.sort()

    @staticmethod
    def court(sens):
        """Un sens court, sans guillemets ni précision entre parenthèses."""
        nu = re.sub(r"\s*\([^)]*\)", "", sens).strip(" ,;.") or sens
        return re.sub(r"[«»\"]", "", nu).strip().replace("'", "’")

    # --- Lecture ---

    def formes(self, c):
        """Les lectures d'un kanji, telles qu'elles s'écrivent dans un mot : [(lecture, chinoise, changée)]. Les plus simples d'abord."""
        k, pures, res = self.kanji.get(c, {"lectures": [], "on": []}), [], []
        for l in k["lectures"]:
            base, _, fin = l.strip("-").partition(".")
            pures.append((base, l in k["on"]))
            if fin and fin[-1] in RADICAL:
                verbe = fin[-1] == "る" and fin[-2:-1] and fin[-2] in "いきぎしじちにびみりえけげせぜてでねべめれ"
                pures.append((base + (fin[:-1] if verbe else fin[:-1] + RADICAL[fin[-1]]), False))
        for base, on in pures:
            for d in (VOISE, VOISE_ECRIT, RONDS):
                if base[:1] in d:
                    res.append((d[base[0]] + base[1:], on, True))
            if base[-1:] in "つくちき" and len(base) > 1:
                res += [(x + "っ", on, True) for x in (base[:-1], RONDS.get(base[0], base[0]) + base[1:-1])]
        return [(b, on, False) for b, on in dict.fromkeys(pures) if b] + res

    def decouper(self, e, l):
        """La lecture de chaque signe du mot, ou None quand le mot se lit d'un seul bloc, comme 今日."""
        for (x, y), parts in DECOUPES.items():
            if e.startswith(x) and l.startswith(y) and (d := self.decouper(e[len(x):], l[len(y):])) is not None:
                return [*parts, *d]
        if not e:
            return None if l else []
        c = e[0]
        for f in dict.fromkeys(f for f, *_ in self.formes(c)) if KANJI.match(c) else [hira(c)]:
            if l.startswith(f) and (d := self.decouper(e[1:], l[len(f):])) is not None:
                return [f, *d]
        return None

    def chinoise(self, c, p):
        """True pour une lecture chinoise, False pour une japonaise, None si on ne sait pas."""
        oui = {on for f, on, _ in self.formes(c) if f == p}
        return oui.pop() if len(oui) == 1 else None

    def erreurs_possibles(self, c, p, dedans):
        """Ce qu'on peut lire à la place de p pour ce kanji, au début du mot ou dedans : {lecture fausse: (coût, cause, kanji confondu)}."""
        res = {p: (0, None, None)}
        def ajouter(v, cout, cause, k=None):
            if v and v != p and (v not in res or cout < res[v][0]):
                res[v] = (cout, cause, k)
        pures = {f for f, _, change in self.formes(c) if not change}
        if dedans and p[0] in SOURD and SOURD[p[0]] + p[1:] in pures:
            ajouter(SOURD[p[0]] + p[1:], 1, "sonore")
        if p[-1] == "っ":
            for fin in "つくちき":
                if p[:-1] + fin in pures:
                    ajouter(p[:-1] + fin, 1, "petit")
        for v in pures:
            ajouter(v, 1, "autre")
        if len(p) > 1 and p[-1] in LONGUES:
            ajouter(p[:-1], 1, "court")
        for fin in "ういお":
            ajouter(p + fin, 1, "long")
        if p[-1] == "っ":
            ajouter(p[:-1] + "つ", 1, "petit")
        if p[0] in VOISE:
            ajouter(VOISE[p[0]] + p[1:], 1.1, "sourde")
            ajouter(VOISE_ECRIT.get(p[0], p[0]) + p[1:], 1.1, "sourde")
        if p[0] in SOURD:
            ajouter(SOURD[p[0]] + p[1:], 1.1, "voisee")
        if p[0] in RONDS:
            ajouter(RONDS[p[0]] + p[1:], 1.2, "sans_rond")
        if p[0] in RONDS.values():
            base = next(k for k, v in RONDS.items() if v == p[0])
            ajouter(base + p[1:], 1.2, "rond"); ajouter(VOISE[base] + p[1:], 1.2, "rond")
        for v, _, change in self.formes(c):
            ajouter(v, 1.5, "autre")
        for k in self.proches.get(c, []):
            for v, on, change in self.formes(k):
                if not change:
                    ajouter(v, 2 if on else 2.5, "ressemble", k)
        for v, (k, cout) in self.lectures_chinoises.items():
            if k != c:
                ajouter(v, cout, "ressemble", k)
        return res

    def comparer(self, parts, e, faux):
        """[(kanji, lecture juste, lecture fausse, cause, kanji confondu)] pour l'explication la plus simple, ou None."""
        @functools.lru_cache(None)
        def suite(i, reste):
            if i == len(e):
                return (0, ()) if not reste else None
            c, p = e[i], parts[i]
            choix = self.erreurs_possibles(c, p, i > 0) if KANJI.match(c) else {p: (0, None, None)}
            mieux = None
            for v, (cout, cause, k) in choix.items():
                if reste.startswith(v) and (s := suite(i + 1, reste[len(v):])) and (mieux is None or cout + s[0] < mieux[0]):
                    mieux = (cout + s[0], (((i, c, p, v, cause, k),) if cause else ()) + s[1])
            return mieux
        trouve = suite(0, faux)
        return trouve and trouve[1]

    def emploi(self, c, v, sauf, niveau):
        """« 背景（はいけい）, « arrière-plan » » : un mot où c se lit v."""
        l = [x for x in self.emplois.get((c, v), ()) if x[2] not in sauf and x[4]]
        # Un mot composé montre mieux la lecture qu'un kanji seul, souvent un compteur : 台（だい）.
        return min(l, key=lambda x: (x[0] == 9, len(x[4]) > 30, x[1] == 1, x[0] > 5 - niveau, x[1], x[0]), default=None)

    @staticmethod
    def cite(e, l, s):
        return f"{e}（{l}）, « {s} »" if KANJI.search(e) else f"{e}, « {s} »"

    def erreur_lecture(self, e, parts, trouve, niveau, sauf):
        i, c, p, v, cause, k = trouve
        apres = parts[i + 1] if i + 1 < len(parts) else ""
        dans = f"Dans {e}, il se lit « {p} »."
        if cause == "autre":
            m = self.emploi(c, v, sauf, niveau)
            t = f"{c} se lit aussi « {v} »" + (f", comme dans {self.cite(*m[2:])}" if m else ", mais pas dans ce mot") + "."
            la, ici = self.chinoise(c, v), self.chinoise(c, p)
            autres = [self.chinoise(x, y) for x, y in zip(e, parts) if KANJI.match(x)]
            if la is False and len(autres) > 1 and all(autres):
                return f"{t} C'est sa lecture japonaise. Dans {e}, tous les kanji prennent leur lecture chinoise : ici, « {p} »."
            if la and ici is False:
                return f"{t} C'est sa lecture chinoise. Dans {e}, il prend sa lecture japonaise, « {p} »."
            return f"{t} {dans}"
        if cause == "court":
            return f"Il manque « {p[-1]} » : {c} se lit « {p} », avec un son long."
        if cause == "long":
            return f"Il y a un « {v[-1]} » en trop : {c} se lit « {p} », avec un son court."
        if cause == "petit":
            return f"Devant « {apres} », « {v} » devient « {p} », avec un petit っ." if apres else f"{c} se lit « {p} » ici, avec un petit っ."
        if cause == "sonore":
            return f"{c} se lit « {v} » tout seul, mais après un autre morceau du mot, le son change : « {p} »."
        if cause == "sourde":
            return f"{c} se lit « {p} », sans les deux petits traits (゛) de « {v[0]} »."
        if cause == "voisee":
            return f"{c} se lit « {p} », avec deux petits traits (゛) : « {p[0]} », pas « {v[0]} »."
        if cause == "rond":
            return f"Ici, {c} se lit « {p} », avec un petit rond (゜) : le son change dans ce mot."
        if cause == "sans_rond":
            return f"Ici, {c} se lit « {p} », sans petit rond (゜)."
        if k in self.proches.get(c, []):
            return f"« {v} » est la lecture de {k} (« {self.sens_kanji[k]} »), un autre kanji qui lui ressemble. {c} se lit « {p} »."
        # もうしさげる : la fin du mot désigne un autre verbe, 下げる. C'est lui qu'il faut montrer, pas un kanji pris au hasard.
        suite = hira(re.match(r"[^一-鿿々]*", e[i + 1:])[0])
        if suite and any(f == v + suite for f, *_ in self.formes(c)):
            m = self.emploi(c, v + suite, sauf, niveau)
            return f"{c} se lit aussi « {v + suite} »" + (f", comme dans {self.cite(*m[2:])}" if m else "") + f". {dans}"
        if suite and (m := self.par_lecture.get(v + suite)) and KANJI.search(m[0]) and hira(m[0]).endswith(suite):
            return f"« {m[1]} », « {m[2]} », s'écrit {m[0]}. Ici, {c} se lit « {p} »."
        return f"Ici, {c} se lit « {p} », pas « {v} »."

    def lecture(self, e, l, faux, niveau, connu=None):
        """La raison d'une lecture fausse. « connu » : le mot (écriture, lecture, sens) que ce choix désigne, s'il a été trouvé autrement."""
        l, faux = hira(l), hira(faux)
        parts, mot = self.decouper(e, l), connu or self.par_lecture.get(faux)
        if mot and mot[0] == e:
            mot = None
        erreurs = parts and self.comparer(parts, e, faux)
        textes = [self.erreur_lecture(e, parts, x, niveau, (e, mot and mot[0])) for x in erreurs or ()]
        nb = len(KANJI.findall(e))
        if mot:
            tete = f"« {mot[2]} »"
            ecrit = f"« {mot[1]} » s'écrit {mot[0]}." if KANJI.search(mot[0]) else f"« {mot[1]} » s'écrit sans kanji."
            # 赤い et 甘い : un autre mot, pas une erreur sur la lecture de 赤.
            if nb == 1 and (not erreurs or erreurs[0][4] == "ressemble"):
                c = KANJI.search(e)[0]
                textes = [f"Ici, c'est {c}, « {self.sens_kanji[c]} » : {e} se lit « {l} »." if c in self.sens_kanji else f"{e} se lit « {l} »."]
            elif any(x[4] == "ressemble" for x in erreurs or ()):
                textes = [t for t, x in zip(textes, erreurs) if x[4] != "ressemble"] + [f"{e} se lit « {l} »."]
            textes = [ecrit, *(textes or [f"{e} se lit « {l} »."])]
        else:
            tete = "Ce mot n'existe pas" if faux not in self.connus else f"Ce n'est pas la lecture de {e}"
        if not parts:
            fin = f"C'est une lecture spéciale : {e} se lit « {l} » d'un seul bloc." if nb > 1 else f"{e} se lit « {l} »."
            textes = [*textes[:1], fin] if mot else [fin]
        elif not textes:
            detail = " et ".join(f"{c} « {p} »" for c, p in zip(e, parts) if KANJI.match(c))
            textes = [f"Dans {e}, on lit {detail}." if nb > 1 else f"{e} se lit « {l} »."]
        return f"{tete} : {' '.join(textes)}"

    # --- Écriture ---

    def difference(self, a, b):
        """Comment voir la différence entre deux kanji, ou rien s'ils ne se ressemblent pas."""
        note = self.notes.get("".join(sorted(a + b)), {}).get("différences")
        if note:
            return note
        x, y = self.morceaux.get(a), self.morceaux.get(b)
        nom = lambda m: f"{m} ({n})" if (n := self.notes.get(m, {}).get("morceaux")) else m
        if x and y and len(communs := set(x) & set(y)) == 1:
            (_, commun), = communs
            (pa, ma), (pb, mb) = next(m for m in x if m not in communs), next(m for m in y if m not in communs)
            # Un morceau rare n'aide pas : on ne le nomme pas.
            tete = f"Les deux ont {commun}." if commun in self.sens_kanji or commun in self.notes else "Une partie est la même."
            if PLACES[pa] == PLACES[pb]:
                return f"{tete} {debut(PLACES[pa])}, {a} a {nom(ma)}, {b} a {nom(mb)}."
            return f"{tete} {a} a {nom(ma)} {PLACES[pa]}, {b} a {nom(mb)} {PLACES[pb]}."
        for petit, grand, m in ((a, b, y), (b, a, x)):
            if m and petit in [e for _, e in m]:
                (p, autre), = [z for z in m if z[1] != petit] or [m[1]]
                return f"{grand}, c'est {petit} avec {nom(autre)} {PLACES[p]}."
        return ""

    def orthographe(self, e, l, faux, connu=None):
        """La raison d'une écriture fausse."""
        l = hira(l)
        parts, mot = self.decouper(e, l), connu or self.par_ecriture.get(faux)
        textes = []
        if mot:
            tete = f"« {mot[2]} »"
            textes.append(f"{mot[0]} se lit {'aussi ' if hira(mot[1]) == l else ''}« {mot[1]} ».")
        else:
            tete = "Ce mot n'existe pas" if faux not in self.connus else "Ce n'est pas le bon mot"
            if len(faux) == 1:
                tete = "Ce n'est pas le bon kanji"
        for i, (a, b) in enumerate(zip(e, faux)):
            if a == b:
                continue
            p = parts[i] if parts else None
            meme = p and any(f == p and not change for f, _, change in self.formes(b)) and (b, p) in self.emplois
            # Un mot d'un seul kanji a déjà donné le sens de ce kanji.
            if not (mot and len(KANJI.findall(faux)) == 1):
                textes.append(f"{b} se lit aussi « {p} », mais il veut dire « {self.sens_kanji[b]} »." if meme and not mot else f"{b} veut dire « {self.sens_kanji[b]} ».")
            textes.append(f"Il faut {a}, « {self.sens_kanji[a]} ».")
            if d := self.difference(a, b):
                textes.append(d)
        return f"{tete} : {' '.join(textes)}"

    def expliquer(self, q):
        """Les raisons des trois mauvais choix. Le mot de la question est le premier de l'explication : « 四時（よじ）. 時（じ） : heure »."""
        e, l = re.match(r"(.+?)(?:（(.+?)）| :)", q["explication"]).groups()
        ecriture = q["type"] == "orthographe"
        mot, bon = e if ecriture else l, q["choix"][0]
        if not KANJI.search(e):
            return q["raisons"]
        # 並んで, あそんで : la même fin pour tous les choix. On explique les mots du dictionnaire, 並ぶ et あそぶ.
        fin = len(bon) - len(mot) + 1
        base = lambda c: c if bon == mot else c[:len(c) - fin] + mot[-1]
        return [(self.orthographe(e, l, base(c), self.retrouver(c, base(c), True)) if ecriture else
                 self.lecture(e, l, base(c), q["niveau"], self.retrouver(c, base(c), False))) for c in q["choix"][1:]]

    def retrouver(self, choix, base, ecriture):
        """Le mot que ce choix désigne, même conjugué : 持って vient de 持つ. « base » : sa forme si elle se conjugue comme le bon mot."""
        connus = self.par_ecriture if ecriture else self.par_lecture
        if base in connus:
            return connus[base]
        for m in self.mots:
            if m["ecriture"][-1] in FINALES and choix.startswith(m["ecriture" if ecriture else "lecture"][:-1]) and self.situer(m["ecriture" if ecriture else "lecture"], choix) == ("", choix, ""):
                return m["ecriture"], m["lecture"], self.court(m["sens"][0])
