"""Prépare la grammaire et les questions pour le site, après preparer.py.

Usage : python3 -I contenu/questions.py [--rapport]
Entrées : lectures.json, grammaire-n5.txt à n3, questions.txt, questions-mots-n3.txt, questions-mots-n4.txt, kanji-n5.txt et n4, lecture-n4.txt et n3, ecoute-n4.txt et n3, dictee.txt, test.txt, test-n5.txt à n3, examen-n5.txt à n3, examen-lecture-n4.txt et n3, mots.json, kanji.json, sources/
Sorties : site/public/contenu/grammaire.json, questions.json, et les lectures des phrases N5 dans mots.json
"""
import collections, itertools, json, re, sys, zlib
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from preparer import KANJI, KANJI_N5, SORTIE, lire_tgz, motif  # noqa: E402

TYPES_LECTURE = {"texte_trous", "lecture_courte", "lecture_moyenne", "lecture_longue", "lecture_info"}
# Dialogue avec quatre choix (entendus pour ecoute_generale), ou trois choix entendus.
TYPES_DIALOGUE, TYPES_ORAUX = {"ecoute_tache", "ecoute_points", "ecoute_generale"}, {"ecoute_expression", "ecoute_reponse"}
TYPES_VOCABULAIRE = {"lecture_kanji", "orthographe", "contexte", "paraphrase", "usage"}
# Kanji du N5 au vrai examen, jamais aidés à partir du N4 : ceux de la liste du site et quelques autres.
COURANTS = {k for k, f in json.loads((SORTIE / "kanji.json").read_text(encoding="utf-8")).items() if f["niveau"] == 5 and k not in KANJI_N5} | set("会社言古新立週少飲買店花私多")
TYPES_TEXTE = {"contexte", "paraphrase", "usage", "ordre", "lecture_kanji", "orthographe", "forme", "lecture", "ecoute"} | TYPES_DIALOGUE | TYPES_ORAUX


class Erreur(Exception):
    pass


def paire(texte, separateur):
    a, s, b = texte.partition(separateur)
    if not s:
        raise Erreur(f"« {separateur.strip()} » attendu : {texte}")
    return a.strip(), b.strip()


def sans_lectures(texte):
    return re.sub(r"｛(.+?)\|.+?｝", r"\1", texte)


# --- Aide à la lecture, comme dans les sujets d'exemple officiels ---

def champs_aides(q):
    """Les textes d'un exercice qui reçoivent une aide : (champ, rang, texte). Le mot testé dans un exercice de kanji n'en a pas."""
    if q["type"] == "ecoute_dictee":
        # Le reste vient de la phrase aidée (voir finir_dictee).
        yield "phrase", None, q["phrase"]
        for i, p in enumerate(q["pieges"]):
            yield "pieges", i, p
        for i, r in enumerate(q["raisons"]):
            yield "raisons", i, r
        return
    if q["type"].startswith("ecoute"):
        # À l'écoute, seulement ce qui s'affiche après la réponse : le dialogue écrit et la correction.
        for i, l in enumerate(q["script"].split("\n")):
            yield "script", i, l
        if q["type"] != "ecoute":
            yield "phrase", None, q["phrase"]
        for i, c in enumerate(q["choix"] if "ordre" in q else []):
            yield "choix", i, c
        yield "explication", None, q["explication"]
        for i, r in enumerate(q["raisons"]):
            yield "raisons", i, r
        return
    # Le test de niveau n'a pas d'aide avant la réponse, seulement dans la correction.
    if not q.get("test"):
        for champ in ("texte", "phrase"):
            if champ in q:
                yield champ, None, q[champ]
        if q["type"] not in ("lecture_kanji", "orthographe"):
            for i, c in enumerate(q["choix"]):
                yield "choix", i, c
    for i, l in enumerate(q["explication"].split("\n")):
        yield "explication", i, l
    for i, r in enumerate(q["raisons"]):
        yield "raisons", i, r


def cle_aide(q, champ, texte):
    """« k5: » pour écrire en kana avec des espaces, « r5: » pour mettre les lectures au-dessus. Une correction garde ses kanji."""
    en_kana = q["type"] in TYPES_VOCABULAIRE and q["niveau"] > 3 and champ not in ("explication", "raisons")
    return f"{'k' if en_kana else 'r'}{q['niveau']}:{sans_lectures(texte)}"


def aides(q):
    """(clé, texte) à préparer par lectures.py."""
    for champ, rang, texte in champs_aides(q):
        for t, a_lire in morceaux_aides(q, champ, rang, texte):
            if a_lire:
                yield cle_aide(q, champ, t), t


def morceaux_francais(texte):
    """Un texte français avec du japonais dedans, découpé en (morceau, à aider)."""
    # Une lecture entre parenthèses est au moins aussi longue que son mot : 方（かた） est déjà lu, 以上（は） non.
    deja_lu = lambda t: any(len(l) >= len(mot) for mot, l in re.findall("([㐀-鿿々][㐀-鿿々ぁ-ゖ]*)（([ぁ-ゖー、]+)）", t))
    return [(t, bool(KANJI.search(t)) and not deja_lu(t)) for t in re.split(r"((?:｛[^｝]+｝|[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef])+)", texte)]


def aider_francais(texte, lire):
    """Dans les fiches et les leçons de grammaire, tous les kanji ont leur lecture, à tous les niveaux. « lire » reçoit un morceau et renvoie son aide."""
    return "".join(lire(sans_lectures(t)) if a_lire else t for t, a_lire in morceaux_francais(texte))


def aider_mots(mots, lire):
    """La phrase d'exemple d'un mot N5 a la lecture au-dessus de tous ses kanji, comme les textes de l'examen N5.
    Celle d'un mot trop dur du N4 ou du N3 est aidée comme un texte de son niveau."""
    for m in mots:
        if (m["niveau"] == 5 or m.get("lireDes") == 0) and KANJI.search(m["phrase"]["jp"]):
            m["phrase"]["lu"] = lire(m["phrase"]["jp"], m["niveau"])


def lire_dans(table):
    def lire(t, niveau=5):
        if f"r{niveau}:{t}" not in table:
            raise Erreur(f"{t} : lectures à préparer avec contenu/lectures.py")
        return table[f"r{niveau}:{t}"]
    return lire


def aider_points(points, lire):
    for p in points:
        for champ in ("titre", "formation", "explication"):
            p[champ] = aider_francais(p[champ], lire)


def morceaux_aides(q, champ, rang, texte):
    """Le texte découpé en (morceau, à aider). Le mot marqué d'un exercice de kanji du N3 et le français d'une correction ne changent pas."""
    exercice_kanji = q["type"] in ("lecture_kanji", "orthographe")
    # La correction d'une phrase à trou, d'un ordre ou d'un texte à trous commence par la phrase entière.
    phrase = champ == "explication" and rang == 0 and q["type"] in ("forme", "ordre", "texte_trous") and not q.get("test")
    if q["type"].startswith("ecoute") or champ in ("explication", "raisons") and not phrase:
        # « F: », le français et un mot déjà suivi de sa lecture entre parenthèses restent tels quels.
        # Un kanji seul aussi dans un exercice de kanji : la correction parle du signe, pas d'un mot.
        return [(t, a_lire and not (exercice_kanji and len(t) == 1)) for t, a_lire in morceaux_francais(texte)]
    if exercice_kanji and q["niveau"] == 3:
        return [(t, not t.startswith("【") and bool(KANJI.search(t))) for t in re.split("(【.+?】)", texte)]
    return [(texte, bool(KANJI.search(texte)))]


def separer_traduction(q, mots):
    """« mot : sens. Phrase traduite. » devient deux lignes. Quand l'explication n'a que la traduction, le mot et son sens passent devant."""
    if q["type"] not in (*TYPES_VOCABULAIRE, "forme") or "\n" in q["explication"]:
        return
    morceaux = re.split(r"(?<=[.?!…»])(?<!M\.)\s+(?=[A-ZÀÂÉÈÊÎÔÇ«—])", q["explication"])
    if q["type"] == "contexte" and not re.search("[ぁ-ヿ㐀-鿿]", q["explication"]):
        m = mots[q["lien"][4:]]
        mot = m["ecriture"] if m["ecriture"] == m["lecture"] else f"{m['ecriture']}（{m['lecture']}）"
        q["explication"] = f"{mot} : {', '.join(m['sens'][:3])}\n{q['explication']}"
        return
    phrase = sans_lectures(q["choix"][0] if q["type"] == "usage" else q["phrase"]).strip("【】")
    # Autant de phrases en français qu'en japonais ; ce qui dépasse est l'explication, toujours au moins une phrase.
    n = max(1, len(morceaux) - max(1, len(re.findall(r"[。？！](?!」)|」$", phrase))))
    # Un petit dialogue traduit reste entier.
    while 1 < n < len(morceaux) and morceaux[n][0] in "«—" and morceaux[n - 1][0] == "«":
        n -= 1
    if len(morceaux) > 1:
        q["explication"] = f"{' '.join(morceaux[:n])}\n{' '.join(morceaux[n:])}"


def aider(q, table):
    for champ, rang, texte in list(champs_aides(q)):
        morceaux = []
        for t, a_lire in morceaux_aides(q, champ, rang, texte):
            aide = table.get(cle_aide(q, champ, t)) if a_lire else t
            if aide is None:
                raise Erreur(f"{q['id']} : lectures à préparer avec contenu/lectures.py")
            # Une lecture écrite dans le fichier, ｛値|ね｝, passe avant celle trouvée automatiquement.
            for mot, lue in re.findall(r"｛(.+?)\|(.+?)｝", t) if a_lire else ():
                aide = re.sub(rf"｛{re.escape(mot)}\|[^｝]+｝", f"｛{mot}|{lue}｝", aide)
            morceaux.append(aide)
        texte = "".join(morceaux)
        if champ in ("choix", "raisons", "pieges"): q[champ][rang] = texte
        elif champ == "script": q["script"] = "\n".join(texte if i == rang else l for i, l in enumerate(q["script"].split("\n")))
        elif champ == "explication" and rang is not None: q["explication"] = "\n".join(texte if i == rang else l for i, l in enumerate(q["explication"].split("\n")))
        else: q[champ] = texte


def finir_dictee(q):
    """La phrase aidée devient la réponse, le texte entendu et les morceaux : 八日 a la même lecture partout."""
    signes, morceaux = re.findall(r"｛.+?｝|[^｛]", q["phrase"]), []
    for m in q["morceaux"]:
        pris = ""
        while len(sans_lectures(pris)) < len(m) and signes:
            pris += signes.pop(0)
        if sans_lectures(pris) != m:
            raise Erreur(f"{q['id']} : « {m} » coupe un mot en deux")
        morceaux.append(pris)
    q["morceaux"], q["choix"], q["script"] = morceaux, [q["phrase"]], f"{q['script'][:3]}{q['phrase']}"


def espacer(questions):
    """« ナイフでパンを【きります】。 » n'a pas de kanji, donc pas d'aide : ses espaces viennent de la même phrase dans l'exercice de lecture."""
    modeles = {q["lien"]: q["phrase"] for q in questions if q["type"] == "lecture_kanji" and not q.get("test") and not q.get("examen") and q["niveau"] > 3}
    for q in questions:
        if q["type"] == "orthographe" and not q.get("test") and q.get("lien") in modeles and "\u3000" not in q["phrase"]:
            modele = re.sub("【.+?】", re.search("【.+?】", q["phrase"])[0], modeles[q["lien"]])
            if modele.replace("\u3000", "") == q["phrase"]:
                q["phrase"] = modele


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

def lire_questions(chemin, mots, test=False, examen=False):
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
        if examen:
            q["examen"] = True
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
                    r = f"« {', '.join(m['sens'][:2])} »"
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
            raisons = [f"En {('première', 'deuxième', 'troisième', 'quatrième')[morceaux.index(f)]} place" for f in faux]
            q["explication"] = f"{m[1]}{''.join(morceaux)}{m[3]}\n{q['explication']}"
        q["choix"], q["raisons"] = [bon, *faux], raisons
        if type_ == "ecoute" and not script[-1].startswith("N:"):
            # Test de niveau : la question est dite avant et après, sans les lectures écrites pour l'écran.
            dite = sans_lectures(q["phrase"])
            script = [f"{script[0]}{dite}", *script[1:], f"N: {dite}"]
        if type_ in TYPES_DIALOGUE:
            # La question est dite avant et après, comme dans le vrai test ; seulement après pour ecoute_generale.
            avant = "" if type_ == "ecoute_generale" else q["phrase"]
            script = [f"{script[0]}{avant}", *script[1:], f"N: {q['phrase']}"]
            if type_ == "ecoute_generale":
                # Rien n'est écrit au vrai test : le narrateur lit aussi les quatre choix.
                q["ordre"] = melange(ident, 4)
                for n, i in enumerate(q["ordre"], 1):
                    script += [f"N: {n}", f"N: {q['choix'][i]}"]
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


def lire_dictees(chemin):
    res = []
    for bloc in re.split(r"\n(?=# )", chemin.read_text(encoding="utf-8"))[1:]:
        tete, phrase, *suite = [l.strip() for l in bloc.strip().splitlines()]
        nom, niveau = paire(tete[2:], " | ")
        phrase, fin = (phrase[:-1], "？") if phrase.endswith("？") else (phrase, "。")
        morceaux = [m.strip() for m in phrase.split(" / ")]
        pieges = [paire(l[2:], " = ") for l in suite if l.startswith("- ")]
        traduction, = [l[2:] for l in suite if l.startswith("= ")]
        if len(pieges) + 1 != len(suite) or any(not r for _, r in pieges):
            raise Erreur(f"dictée {nom} : ligne inconnue ou sens manquant")
        entiere = "".join(morceaux) + fin
        res.append(dict(id=f"ecoute_dictee:{nom}", type="ecoute_dictee", niveau=int(niveau), phrase=entiere, choix=[entiere], morceaux=morceaux,
                        pieges=[p for p, _ in pieges], raisons=[r[0].upper() + r[1:] for _, r in pieges], explication=traduction,
                        script=f"{'FM'[zlib.crc32(nom.encode()) % 2]}: {entiere}", audio=f"d{niveau}-{nom}"))
    return res


# Lecture des kanji hors de la liste du site. « a[b]c » : a avant, [kanji], c après, pour choisir la bonne lecture.
LECTURES = """[全部]ぜんぶ [顔]かお [昨日]きのう [練習]れんしゅう [次]つぎ [地下鉄]ちかてつ [数学]すうがく [好]き:す 自[分]:ぶん 半[分]:ぶん
十[分]:ぷん 五[分]:ふん [分]か:わ [雪]ゆき [頭]あたま [昔]むかし [声]こえ [大変]たいへん [乗]の [初]め:はじ [直]なお [願]ねが [場所]ばしょ [住所]じゅうしょ
[近所]きんじょ [村]むら [受付]うけつけ [受]け:う [遠]とお [短]みじか [回]かい [返事]へんじ [返]し:かえ [返]せ:かえ [野菜]やさい [自由]じゆう [相手]あいて [便利]べんり
[本当]ほんとう 物[園]:えん [市]し [暑]い:あつ [合]わ:あ [飛行機]ひこうき [牛乳]ぎゅうにゅう [最近]さいきん [寒]い:さむ [弱]い:よわ""".split()

# En plus pour le N3. Les mots longs d'abord.
LECTURES_N3 = """[国際交流奨学金]こくさいこうりゅうしょうがくきん [地域奨学金]ちいきしょうがくきん [奨学金]しょうがくきん [在学証明書]ざいがくしょうめいしょ [証明書]しょうめいしょ [学生証]がくせいしょう
[学生課]がくせいか [運転免許証]うんてんめんきょしょう [営業時間]えいぎょうじかん [営業部]えいぎょうぶ [喫茶店]きっさてん [結婚式]けっこんしき [冷蔵庫]れいぞうこ [地下鉄]ちかてつ [商店街]しょうてんがい [誕生日]たんじょうび [具体的]ぐたいてき [比較的]ひかくてき [教科書]きょうかしょ
[大丈夫]だいじょうぶ [十分]に:じゅうぶん [十分]です:じゅうぶん [分]け:わ [何分]なんぷん 人[分]:ぶん の[分]:ぶん [半額]はんがく 百[字]:じ [駐車場]ちゅうしゃじょう [祝日]しゅくじつ [普通]ふつう [普段]ふだん
[慌]て:あわ [延期]えんき [修理]しゅうり [卵]たまご [厳]し:きび [扱]い:あつか [扱]っ:あつか [扱]う:あつか [振]っ:ふ [星]ほし [比較]ひかく [温度]おんど [温]か:あたた [温]ま:あたた [暖]ま:あたた [貯金]ちょきん [皿]さら [紫]むらさき [自分]じぶん [荷物]にもつ [規則]きそく [請求]せいきゅう
[趣味]しゅみ [野菜]やさい [階段]かいだん [風邪]かぜ [久]し:ひさ [包装]ほうそう [包]み:つつ [孫]まご [届]い:とど [届]け:とど [捨]て:す [授業]じゅぎょう [機械]きかい [簡単]かんたん [菓子]かし [手袋]てぶくろ ごみ[袋]:ぶくろ [袋]ふくろ [謝]る:あやま [謝]ら:あやま [贈]り:おく [飼]い:か [飼]わ:か [驚]い:おどろ [驚]く:おどろ
[一枚]いちまい [並]べ:なら [並]ん:なら [健康]けんこう [出張]しゅっちょう [周]り:まわ [延]び:の [撮]っ:と [撮]る:と [文句]もんく [文章]ぶんしょう [木村]きむら [林]さ:はやし [林]様:はやし [池]いけ [減]る:へ [減]っ:へ [減]ら:へ [無料]むりょう [燃]え:も [目標]もくひょう [眺]め:なが [第]だい [筆者]ひっしゃ [缶]かん [調査]ちょうさ [連絡]れんらく [量]りょう [雑誌]ざっし [黙]っ:だま
[一階]いっかい [二階]にかい [毎回]まいかい [丸一日]まるいちにち [壊]れ:こわ [尋]ね:たず [涙]なみだ [節約]せつやく [紹介]しょうかい [結]ぶ:むす [薄]か:うす [薄]く:うす [計算]けいさん [避]け:さ [離]れ:はな
[一冊]いっさつ [先輩]せんぱい [後輩]こうはい [囲]ま:かこ [嫌]い:きら [寮]りょう [床]ゆか [想像]そうぞう [掃除]そうじ [机]つくえ [準備]じゅんび [片付]け:かたづ [狭]い:せま [玄関]げんかん [田舎]いなか [目的]もくてき [祭]り:まつ [結局]けっきょく [結果]けっか [編]み:あ [編]ん:あ [義務]ぎむ [軽]く:かる [隣]となり [順番]じゅんばん [頑張]がんば [食器]しょっき
[一日券]いちにちけん [券]けん [中央]ちゅうおう [東橋]ひがしばし [西橋]にしばし [低]い:ひく [募集]ぼしゅう [各自]かくじ [平均]へいきん [成績]せいせき [村上]むらかみ [条件]じょうけん [案内]あんない [森]さ:もり [楽器]がっき [汚]れ:よご [泊]ま:と [練習]れんしゅう [郵便]ゆうびん [金額]きんがく [面接]めんせつ
[弁当]べんとう [換]え:か [歴史]れきし [湯]ゆ [塩]しお [短]く:みじか [詰]ま:つ [家賃]やちん [弾]く:ひ [俳優]はいゆう [演技]えんぎ [材料]ざいりょう [課長]かちょう [香]り:かお [二倍]にばい [就職]しゅうしょく [弱]く:よわ [植]え:う [緊張]きんちょう [誘]い:さそ [退屈]たいくつ
[大阪]おおさか [飾]る:かざ [包]む:つつ [厚]い:あつ [布団]ふとん [二冊]にさつ [三十冊]さんじゅっさつ 下の[階]:かい [謝]り:あやま [測]る:はか [財布]さいふ [届]く:とど お[寺]:てら な[寺]:てら お[城]:しろ [門]もん
[枝]えだ [競争]きょうそう [保育園]ほいくえん [文化祭]ぶんかさい [改札]かいさつ [預]け:あず [悔]し:くや [傷]きず [汚]し:よご [事故]じこ [無理]むり [軽]い:かる [乾]か:かわ [釣]り:つ [踊]る:おど
[撮]り:と [手帳]てちょう [腕]うで [弾]き:ひ [嫌]だ:いや""".split()


def regles_lectures(liste):
    for l in liste:
        avant, kanji, reste = re.fullmatch(r"(.*)\[(.+)\](.+)", l).groups()
        apres, s, lecture = reste.partition(":")
        yield re.compile(f"(?<={avant}){kanji}(?={apres if s else ''})(?![^｛]*｝)"), f"｛{kanji}|{lecture if s else reste}｝"


REGLES = list(regles_lectures(LECTURES))


def annoter(texte, regles):
    """Ajoute les lectures : 全部 devient ｛全部|ぜんぶ｝, que le site affiche au-dessus du mot."""
    for m, r in regles:
        texte = m.sub(r, texte)
    return texte


def melange(ident, nombre=3):
    """Ordre des choix entendus, toujours le même pour une question."""
    if nombre > 3:
        return sorted(range(nombre), key=lambda i: zlib.crc32(f"{ident}{i}".encode()))
    ordres = [[0, 1, 2], [1, 0, 2], [1, 2, 0], [0, 2, 1], [2, 0, 1], [2, 1, 0]]
    return ordres[zlib.crc32(ident.encode()) % 6]


def lire_lecture(chemin, niveau, examen=False):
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
            q = dict(id=f"{type_}:{ident}:{n}", type=type_, niveau=niveau, groupe=f"{type_}:{ident}", texte=texte.strip(), choix=[], raisons=[])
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
            if examen:
                q["examen"] = True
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
RESSEMBLANCES_N3 = """愛受授 暗晴明 位泣倍 偉違緯 易場湯 育盲背 因困団 引弱強 泳永氷 園遠困 演寅満 煙湮燃 押抽抻 横黄構 王玉主 加功助 化代他 果課菓 過渦適 解触角 回固困 絵給絡
格各客路 確難催 覚賞学 掛排街 割害憲 活話舌 寒塞実 完官宗 感慣関観 慣貫情 観勧歓 顔頭願額 危厄免 喜善嬉 寄奇宿 幾機磯 期朝勘欺 規視親 記起紀訂 議義儀 疑凝擬 吸扱級 求救球 給絵結 供洪共
許訴評 恐悲怒怖 局居屋 勤勘動 苦若古 具貝真 偶遇隅 君郡群 係孫系 形刑型 景影京 経軽径 警驚敬 迎仰抑 欠次決 決快沢 険検験剣 原源願 現規視 限根眼 呼吸乎 互五瓦 御卸衛 候侯修 誤娯語 交校郊 光米先 向同何 好妹始
幸辛達 更便硬 構講溝 港湾湖巷 号呉弓 刻該核 告吉造 込辺迷 困因囚 婚姻昏 座庫麻 差着美 才寸木 妻要妾 歳成威 済斉剤 際祭察 在存左 財材貯 罪罰非 昨作咋 察祭蔡 雑難離 参惨修 産彦座 散故敬 賛替賀 残浅銭
市布姉 師帥追 指脂持 支技枝 資貸賃貨 歯齢菌 似以位 治冶始 次吹欠 示宗祭 耳目取 辞話乱 式武弐 識織職 失矢夫 室至屋 実美宝 若苦右 取最敢 守宇宅寺 種重動 酒配酔 首道自 受愛授 収取叔 宿縮寝 術街衛 処拠外 初祝衿 所戸近 緒結締 助勤功 除徐余
勝券騰 商適滴 招紹昭 消硝稍 笑答符 乗垂剰 常党賞堂 情静晴清 状壮然 職識織 信言仰 寝浸侵 深探浅 申甲由 神伸祈 進集準 吹次炊 数教類 制製刷 性姓生 成城威 政攻致 晴清情 精清請 声戸肩 静争浄 席度庶 昔借惜 石右岩 積績責 責貴青 折析祈 説設脱 雪雲電 絶線継
戦単戟 洗浣流 船般航 選遷撰 然燃熱 全金会 祖組相 組祖細 想息恩 争急浄 相想目 窓忽総 草早花 増僧贈 側則測 息思恩 束東速 続緒統 存在孝 他地池 太犬大 打折投 対村討 退遅返 宅完字 達遠幸 探深採 断継段 段殿投 単草戦 談説誰 値植直 恥取聴
置直罰 遅退達 調週詞 頂項預 直真値 追造迫 痛病疲 定走宝 庭廷度 程種税 適滴敵 点店黒 伝転云 徒従走 渡度席 登発豆 途除徐 都者部 努怒奴 投役没 盗益次 当雪尚 到倒至 逃兆桃 倒到例 頭顔豆 働動勤 得待特 突空究 内肉丙 難離勤 任仕住 認忍誌 猫描苗 熱然勢 念今忘
能態熊 破波被 馬駅鳥 敗散販 杯林否 背肯骨 配酒記 箱籍築 髪長愛 抜技抵 判伴刊 反友返 犯氾妃 晩勉免 番審米 否不杯 彼被徒 悲非怒 疲病被 費貴質 非悲罪 飛升風 備構情 美差着 必心密 表麦衣 貧貨分 付村何 夫失天 婦帰掃 富福副 怖布怪 浮乳泳 負貝員 舞無無 部都郎 福富副 腹復複 払仏私
平半年 閉問開 米来番 変恋赤 返近迷 便更使 捕補浦 暮墓募 報服幸 抱泡包 放訪族 法去汰 訪放計 亡忘忙 忘忙亡 忙忘亡 望盟忘 末未本 満両漏 未末味 眠眼民 民眠氏 務勢努 夢蒙茂 娘嬢良 命令念 迷米返 鳴鳥島 面固首 戻涙房 役投没 約的糸 薬楽草 優憂傷 由申田 遊游族 予矛子
余途除 与写号 容浴欲 様洋樣 葉棄草 要妻票 陽場湯 欲浴容 頼瀬頭 落絡洛 利和別 流洗統 留貿番 両雨画 良食浪 類数頼 例列別 冷令次 礼札社 列例別 連運達 路格略 労学営 老考者 論輪倫 和私利""".split()

# Pour les kanji ajoutés au N3 (« ajoute » dans kanji.json). À part : les questions déjà relues ne changent pas.
RESSEMBLANCES_AJOUTS = """訓計記 練連紅 協力助 応広店 健建律 康庫床 温湿湯 暖温晴 税説秋 輸輪論 貨貸資 貿買質 募暮夢 案安要 課果誌 講構議 波破流 湖港池 池地他 岸屋庫 島鳥馬 量重童 倍部位 億意低 減感満 豆頭登 菜葉草薬 皿血品 塩温増 雲雪曇震 星早昇
昇易星 結絡給 接授妻 絡給結 混温湿 価値個 賞質資 宝室客 豊農登 器品員 械機職 設説役 装製衣 検険験 査相省 測側則 算箱管 営宿党 専厚尊 準集進 競境続 保係休 防坊訪 救球求 禁祭察 片版反 角用負 丸九力 型形列 血皿面 骨背育 毛手羽 腕服肉
延庭建 張強引 伸神申 超起越 換投接 替賛春 改放政 補捕布 独触犯 個固価 団因困 仲伸件 製制装 造告達 築箱管 基暮台 技枝投 操採探 効郊故 録緑線 再両冊 復複腹 逆送退 並普業 囲回困 周週同 辺近込 隅偶働 境競増 帯常席 区医匹 郊効都
弱羽張 低底任 短知豆 軽経転 厚原暑 薄荷菓 浅残洗 狭独犯 簡間管 複復腹 異黄共 故放政 評許訪 批比指 比北化 善美着 整正数 順頭訓 修候終 省看首 極板様 普昔曇 勢熱努 快決情 歴庫床 史更央 久欠夕 永水泳 授受接 詞話語 第弟筒 了子予
齢歯冷 卒座平 将状財 翌習昔 鉄銀録 停低体 駐駅験 輪輸論 移秋和 航船服 陸階際 舟船母 包角勉 袋貨代 封村付 筒箱第 届屋居 郵部都 贈増財 預頭類 汚流浮 掃帰婦 濯曜洗 磨歴床 祭察際 祝祖福 踊通路 劇刻別 季秋和 節箱第 暑者昔 涼京冷
焼燃灯 燃然焼 蒸茶葉 沸払湯 乾朝吹 湿温混 溶浴容 泥池泊 柔要業 硬便更 細紙組 触解独 象色魚 像象係 印収卵 刷制別 著者若 版板坂 誌認読 章音意 紹招組 介会今 敬故数 尊専寄 拝押抱 伺何向 召台右 承永求 捨拾招 拾捨指 埋理場 刺制利
農豊業 村林付 林森村 森林村 植値直 根限枝 枝技板 咲笑吸 虫中出 羽弱習 卵印迎 匹区四 枚板放 冊両再 軒軽転 零雪雲 布市右 綿線緑 糸紙系 衣表依 階陸際 門問間 庫車床 蔵歳薬 床庫広 壁境堂 畳曇量 戸声所 橋機構 坂板版 寺守等 線綿緑 湯温場
泉原線 浴溶流 泊油白 机林村 帽昨晴 筆書箱 荷何菜 板坂枚 棒様林 管官館 灯打燃 券勝負 札礼机 符付等 額顔頭 黄横異 緑線録 紅給絡 塗途塩 甘世耳 辛幸立 菓果薬 喫咲吸 油由泊 乳浮卵 液夜浴 毒母青 粉料分 灰反火 砂破研 脂指服 療病疲
看着省 泣位浴 鼻算首 児元見 童量章 坊防訪 恋変愛 志忘念 祈折祝 依衣位 珍参現 党堂賞 軍車連 則側財 律建係 奥歯粉 裏表量 底低広 含今合 照熱昨 展屋庭 震雲雪 損員捕 姓性始 無然黒 身自目 的約白 可何司""".split()


def candidats(groupes):
    res = collections.defaultdict(list)
    for groupe in groupes:
        for a in groupe:
            res[a] += [b for b in groupe if b != a and b not in res[a]]
    return res

# Phrases correctes mais peu claires pour une question, relevées à la relecture.
SANS_QUESTION = {"茶碗|ちゃわん", "自殺|じさつ"}

VOISE = dict(zip("かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"))
SOURD = {v: k for k, v in VOISE.items()}
# Une suite de sons impossible en japonais se repère : っ devant une voyelle ou un son voisé, んん.
IMPOSSIBLE = re.compile("っ(?![かきくけこさしすせそたちつてとぱぴぷぺぽ])|んん|^ん")
# Mots lus en bloc (今日, 大人) ou qui donnent de mauvais pièges : trois lectures fausses choisies à la main.
FAUSSES_LECTURES = {l.split()[0]: l.split()[1:] for l in """今日|きょう きのう あした けさ
明後日|あさって おととい あした きのう
今朝|けさ きょう ゆうべ こんばん
今年|ことし きょねん らいねん おととし
大人|おとな ひとり こども ふたり
下手|へた じょうず とくい にがて
時計|とけい じけい とけん じけん
土産|みやげ みあげ みやけ みあけ
真似|まね まに しんね しんに
何でも|なんでも どれでも いつでも だれでも
何とか|なんとか どれとか いつとか だれとか
何か|なにか どれか いつか だれか
割引|わりびき わりひき かつびき かついん
行き先|いきさき いきせん こうさき こうせん
真っ赤|まっか まっしろ まっくろ まっさお
切手|きって きて きっしゅ きしゅ
迷子|まいご まよご まいし まよし
物語|ものがたり ぶつがたり ものごたり ぶつごたり
立場|たちば りつば たちじょう りつじょう
建物|たてもの けんもの たてぶつ けんぶつ
入口|いりぐち でぐち いりこう でこう
年中|ねんじゅう としじゅう ねんじゅ としじゅ
二日|ふつか いつか よっか ようか
三日|みっか ふつか よっか むいか
五日|いつか むいか よっか ここのか
六日|むいか ようか いつか よっか
八日|ようか よっか むいか とおか
九日|ここのか とおか いつか ようか
十日|とおか はつか ここのか ようか
二十日|はつか はたち とおか ふつか
一日|ついたち ふつか はつか とおか
明日|あした きのう きょう あさって
明日|あす きのう きょう けさ
九つ|ここのつ いつつ やっつ ななつ
七つ|ななつ むっつ やっつ ここのつ
さ来年|さらいねん さらいげつ さらいしゅう さいらいねん
八百屋|やおや はちおや やひゃくや はっぴゃくや
一つ|ひとつ ふたつ みっつ いつつ
二つ|ふたつ ひとつ みっつ やっつ
三つ|みっつ むっつ やっつ よっつ
お茶|おちゃ おさ おじゃ おちゅ
お昼|おひる おちゅう おびる おひろ
お金|おかね おきん おがね おかな
お子さん|おこさん おしさん おごさん おじさん
お父さん|おとうさん おかあさん おにいさん おじいさん
お母さん|おかあさん おとうさん おねえさん おばあさん
お兄さん|おにいさん おとうさん おねえさん おじいさん
お姉さん|おねえさん おかあさん おにいさん おばあさん
赤ちゃん|あかちゃん あおちゃん あがちゃん あおじゃん
この間|このあいだ このけん このまえ このごろ
日本|にほん にぼん にちほん にちぼん
前もって|まえもって ぜんもって まいもって せんもって
違いない|ちがいない まちがいない いちがいない ちかいない
大した|たいした おおした だいした たくした
両替|りょうがえ りょうかえ りょうたい りょがえ
小包|こづつみ こつつみ しょうほう こづみ
足袋|たび あしぶくろ そくたい あしたい
再び|ふたたび よろこび さけび まなび
混ぜる|まぜる こぜる わぜる かぜる
夕焼け|ゆうやけ ゆやけ ゆうあけ ゆあけ
塩辛い|しおからい しおつらい えんからい えんつらい
禁煙|きんえん ぎんえん きんけん ぎんけん""".splitlines()}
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
        on = [hira(r["value"]).strip("-") for x in g for r in x["readings"] if r["type"] == "ja_on"]
        kanji[c["literal"]] = dict(lectures=lect, on=on, sens=[m["value"] for x in g for m in x["meanings"] if m["lang"] == "fr"])
    # Le dictionnaire français oublie des lectures et des écritures justes : ちゅうじき pour 昼食, 政事 pour せいじ.
    rares = collections.defaultdict(set)
    for w in lire_tgz("jmdict-eng.tgz")["words"]:
        for k, r in itertools.product(w["kanji"], w["kana"]):
            rares[k["text"]].add(hira(r["text"]))
            rares[hira(r["text"])].add(k["text"])
    return lectures, ecritures, kanji, rares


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


def variantes_lecture(part, c, debut, kanji, ressemblants, fiches):
    """Lectures fausses d'un seul kanji du mot, les plus crédibles d'abord : [(lecture, raison)]."""
    res = {}
    # ち et つ voisés s'écrivent じ et ず presque partout.
    voise = lambda x: {"ち": "じ", "つ": "ず"}.get(x[:1], VOISE.get(x[:1], x[:1])) + x[1:]
    sourd = lambda x: SOURD.get(x[:1], x[:1]) + x[1:]
    # Seules les deux premières lectures chinoises sont courantes.
    autres = [(l, l in kanji[c]["on"][:2]) for l in kanji[c]["lectures"] if "." not in l]
    for l, on in sorted(autres, key=lambda x: not x[1]):
        # Une lecture japonaise dans un mot composé de lectures chinoises se repère : elle passe après.
        if sourd(l) != sourd(part) and l[:-1] + "っ" != part and abs(len(l) - len(part)) <= 1:
            res.setdefault(l, (0 if on else 3, f"{c} se lit aussi « {l} », mais pas dans ce mot"))
    if len(part) > 1 and part[-1] in "うい" and LONGUE.get(part[-2]) == part[-1]:
        res.setdefault(part[:-1], (1, f"{c} se lit « {part} » : il manque la voyelle longue"))
    if len(re.sub("[ゃゅょ]", "", part)) == 1 and part[-1] in LONGUE and part in kanji[c]["on"]:
        res.setdefault(part + LONGUE[part[-1]], (1, f"{c} se lit « {part} » : la voyelle n'est pas longue"))
    if part[-1] == "っ":
        res.setdefault(part[:-1] + "つ", (1, f"{c} se lit « {part} » ici, avec un petit っ"))
    if part[0] in VOISE and part[0] not in "はひふへほ":
        res.setdefault(voise(part), (2 if debut else 1, f"{c} se lit « {part} » ici, et non « {voise(part)} »"))
    if part[0] in SOURD:
        res.setdefault(sourd(part), (1, f"{c} se lit « {part} » ici, et non « {sourd(part)} »"))
    # La lecture d'un kanji qui ressemble, puis celle d'un autre kanji à une lettre près.
    justes = {f for l in kanji[c]["lectures"] for f in (l.split(".")[0], voise(l.split(".")[0]))}
    for k in dict.fromkeys([*ressemblants, *fiches]):
        l = (kanji.get(k, {}).get("on") or [""])[0]
        if k in fiches and l and l not in justes and abs(len(l) - len(part)) <= 1 and (k in ressemblants or ecart(l, part) == 1):
            res.setdefault(l, (2 if k in ressemblants else 4, f"« {l} » est la lecture de {k} (« {fiches[k]['sens'][0]} »), pas de {c}"))
    return [(l, r) for l, (_, r) in sorted(res.items(), key=lambda x: x[1][0]) if l != part]


def croiser(parts, variantes, permis, cle, rares=()):
    """Trois mauvais choix comme dans le vrai test : une erreur, une autre, puis les deux ensemble.

    Le bon choix ressemble alors autant aux autres que les mauvais entre eux. Avec une seule erreur à chaque fois,
    il suffisait de prendre le plus proche des trois autres pour avoir juste sans connaître le mot."""
    def mot(*changes):
        res = list(parts)
        for i, v in changes:
            res[i] = v
        return "".join(res)
    grilles = []
    for i, j in itertools.combinations(sorted(variantes), 2):
        for (a, (v, r)), (b, (w, t)) in itertools.product(enumerate(variantes[i][:6]), enumerate(variantes[j][:6])):
            trois = {mot((i, v)): r, mot((j, w)): t, mot((i, v), (j, w)): f"{r} ; {t[0].lower() + t[1:]}"}
            if v != w and len(trois) == 3 and all(permis(x) for x in trois):
                grilles.append((a + b, len(grilles), trois))
    # Parmi les meilleures, une grille fixe par mot : le même type de piège ne revient pas toujours.
    # Si elle contient un mot rare mais juste, on en tire une autre.
    for essai in (grilles, [g for g in grilles if not set(g[2]) & set(rares)]):
        if not essai:
            return {}
        mieux = sorted(essai, key=lambda x: x[:2])
        mieux = [g for g in mieux if g[0] <= mieux[0][0] + 1][:3]
        choix = mieux[zlib.crc32(cle.encode()) % len(mieux)][2]
        if not set(choix) & set(rares):
            return choix


def ecart(a, b):
    """Nombre de lettres à changer pour passer d'un choix à l'autre."""
    ligne = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        neuve = [i]
        for j, y in enumerate(b, 1):
            neuve.append(min(ligne[j] + 1, neuve[-1] + 1, ligne[j - 1] + (x != y)))
        ligne = neuve
    return ligne[-1]


def equilibrer(bon, faux, cle):
    """Trois mauvais choix parmi des mots proches, sans que le bon soit toujours au milieu des autres.

    Sa place, du plus proche au plus éloigné des trois autres, est tirée une fois pour toutes pour chaque mot."""
    place = zlib.crc32(cle.encode()) % 4
    def cout(trois):
        quatre = [bon, *trois]
        loin = [sum(ecart(a, b) for b in quatre) for a in quatre]
        rang = sum(x < loin[0] for x in loin[1:]) + sum(x == loin[0] for x in loin[1:]) / 2
        return abs(rang - place), sum(list(faux).index(x) for x in trois)
    return {f: faux[f] for f in min(itertools.combinations(list(faux)[:14], 3), key=cout)}


def mots_proches(mot, mots):
    """Des lectures de mots de même forme, les plus ressemblantes d'abord. Les kana écrits dans le mot y sont toujours :
    sans eux, une réponse serait fausse au premier regard."""
    e, l = mot["ecriture"], mot["lecture"]
    forme = lambda x: re.sub(KANJI, "漢", x)
    visible = re.compile("".join("(.+)" if KANJI.match(c) else re.escape(c) for c in e))
    fin = re.sub(KANJI, "", e)
    res = {}
    for m in mots:
        x, y = m["ecriture"], m["lecture"]
        if y == l or m["niveau"] < mot["niveau"] or not KANJI.search(x):
            continue
        if visible.fullmatch(y) and (forme(x) == forme(e) or fin):
            res[y] = min(res.get(y, (9, "")), (0 if forme(x) == forme(e) else 5, f"{x} : « {m['sens'][0]} »"))
        # 明らか : « きよらか », avec le début d'un autre mot et la fin de celui-ci.
        s, o = KANJI.sub("", x), x[1:]
        if forme(e) == "漢" + fin and fin and s == o and o and y.endswith(o):
            res.setdefault(y[:-len(o)] + fin, (3, f"« {y[:-len(o)]} » est la lecture de {x[0]} dans {x}, pas de {e[0]}"))
    proche = lambda y: abs(len(y) - len(l)) * 2 - sum(a == b for a, b in zip(y, l))
    for y in sorted(res, key=lambda y: (proche(y) + res[y][0], zlib.crc32(f"{l}{y}".encode()))):
        if y != l and abs(len(y) - len(l)) <= 1:
            yield y, res[y][1]


# Fins d'un mot conjugué, à la place de son dernier kana. L'examen souligne le mot entier : 【切って】.
MASU = "ま(?:した|せん|しょう|す)"
FINS = {"い": "くない|かった|い|く", "う": f"って|った|わない|い{MASU}|う", "く": f"いて|いた|って|った|かない|き{MASU}|く", "ぐ": f"いで|いだ|がない|ぎ{MASU}|ぐ",
        "す": f"して|した|さない|し{MASU}|す", "つ": f"って|った|たない|ち{MASU}|つ", "ぬ": f"んで|んだ|に{MASU}|ぬ", "ぶ": f"んで|んだ|ばない|び{MASU}|ぶ",
        "む": f"んで|んだ|まれた|まない|み{MASU}|む", "る": f"って|った|らない|り{MASU}|て|た|ない|{MASU}|る"}


def situer(e, jp):
    """Place d'un mot dans sa phrase, même conjugué : (avant, mot tel qu'écrit, après). None si le mot y est deux fois, ou collé à un autre kanji."""
    motif = re.escape(e[:-1]) + f"(?:{FINS[e[-1]]})" if e[-1] in FINS and len(e) > 1 else re.escape(e)
    trouve = list(re.finditer(motif, jp))
    if len(trouve) != 1:
        return None
    avant, vu, apres = jp[:trouve[0].start()], trouve[0][0], jp[trouve[0].end():]
    if KANJI.match(e) and KANJI.match(avant[-1:] or "x") or KANJI.match(e[-1]) and KANJI.match(apres[:1] or "x"):
        return None
    return avant, vu, apres


def situer_simple(m, jp):
    """(avant, après) pour un mot écrit tel quel. None si le mot est conjugué, ou collé à un autre kanji."""
    e = m["ecriture"]
    trouve = [x.start() for x in re.finditer(re.escape(e), jp)]
    if len(trouve) != 1 or not motif(m).search(jp):
        return None
    d = trouve[0]
    # Un kanji collé au mot peut changer sa lecture ou son sens.
    if KANJI.match(jp[d - 1:d] or "x") or KANJI.match(jp[d + len(e):][:1] or "x"):
        return None
    return jp[:d], jp[d + len(e):]


def lire_kanji(niveau):
    """kanji-n5.txt et kanji-n4.txt : pour un mot, ses trois fausses lectures, ses trois faux kanji, choisis à la main,
    et le mot plus long à montrer (écriture, lecture) : 四時 pour 時."""
    res = {}
    for l in (ICI / f"kanji-n{niveau}.txt").read_text(encoding="utf-8").splitlines():
        if l and l[0] != "#":
            ident, lectures, kanji = (x.split() for x in l.split(" : "))
            ident, _, entier = ident[0].partition("=")
            if ident in res or any(x != ["-"] and len(set(x)) != 3 for x in (lectures, kanji)):
                raise Erreur(f"kanji-n{niveau}.txt : {l}")
            res[ident] = [*(None if x == ["-"] else x for x in (lectures, kanji)), tuple(entier.split("|")) if entier else None]
    return res


def questions_kanji(mots, fiches, ressemblances, niveaux, choisis=None):
    """Questions sur les mots des niveaux demandés. « mots » et « fiches » servent aussi à trouver les mauvais choix.
    « choisis » (kanji-n5.txt, kanji-n4.txt) : questions sur des mots d'un seul kanji, conjugués, ou avec un kanji d'un autre niveau."""
    lectures, ecritures, kanji, rares = lire_dictionnaires()
    proches = candidats(ressemblances)
    par_lecture = {}
    for m in mots:
        par_lecture.setdefault(m["lecture"], m)
    res = []
    for m in mots:
        if m["niveau"] not in niveaux or choisis is not None and m.get("lireDes", m["niveau"]) != min(niveaux):
            continue
        e, l, p = m["ecriture"], m["lecture"], m.get("phrase")
        seul, cibles = e, KANJI.findall(e)
        # 朝 est un mot N5, mais son kanji n'est demandé qu'au N4 : la question aussi.
        niveau = m.get("lireDes") or m["niveau"]
        if m["id"] in SANS_QUESTION or not p or not cibles or any(k not in fiches and m["id"] not in (choisis or {}) for k in cibles):
            continue
        # 直る manque dans le dictionnaire français, mais il est choisi à la main.
        if l not in lectures.get(e, ()) and m["id"] not in (choisis or {}):
            continue
        a_la_main = (choisis or {}).get(m["id"], [None] * 3)
        if choisis is None and not motif(m) or choisis is not None and len(cibles) < 2 and m["id"] not in choisis:
            continue
        titre = f"{e}（{l}）"
        if a_la_main[2]:
            e, l = a_la_main[2]
            titre = f"{e}（{l}）. {titre}"
        if choisis is not None:
            if not (place := situer(e, p["jp"])):
                if m["id"] in choisis:
                    raise Erreur(f"{m['id']} : introuvable dans sa phrase, {p['jp']}")
                continue
            avant, vu, apres = place
        elif not (place := situer_simple(m, p["jp"])):
            continue
        else:
            (avant, apres), vu = place, e
        # Les mauvais choix prennent la même forme : あそぶ devient あそんで pour 並んで.
        forme = lambda f: f if vu == e else f[:-1] + vu[len(e) - 1:]
        sens = ", ".join(m["sens"][:2])
        base = dict(niveau=niveau, lien=f"mot:{m['id']}", explication=f"{titre} : {sens}\n{p['fr']}")

        parts = decouper(e, l, kanji)
        permis = lambda f: f != l and f not in lectures.get(e, ()) and not IMPOSSIBLE.search(f)
        # Une autre lecture juste du mot, comme きのう pour 昨日, ne peut pas servir de mauvais choix.
        faux, variantes = {f: f"{e} ne se lit pas « {f} »" for f in a_la_main[0] or FAUSSES_LECTURES.get(m["id"], [])}, {}
        if not all(map(permis, faux)):
            raise Erreur(f"{m['id']} : lecture juste ou impossible parmi {list(faux)}")
        if not faux and parts and (len(cibles) > 1 or not KANJI.match(e[0])):
            variantes = {i: variantes_lecture(parts[i], c, i == 0, kanji, proches.get(c, []), fiches) for i, c in enumerate(e) if KANJI.match(c)}
            faux = croiser(parts, variantes, permis, f"lecture:{m['id']}", rares[e])
        if not faux and len(cibles) < 2 and choisis is not None:
            pass  # « - » dans kanji-n4.txt
        elif not faux:
            seules = [("".join([*parts[:i], v, *parts[i + 1:]]), r) for i, l_ in variantes.items() for v, r in l_[:3]]
            for f, r in [*seules, *mots_proches(m, mots)]:
                if permis(f):
                    faux.setdefault(f, r)
            faux = equilibrer(l, faux, f"lecture:{m['id']}") if len(faux) >= 3 else {}
        if faux:
            res.append(dict(id=f"lecture_kanji:{m['id']}", type="lecture_kanji", phrase=f"{avant}【{vu}】{apres}",
                            choix=[*map(forme, [l, *faux])], raisons=[f"{v['ecriture']} : « {v['sens'][0]} »" if (v := par_lecture.get(f)) else r for f, r in faux.items()], **base))

        # Une autre écriture correcte du même son ne peut pas servir de mauvais choix.
        permis = lambda f: f != e and f not in ecritures.get(l, ())
        variantes = {}
        for i, c in enumerate(e):
            if not KANJI.match(c):
                continue
            # D'abord les kanji qui ressemblent, puis ceux de même lecture. Un kanji plus difficile se repère, et encore plus
            # s'il n'est pas enseigné par le site : il passe après.
            memes = [k for k in fiches if parts and k in kanji and parts[i] in kanji[k]["on"][:1]]
            rang = lambda a: 3 if a not in fiches else (a not in proches.get(c, [])) + (c in fiches and fiches[a]["niveau"] < fiches[c]["niveau"])
            autres = sorted((a for a in dict.fromkeys([*proches.get(c, []), *memes]) if a not in e), key=rang)
            sens_de = lambda k: (fiches.get(k) or kanji.get(k, {})).get("sens")
            variantes[i] = [(a, f"{a} veut dire « {sens_de(a)[0]} »") for a in autres if sens_de(a)]
        enseignes = {i: [x for x in l_ if x[0] in fiches] or l_ for i, l_ in variantes.items()}
        faux = croiser(list(e), enseignes, permis, f"orthographe:{m['id']}", rares[l])
        if a_la_main[1]:
            faux = {}
            for a in a_la_main[1]:
                f = a if len(a) > 1 else e.replace(seul, seul.replace(cibles[0], a))
                autre = next(c for c in f if c not in e)
                faux[f] = f"{autre} veut dire « {sens_de(autre)[0]} »"
            if not all(map(permis, faux)):
                raise Erreur(f"{m['id']} : écriture juste parmi {list(faux)}")
        elif not faux and not (len(cibles) < 2 and choisis is not None):
            for i, l_ in variantes.items():
                seuls = {f: r for a, r in l_ if permis(f := e[:i] + a + e[i + 1:])}
                if len(seuls) >= 3 and not faux:
                    faux = dict(list(seuls.items())[:3])
        if faux:
            res.append(dict(id=f"orthographe:{m['id']}", type="orthographe", phrase=f"{avant}【{forme(l)}】{apres}",
                            choix=[*map(forme, [e, *faux])], raisons=list(faux.values()), **base))
    return res


def assembler():
    """Points de grammaire et questions, sans l'aide à la lecture de l'entraînement."""
    mots, fiches = (json.loads((SORTIE / f"{n}.json").read_text(encoding="utf-8")) for n in ("mots", "kanji"))
    points, questions = [], []
    for n in (5, 4, 3):
        p, q = lire_grammaire(ICI / f"grammaire-n{n}.txt")
        points += p
        questions += q
    # Le N5 et le N4 sont fabriqués sans regarder le N3 : leurs questions ne changent pas.
    questions += lire_questions(ICI / "questions.txt", mots) + lire_questions(ICI / "questions-mots-n3.txt", mots) + lire_questions(ICI / "questions-mots-n4.txt", mots)
    questions += questions_kanji([m for m in mots if m["niveau"] > 3], {k: f for k, f in fiches.items() if f["niveau"] > 3}, RESSEMBLANCES, (5, 4))
    anciennes = {k: f for k, f in fiches.items() if "ajoute" not in f}
    questions += questions_kanji(mots, anciennes, RESSEMBLANCES_N3 + RESSEMBLANCES, (3,))
    questions += [q for q in questions_kanji(mots, fiches, RESSEMBLANCES_N3 + RESSEMBLANCES + RESSEMBLANCES_AJOUTS, (3,)) if set(KANJI.findall(q["lien"].partition("|")[0])) - set(anciennes)]
    deja = {q["id"] for q in questions}
    questions += [q for q in questions_kanji(mots, fiches, RESSEMBLANCES_N3 + RESSEMBLANCES + RESSEMBLANCES_AJOUTS, (5, 4), lire_kanji(4)) if q["id"] not in deja]
    questions += [q for q in questions_kanji([m for m in mots if m["niveau"] == 5], {k: f for k, f in fiches.items() if f["niveau"] == 5}, RESSEMBLANCES, (5,), lire_kanji(5)) if q["id"] not in deja]
    for n in (5, 4, 3):
        questions += lire_lecture(ICI / f"lecture-n{n}.txt", n) + lire_questions(ICI / f"ecoute-n{n}.txt", mots)
    questions += lire_dictees(ICI / "dictee.txt")
    questions += lire_questions(ICI / "test.txt", mots, test=True)
    for n in (5, 4, 3):
        questions += lire_questions(ICI / f"test-n{n}.txt", mots, test=True)
    questions += lire_questions(ICI / "examen-n5.txt", mots, examen=True)
    for n in (4, 3):
        questions += lire_questions(ICI / f"examen-n{n}.txt", mots, examen=True) + lire_lecture(ICI / f"examen-lecture-n{n}.txt", n, examen=True)
    # Écoute : seuls les choix écrits ont une aide. Au N3, un mot dont tous les kanji sont dans le site n'en a pas besoin.
    regles_n3 = list(regles_lectures([l for l in LECTURES_N3 + LECTURES if any(k not in anciennes for k in KANJI.findall(l))]))
    for q in questions:
        if q["type"] in TYPES_DIALOGUE:
            q["choix"] = [annoter(c, regles_n3 if q["niveau"] == 3 else REGLES) for c in q["choix"]]
    return points, questions


def main():
    try:
        points, questions = assembler()
        table = json.loads((ICI / "lectures.json").read_text(encoding="utf-8"))
        mots = {m["id"]: m for m in json.loads((SORTIE / "mots.json").read_text(encoding="utf-8"))}
        aider_mots(mots.values(), lire_dans(table))
        for q in questions:
            aider(q, table)
            if q["type"] == "ecoute_dictee":
                finir_dictee(q)
            separer_traduction(q, mots)
        espacer(questions)
        aider_points(points, lire_dans(table))
    except Erreur as e:
        sys.exit(str(e))
    (SORTIE / "mots.json").write_text(json.dumps(list(mots.values()), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for nom, x in (("grammaire", points), ("questions", questions)):
        (SORTIE / f"{nom}.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("'", "’"), encoding="utf-8")
    if "--rapport" in sys.argv:
        for q in questions:
            if q["type"] in ("lecture_kanji", "orthographe") and not q.get("test"):
                print(q["type"][0], q["phrase"], "=", " / ".join(q["choix"]))
    print(len(points), "points de grammaire,", dict(collections.Counter(("test " if q.get("test") else "") + q["type"] for q in questions)))


if __name__ == "__main__":
    main()
