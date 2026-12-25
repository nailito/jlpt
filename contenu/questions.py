"""Prépare la grammaire et les questions pour le site, après preparer.py.

Usage : python3 -I contenu/questions.py [--rapport]
Entrées : grammaire-n5.txt, grammaire-n4.txt, questions.txt, lecture-n4.txt, ecoute-n4.txt, test.txt, mots.json, kanji.json, sources/
Sorties : site/public/contenu/grammaire.json, questions.json
"""
import collections, json, re, sys, zlib
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from preparer import KANJI, SORTIE, lire_tgz, motif  # noqa: E402

TYPES_LECTURE = {"texte_trous", "lecture_courte", "lecture_moyenne", "lecture_info"}
# Dialogue avec quatre choix écrits, ou trois choix entendus.
TYPES_DIALOGUE, TYPES_ORAUX = {"ecoute_tache", "ecoute_points"}, {"ecoute_expression", "ecoute_reponse"}
# Exercices où un kanji hors de la liste du site reçoit sa lecture, comme au vrai N4.
AVEC_LECTURES = TYPES_LECTURE | TYPES_DIALOGUE | {"usage"}
TYPES_TEXTE = {"contexte", "paraphrase", "usage", "ordre", "lecture_kanji", "orthographe", "forme", "lecture", "ecoute"} | TYPES_DIALOGUE | TYPES_ORAUX


class Erreur(Exception):
    pass


def paire(texte, separateur):
    a, s, b = texte.partition(separateur)
    if not s:
        raise Erreur(f"« {separateur.strip()} » attendu : {texte}")
    return a.strip(), b.strip()


# --- Grammaire ---

def lire_grammaire(chemin):
    """Renvoie (points, questions). Une phrase : « - 文（bon） / faux / faux / faux / traduction »."""
    points, questions, communes = [], [], {}
    point = raisons = None
    fiches = re.split(r"\n(?=# )", "\n" + chemin.read_text(encoding="utf-8"))
    for l in fiches[0].splitlines():
        if l.startswith("@ "):
            k, v = paire(l[2:], " : ")
            communes[k] = v
    for fiche in fiches[1:]:
        lignes = [l for l in fiche.strip().splitlines() if l.strip()]
        ident, titre, niveau, sens = [x.strip() for x in lignes[0][2:].split(" | ")]
        point = dict(id=ident, titre=titre, niveau=int(niveau), sens=sens, formation=lignes[1][2:], explication=lignes[2])
        raisons = dict(communes)
        for l in lignes:
            if l.startswith("! "):
                for r in l[2:].split(" ; "):
                    k, v = paire(r, " : ")
                    raisons[k] = v
        points.append(point)
        n = 0
        for l in lignes:
            if not l.startswith("- "):
                continue
            morceaux = [x.strip() for x in l[2:].split(" / ")]
            if len(morceaux) != 5:
                raise Erreur(f"{ident} : 5 parties attendues : {l}")
            phrase, f1, f2, f3, traduction = morceaux
            m = re.fullmatch(r"(.*?)（(.+?)）(.*)", phrase)
            if not m:
                raise Erreur(f"{ident} : trou absent : {l}")
            for f in (f1, f2, f3):
                if f not in raisons:
                    raise Erreur(f"{ident} : pas de raison pour « {f} » : {l}")
            questions.append(dict(id=f"forme:{ident}:{n}", type="forme", niveau=int(niveau), lien=f"gram:{ident}",
                                  phrase=f"{m[1]}（　）{m[3]}", choix=[m[2], f1, f2, f3], raisons=[raisons[f] for f in (f1, f2, f3)],
                                  explication=f"{m[1]}{m[2]}{m[3]}\n{traduction}"))
            n += 1
    return points, questions


# --- Questions et test écrits à la main ---

def lire_questions(chemin, mots, test=False):
    par_forme = {}
    for m in mots:
        for f in (m["lecture"], m["ecriture"]):
            par_forme.setdefault(f, m)
    res = []
    for bloc in re.split(r"\n(?=# )", "\n" + chemin.read_text(encoding="utf-8"))[1:]:
        lignes = [l.strip() for l in bloc.strip().splitlines() if l.strip()]
        ident, type_, niveau, *lien = [x.strip() for x in lignes[0][2:].split(" | ")]
        if type_ not in TYPES_TEXTE:
            raise Erreur(f"{ident} : type inconnu {type_}")
        q = dict(id=("test:" if test else f"{type_}:") + ident, type=type_, niveau=int(niveau))
        if lien:
            q["lien"] = lien[0] if lien[0].startswith("gram:") else f"mot:{lien[0]}"
        if test:
            q["test"] = True
        bon, faux, raisons, script = None, [], [], []
        for l in lignes[1:]:
            tete, _, reste = l.partition(" ")
            if tete == "texte:": q["texte"] = reste
            elif tete == "situation:": q["situation"] = reste
            elif tete in ("N:", "F:", "M:"): script.append(l)
            elif tete == "?": q["phrase"] = reste
            elif tete == "+": bon = reste
            elif tete == "=": q["explication"] = reste
            elif tete == "-":
                f, _, r = reste.partition(" = ")
                if not r and f in par_forme:
                    m = par_forme[f]
                    r = f"{f} : « {', '.join(m['sens'][:2])} »"
                if not r and type_ != "ordre":
                    raise Erreur(f"{ident} : pas de raison pour « {f} »")
                faux.append(f)
                raisons.append(r[0].upper() + r[1:])
            else:
                raise Erreur(f"{ident} : ligne inconnue : {l}")
        if type_ == "ordre":
            m = re.fullmatch(r"(.*)\{(.+)\}(.*) \| ([1-4])", q["phrase"])
            morceaux, place = m[2].split("/"), int(m[4]) - 1
            if len(morceaux) != 4:
                raise Erreur(f"{ident} : 4 morceaux attendus")
            q["phrase"] = m[1] + " ".join("★" if i == place else "＿＿" for i in range(4)) + m[3]
            bon, faux = morceaux[place], [x for i, x in enumerate(morceaux) if i != place]
            raisons = [f"« {f} » vient en {('première', 'deuxième', 'troisième', 'quatrième')[morceaux.index(f)]} place" for f in faux]
            q["explication"] = f"{m[1]}{''.join(morceaux)}{m[3]}\n{q['explication']}"
        q["choix"], q["raisons"] = [bon, *faux], raisons
        if type_ in TYPES_DIALOGUE:
            # La question est dite avant et après, comme dans le vrai test.
            script = [f"{script[0]}{q['phrase']}", *script[1:], f"N: {q['phrase']}"]
        elif type_ in TYPES_ORAUX:
            q["phrase"] = script[0][3:]
            q["ordre"] = melange(ident)
            # Une autre voix répond ; quand le narrateur parle, on alterne.
            voix = {"F": "M", "M": "F", "N": "FM"[zlib.crc32(ident.encode()) % 2]}[script[0][0]]
            for n, i in enumerate(q["ordre"], 1):
                script += [f"N: {n}", f"{voix}: {q['choix'][i]}"]
        if script:
            q["script"], q["audio"] = "\n".join(script), ident
        res.append(q)
    return res


# Lecture des kanji hors de la liste du site. « a[b]c » : a avant, [kanji], c après, pour choisir la bonne lecture.
LECTURES = """[全部]ぜんぶ [顔]かお [昨日]きのう [練習]れんしゅう [次]つぎ [地下鉄]ちかてつ [数学]すうがく [好]き:す 自[分]:ぶん 半[分]:ぶん
十[分]:ぷん 五[分]:ふん [分]か:わ [雪]ゆき [頭]あたま [昔]むかし [声]こえ [大変]たいへん [乗]の [初]め:はじ [直]なお [願]ねが [場所]ばしょ [住所]じゅうしょ
[近所]きんじょ [村]むら [受付]うけつけ [受]け:う [遠]とお [短]みじか [回]かい [返事]へんじ [返]し:かえ [返]せ:かえ [野菜]やさい [自由]じゆう [相手]あいて [便利]べんり
[本当]ほんとう 物[園]:えん [市]し [暑]い:あつ [合]わ:あ [飛行機]ひこうき [牛乳]ぎゅうにゅう [最近]さいきん [寒]い:さむ [弱]い:よわ""".split()


def regles_lectures():
    for l in LECTURES:
        avant, kanji, reste = re.fullmatch(r"(.*)\[(.+)\](.+)", l).groups()
        apres, s, lecture = reste.partition(":")
        yield re.compile(f"(?<={avant}){kanji}(?={apres if s else ''})(?![^｛]*｝)"), f"｛{kanji}|{lecture if s else reste}｝"


REGLES = list(regles_lectures())


def annoter(texte):
    """Ajoute les lectures : 全部 devient ｛全部|ぜんぶ｝, que le site affiche au-dessus du mot."""
    for m, r in REGLES:
        texte = m.sub(r, texte)
    return texte


def melange(ident):
    """Ordre des trois choix entendus, toujours le même pour une question."""
    ordres = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [0, 2, 1], [2, 0, 1], [2, 1, 0]]
    return ordres[zlib.crc32(ident.encode()) % 6]


def lire_lecture(chemin):
    """Un texte, puis ses questions. Dans un texte à trous, la question « ? 2 | gram:… » porte sur 〔2〕."""
    res = []
    for bloc in re.split(r"\n(?=# )", "\n" + chemin.read_text(encoding="utf-8"))[1:]:
        tete, *parties = re.split(r"\n(?=\? )", bloc.strip())
        titre, _, texte = tete.partition("\n")
        ident, type_ = [x.strip() for x in titre[2:].split(" | ")]
        if type_ not in TYPES_LECTURE:
            raise Erreur(f"{ident} : type inconnu {type_}")
        questions = []
        for n, partie in enumerate(parties):
            q = dict(id=f"{type_}:{ident}:{n}", type=type_, niveau=4, groupe=f"{type_}:{ident}", texte=texte.strip(), choix=[], raisons=[])
            for l in partie.splitlines():
                signe, _, reste = l.strip().partition(" ")
                if signe == "?": q["phrase"] = reste
                elif signe == "+": q["choix"].insert(0, reste)
                elif signe == "-":
                    f, r = paire(reste, " = ")
                    q["choix"].append(f)
                    q["raisons"].append(r[0].upper() + r[1:])
                elif signe == "=": q["explication"] = reste
                elif l.strip(): raise Erreur(f"{ident} : ligne inconnue : {l}")
            questions.append(q)
        if type_ == "texte_trous":
            bons = {}
            for q in questions:
                n, q["lien"] = paire(q["phrase"], " | ")
                q["trou"] = f"〔{n}〕"
                bons[q["trou"]] = q["choix"][0]
            for q in questions:
                trou = q.pop("trou")
                if texte.count(trou) != 1:
                    raise Erreur(f"{ident} : {trou} attendu une fois")
                phrase = next(p for p in re.findall(r"[^。\n]+。?", texte) if trou in p).strip()
                q["phrase"], q["texte"] = phrase.replace(trou, "（　）"), q["texte"].replace(trou, "（　）")
                for t, bon in bons.items():
                    phrase = phrase.replace(t, bon)
                q["explication"] = f"{phrase}\n{q['explication']}"
        res += questions
    return res


# --- Kanji : questions fabriquées à partir des mots et de leurs phrases ---

RESSEMBLANCES = """待持特時 話語読説 聞問間開 休体作住 大犬太天 人入八 木本来 土士上 牛午年 日目白百自 右石有 見貝買質 車東重 会今合 食飲館飯 教数 親新近
買売読 通近遠道週運送 古右吉 安室家宅 京高 先生売 名夕多外 少小 母毎海 金銀鉄 町男田 夏冬 春青 朝明時 夜友 電雨雪 校林村 花茶薬 着者若 思意急悪 使便他仕 強弱引
何河 使作 病院 楽薬 早草 北比 南両 西四 書画建 紙絵終 後役 洋洗注 店広度 歩走足 手毛 出山 心必 真具 歌飲 集進 青赤 始姉好妹 兄元見 答合 林森 旅族 転軽 動働重
知和短 理野 料科 色魚 国図回 門問 同円 週近 前育 発登 力刀万 工土 文父交 走起 物特 別分 院員 味妹 品質員 堂室 屋室 週過 考者 代貸化 町野 黒里 正止 事書 計訂 試議""".split()
CANDIDATS = collections.defaultdict(list)
for groupe in RESSEMBLANCES:
    for a in groupe:
        CANDIDATS[a] += [b for b in groupe if b != a and b not in CANDIDATS[a]]

# Phrases correctes mais peu claires pour une question, relevées à la relecture.
SANS_QUESTION = {"上手|じょうず"}

VOISE = dict(zip("かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"))
LONGUE = {**{c: "う" for c in "こごそぞとどのほぼもよろゅょくぐすずつぬふぶむゆる"}, "せ": "い", "て": "い", "め": "い", "れ": "い", "け": "い", "え": "い"}


def hira(t):
    return "".join(chr(ord(c) - 96) if "ァ" <= c <= "ヶ" else c for c in t)


def lire_dictionnaires():
    lectures, ecritures = collections.defaultdict(set), collections.defaultdict(set)
    for w in lire_tgz("jmdict-fre.tgz")["words"]:
        for k in w["kanji"]:
            for r in w["kana"]:
                lectures[k["text"]].add(hira(r["text"]))
                ecritures[hira(r["text"])].add(k["text"])
    kanji = {}
    for c in lire_tgz("kanjidic2-all.tgz")["characters"]:
        if not c.get("readingMeaning"):
            continue
        g = c["readingMeaning"]["groups"]
        lect = list(dict.fromkeys(hira(r["value"]).strip("-") for x in g for r in x["readings"] if r["type"] in ("ja_on", "ja_kun")))
        kanji[c["literal"]] = dict(lectures=lect, sens=[m["value"] for x in g for m in x["meanings"] if m["lang"] == "fr"])
    return lectures, ecritures, kanji


def decouper(ecriture, lecture, kanji):
    """Associe chaque caractère à sa lecture, ou None. Reconnaît le voisement et le petit っ."""
    if not ecriture:
        return [] if not lecture else None
    c, reste = ecriture[0], ecriture[1:]
    if not KANJI.match(c):
        return ([c, *d] if lecture[:1] == c and (d := decouper(reste, lecture[1:], kanji)) is not None else None)
    for l in kanji.get(c, {}).get("lectures", []):
        base = l.split(".")[0]
        formes = {base, VOISE.get(base[:1], base[:1]) + base[1:]}
        if base[-1:] in "つくちき" and len(base) > 1:
            formes.add(base[:-1] + "っ")
        for f in formes:
            if f and lecture.startswith(f) and (d := decouper(reste, lecture[len(f):], kanji)) is not None:
                return [f, *d]
    return None


def fausses_lectures(mot, parts, kanji):
    """Lectures plausibles mais fausses, comme dans le vrai test, avec leur raison."""
    e, l = mot["ecriture"], mot["lecture"]
    for i, c in enumerate(e):
        if not KANJI.match(c):
            continue
        for autre in kanji[c]["lectures"]:
            base = autre.split(".")[0]
            if base and base != parts[i] and VOISE.get(base[0], base[0]) + base[1:] != parts[i] and abs(len(base) - len(parts[i])) <= 1:
                yield "".join([*parts[:i], base, *parts[i + 1:]]), f"{c} se lit aussi « {base} », mais pas dans ce mot"
    for i, c in enumerate(l):
        if c in LONGUE and l[i + 1:i + 2] != LONGUE[c] and l[i + 1:i + 2] not in tuple("ゃゅょ"):
            yield l[:i + 1] + LONGUE[c] + l[i + 1:], "La voyelle n'est pas longue"
        if i and c in "うい" and l[i - 1] in LONGUE and LONGUE[l[i - 1]] == c and (i < len(l) - 1 or KANJI.match(e[-1])):
            yield l[:i] + l[i + 1:], "Il manque la voyelle longue"
        if i and c in VOISE and l[i - 1] != "っ":
            yield l[:i] + VOISE[c] + l[i + 1:], f"« {c} » n'est pas voisé ici"
        if i and c in VOISE.values() and l[i + 1:i + 2] not in tuple("ゃゅょ"):
            sourd = next(k for k, v in VOISE.items() if v == c)
            yield l[:i] + sourd + l[i + 1:], f"C'est « {c} », et non « {sourd} »"
        if c == "っ":
            yield l[:i] + "つ" + l[i + 1:], "Le っ est petit"


def mots_proches(mot, mots):
    """Pour un verbe ou un adjectif : des mots de même terminaison, les plus ressemblants d'abord."""
    fin, l = mot["ecriture"][-1], mot["lecture"]
    proches = [m for m in mots if m["ecriture"][-1] == fin and KANJI.match(m["ecriture"][0]) and not KANJI.search(m["ecriture"][-1])
               and abs(len(m["lecture"]) - len(l)) <= 1 and m["lecture"] != l and m["niveau"] >= mot["niveau"]]
    proches.sort(key=lambda m: (abs(len(m["lecture"]) - len(l)), -sum(a == b for a, b in zip(m["lecture"], l)), m["id"]))
    for m in proches:
        yield m["lecture"], f"{m['ecriture']} : « {m['sens'][0]} »"


def questions_kanji(mots, fiches):
    lectures, ecritures, kanji = lire_dictionnaires()
    par_lecture = {}
    for m in mots:
        par_lecture.setdefault(m["lecture"], m)
    res = []
    for m in mots:
        e, l, p = m["ecriture"], m["lecture"], m.get("phrase")
        cibles = KANJI.findall(e)
        if m["id"] in SANS_QUESTION or not p or not cibles or any(k not in fiches for k in cibles) or e not in lectures or l not in lectures[e] or not motif(m):
            continue
        trouve = [x.start() for x in re.finditer(re.escape(e), p["jp"])]
        if len(trouve) != 1 or not motif(m).search(p["jp"]):
            continue
        d = trouve[0]
        # Un kanji collé au mot peut changer sa lecture ou son sens.
        if KANJI.match(p["jp"][d - 1:d] or "x") or KANJI.match(p["jp"][d + len(e):][:1] or "x"):
            continue
        avant, apres = p["jp"][:d], p["jp"][d + len(e):]
        sens = ", ".join(m["sens"][:2])
        base = dict(niveau=m["niveau"], lien=f"mot:{m['id']}", explication=f"{e}（{l}） : {sens}\n{p['fr']}")

        parts = decouper(e, l, kanji)
        variable = not KANJI.match(e[-1])
        if parts or variable:
            faux = {}
            for f, r in mots_proches(m, mots) if variable else fausses_lectures(m, parts, kanji):
                if f != l and f not in lectures[e] and f not in faux:
                    v = par_lecture.get(f)
                    faux[f] = f"{v['ecriture']} : « {v['sens'][0]} »" if v else r
            if len(faux) >= 3:
                # Une raison différente à chaque fois si possible.
                choisis, vues = list(faux)[:3] if variable else [], set()
                for f, r in [] if variable else sorted(faux.items(), key=lambda x: "se lit aussi" not in x[1]):
                    cle = r.split("«")[0]
                    if cle not in vues:
                        vues.add(cle); choisis.append(f)
                choisis = (choisis + [f for f in faux if f not in choisis])[:3]
                res.append(dict(id=f"lecture_kanji:{m['id']}", type="lecture_kanji", phrase=f"{avant}【{e}】{apres}",
                                choix=[l, *choisis], raisons=[faux[f] for f in choisis], **base))

        faux = {}
        for i, c in enumerate(e):
            for autre in CANDIDATS.get(c, []) if KANJI.match(c) else []:
                f = e[:i] + autre + e[i + 1:]
                s = (fiches.get(autre) or kanji.get(autre, {})).get("sens")
                # Une autre écriture correcte du même son ne peut pas servir de mauvais choix.
                double = autre in (e[i - 1:i], e[i + 1:i + 2])
                if s and not double and f not in ecritures[l] and f not in faux:
                    faux[f] = f"{autre} veut dire « {s[0]} »"
        if len(faux) >= 3:
            choisis = list(faux)[:3]
            res.append(dict(id=f"orthographe:{m['id']}", type="orthographe", phrase=f"{avant}【{l}】{apres}",
                            choix=[e, *choisis], raisons=[faux[f] for f in choisis], **base))
    return res


def main():
    mots, fiches = (json.loads((SORTIE / f"{n}.json").read_text(encoding="utf-8")) for n in ("mots", "kanji"))
    try:
        points, questions = [], []
        for n in (5, 4):
            p, q = lire_grammaire(ICI / f"grammaire-n{n}.txt")
            points += p
            questions += q
        questions += lire_questions(ICI / "questions.txt", mots) + questions_kanji(mots, fiches)
        questions += lire_lecture(ICI / "lecture-n4.txt") + lire_questions(ICI / "ecoute-n4.txt", mots) + lire_questions(ICI / "test.txt", mots, test=True)
    except Erreur as e:
        sys.exit(str(e))
    for q in questions:
        if q["type"] in AVEC_LECTURES:
            q["choix"] = [annoter(c) for c in q["choix"]]
            q.update({k: annoter(q[k]) for k in ("texte", "phrase") if k in q and q["type"] not in TYPES_DIALOGUE})
    for nom, x in (("grammaire", points), ("questions", questions)):
        (SORTIE / f"{nom}.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("'", "’"), encoding="utf-8")
    if "--rapport" in sys.argv:
        for q in questions:
            if q["type"] in ("lecture_kanji", "orthographe") and not q.get("test"):
                print(q["type"][0], q["phrase"], "=", " / ".join(q["choix"]))
    print(len(points), "points de grammaire,", dict(collections.Counter(("test " if q.get("test") else "") + q["type"] for q in questions)))


if __name__ == "__main__":
    main()
