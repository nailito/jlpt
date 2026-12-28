"""Prépare les mots et kanji N5 à N3 pour le site.

Usage : python3 -I contenu/preparer.py [--rapport N]
Entrées : contenu/sources/, contenu/traductions.json, contenu/phrases.txt et contenu/ecritures.txt
Sorties : site/public/contenu/mots.json, kanji.json
"""
import bz2, collections, csv, json, re, sys, tarfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ecritures import Erreur, en_kanji, en_trop, lire_ecritures, signaux  # noqa: E402
from lecons import lire_lecons  # noqa: E402

ICI = Path(__file__).resolve().parent
SRC = ICI / "sources"
SORTIE = ICI.parent / "site" / "public" / "contenu"
KANJI = re.compile(r"[一-龯々]")
NIVEAUX = (5, 4, 3)
# Kanji demandés au N5, que la liste d'origine range au N4 ou au N3. Ils sont dans l'ancienne liste officielle du 4級 (103 kanji),
# qui couvre tous les mots à lire et à écrire des livrets N5 de 2012 et 2018, sauf 元 (元気, livret de 2018).
KANJI_N5 = set("口目手足耳買飲魚店駅道会社花空立元新古安多少言週")


# Coquilles relevées dans la liste d'origine : écriture|lecture -> forme correcte.
CORRECTIONS = {
    "ラジオカセ|ラジオカセ": ("ラジカセ", "ラジカセ"),
    "いくらても|いくらても": ("いくらでも", "いくらでも"),
    "いただく|頂く": ("いただく", "いただく"),
    "お金持ち|かねもち": ("お金持ち", "おかねもち"),
    "伯父|おじさん": ("伯父さん", "おじさん"),
    "堅|かたい": ("堅い", "かたい"),
    "建て|だて": ("建て", "だて"),
    "毎月|まいげつ": ("毎月", "まいつき"),
    "擦る|する": ("擦る", "こする"),
    "唯|たった": ("たった", "たった"),
    "支払|しはらい": ("支払い", "しはらい"),
    "引越し|ひっこし": ("引っ越し", "ひっこし"),
    "釣|つり": ("釣り", "つり"),
    "祭|まつり": ("祭り", "まつり"),
    "年寄|としより": ("年寄り", "としより"),
    "知合い|しりあい": ("知り合い", "しりあい"),
    "付合う|つきあう": ("付き合う", "つきあう"),
    "可愛そう|かわいそう": ("かわいそう", "かわいそう"),
    "代る|かわる": ("代わる", "かわる"),
    "当り|あたり": ("当たり", "あたり"),
    "押える|おさえる": ("押さえる", "おさえる"),
    "申し訳|もうしわけ": ("申し訳ない", "もうしわけない"),
    "塵|ごみ": ("ごみ", "ごみ"),
    "所為|せい": ("せい", "せい"),
    "或|ある": ("ある", "ある"),
    "尤も|もっとも": ("もっとも", "もっとも"),
    "具体|ぐたい": ("具体的", "ぐたいてき"),
    "落る|おちる": ("落ちる", "おちる"),
    "落す|おとす": ("落とす", "おとす"),
    "曲る|まがる": ("曲がる", "まがる"),
    "終る|おわる": ("終わる", "おわる"),
    "真中|まんなか": ("真ん中", "まんなか"),
    "答|こたえ": ("答え", "こたえ"),
    "下る|さがる": ("下がる", "さがる"),
    "楽む|たのしむ": ("楽しむ", "たのしむ"),
}
# Mots de base que la liste d'origine oublie ou range au N3 : ils sont dans les premières leçons de tous les manuels.
BASES_N5 = {"四|よん", "ありがとう|ありがとう", "すみません|すみません", "ごめんなさい|ごめんなさい", "こんにちは|こんにちは", "男の人|おとこのひと"}
MOTS_AJOUTES = [("七", "なな"), ("おはよう", "おはよう"), ("こんばんは", "こんばんは"), ("さようなら", "さようなら"), ("おやすみなさい", "おやすみなさい"), ("女の人", "おんなのひと")]
# Mots courants du N3 que la liste d'origine oublie. Leur sens est dans traductions.json et leur phrase dans phrases.txt.
MOTS_AJOUTES_N3 = """募集|ぼしゅう 原料|げんりょう 燃料|ねんりょう 行列|ぎょうれつ 締め切り|しめきり 割引|わりびき 録音|ろくおん 怪しい|あやしい 懐かしい|なつかしい いよいよ|いよいよ
    せっかく|せっかく 慰める|なぐさめる くたびれる|くたびれる 売り切れ|うりきれ 内緒|ないしょ 先ほど|さきほど ようやく|ようやく 余る|あまる 怒鳴る|どなる 翌日|よくじつ
    訂正|ていせい いきなり|いきなり さっそく|さっそく 満員|まんいん 発生|はっせい 縮む|ちぢむ 散らかる|ちらかる 緩い|ゆるい 組み立てる|くみたてる 落ち着く|おちつく
    取り消す|とりけす 言い訳|いいわけ 焦げる|こげる 引き受ける|ひきうける 交流|こうりゅう 往復|おうふく 行き先|いきさき 消極的|しょうきょくてき 貧乏|びんぼう
    応募|おうぼ 履歴書|りれきしょ 残業|ざんぎょう 出張|しゅっちょう 手数料|てすうりょう 申し込み|もうしこみ 締め切る|しめきる 間違う|まちがう 見送る|みおくる 追い越す|おいこす
    乗り換え|のりかえ 乗り越す|のりこす 売り切れる|うりきれる 振り込む|ふりこむ 引き出す|ひきだす 払い戻す|はらいもどす 励ます|はげます 焦る|あせる 妊娠|にんしん 出産|しゅっさん
    育児|いくじ 干す|ほす 縫う|ぬう 編む|あむ 刻む|きざむ 溢れる|あふれる ほどく|ほどく 回す|まわす 逃がす|にがす 指示|しじ
    見学|けんがく 帰国|きこく 踏切|ふみきり 停車|ていしゃ 終点|しゅうてん 終電|しゅうでん 時刻表|じこくひょう 定期券|ていきけん 改札|かいさつ 片道|かたみち
    指定|してい 満席|まんせき 空席|くうせき 窓側|まどがわ 通路|つうろ 落とし物|おとしもの 早退|そうたい 体験|たいけん 美術|びじゅつ 演劇|えんげき
    引き分け|ひきわけ 腹痛|ふくつう くしゃみ|くしゃみ 怪我|けが 看病|かんびょう 薬局|やっきょく 血圧|けつあつ 夜更かし|よふかし 体操|たいそう だるい|だるい
    塩辛い|しおからい 滑らか|なめらか 鈍い|にぶい 騒がしい|さわがしい 偉い|えらい しつこい|しつこい だらしない|だらしない くだらない|くだらない 仕方ない|しかたない 割と|わりと
    次第に|しだいに もしかしたら|もしかしたら 前日|ぜんじつ 当日|とうじつ 平日|へいじつ 休日|きゅうじつ 祝日|しゅくじつ 連休|れんきゅう 年末|ねんまつ 年始|ねんし
    上旬|じょうじゅん 中旬|ちゅうじゅん 下旬|げじゅん 通知|つうち 解答|かいとう 回答|かいとう キャンセル|キャンセル カタログ|カタログ レシート|レシート ボーナス|ボーナス
    マナー|マナー リラックス|リラックス ダイエット|ダイエット パンフレット|パンフレット ポスター|ポスター サンプル|サンプル パターン|パターン スピード|スピード リサイクル|リサイクル 温暖化|おんだんか
    津波|つなみ 洪水|こうずい 避難|ひなん 救急車|きゅうきゅうしゃ 口座|こうざ 通帳|つうちょう 印鑑|いんかん 宛名|あてな 返信|へんしん 送信|そうしん
    受信|じゅしん 検索|けんさく 削除|さくじょ 登録|とうろく 入力|にゅうりょく 画面|がめん 電源|でんげん 充電|じゅうでん 電池|でんち 蓋|ふた
    枕|まくら 蛇口|じゃぐち 天井|てんじょう 柱|はしら 斜め|ななめ 方角|ほうがく 南極|なんきょく 虹|にじ 花粉|かふん 部下|ぶか
    知人|ちじん 若者|わかもの 長男|ちょうなん 長女|ちょうじょ 末っ子|すえっこ 姪|めい 名字|みょうじ 性別|せいべつ 血液型|けつえきがた 会費|かいひ
    交通費|こうつうひ 食費|しょくひ 送料|そうりょう 学費|がくひ 入場料|にゅうじょうりょう 半額|はんがく 有料|ゆうりょう 定価|ていか 売り上げ|うりあげ 商店街|しょうてんがい
    定休日|ていきゅうび 立ち止まる|たちどまる 話しかける|はなしかける 見つめる|みつめる 役立つ|やくだつ 目立つ|めだつ 近づく|ちかづく 近づける|ちかづける 取り出す|とりだす 追いかける|おいかける
    引っかかる|ひっかかる ちぎる|ちぎる 溶かす|とかす 終了|しゅうりょう 延長|えんちょう 上昇|じょうしょう 低下|ていか 満点|まんてん 片方|かたほう 数年|すうねん
    日の出|ひので 夕焼け|ゆうやけ 夕日|ゆうひ うろうろ|うろうろ どきどき|どきどき わくわく|わくわく にこにこ|にこにこ ぺこぺこ|ぺこぺこ ぺらぺら|ぺらぺら からから|からから
    ふらふら|ふらふら ばらばら|ばらばら ぴかぴか|ぴかぴか のろのろ|のろのろ ぶつぶつ|ぶつぶつ すっきり|すっきり びっくり|びっくり ぎりぎり|ぎりぎり 少しずつ|すこしずつ 別々|べつべつ
    平気|へいき 不可能|ふかのう 柔らか|やわらか かっこいい|かっこいい ずるい|ずるい 情けない|なさけない 敬語|けいご 自己紹介|じこしょうかい アドバイス|アドバイス アナウンス|アナウンス
    イベント|イベント ウイルス|ウイルス オープン|オープン カーペット|カーペット カバー|カバー カロリー|カロリー キッチン|キッチン クリック|クリック コース|コース コンクール|コンクール
    サイズ|サイズ シーズン|シーズン ストーリー|ストーリー ストップ|ストップ セール|セール タイヤ|タイヤ チェック|チェック チラシ|チラシ テーマ|テーマ バーゲン|バーゲン
    ヒント|ヒント ファイル|ファイル ブーム|ブーム ベテラン|ベテラン メニュー|メニュー ラッシュ|ラッシュ レンタル|レンタル ロボット|ロボット 不快|ふかい""".split()
# Mots de la liste N3 laissés de côté : doublons d'un autre mot, ou bien trop rares pour ce niveau.
MOTS_ECARTES = set("""為る|する 為る|なる 否|いや 異|い 意|い 加味|かみ 慣行|かんこう 季刊|きかん 苦|く 計器|けいき 形態|けいたい 決行|けっこう 衆|しゅう 住|じゅう
膳|ぜん 先行|せんこう 隊|たい 敗|はい 碑|ひ 優|ゆう 音|おん 清む|すむ 粗|あら 直|じき 反る|かえる 酌む|くむ 注す|さす 射す|さす 可|か 計|けい 偶|たま 具える|そなえる 円|まる 濠|ほり
頬|ほほ 日本|にっぽん 文字|もんじ 無|ぶ 不|ぶ 分|ぶ 魚|うお 上|うわ 行き|ゆき 得る|うる 出合い|であい 中味|なかみ 年月|としつき 生る|なる 添う|そう 女史|じょし 享受|きょうじゅ
丘陵|きゅうりょう 唯|ただ 只|ただ 磁気|じき 磁器|じき 盾|たて 露|つゆ 接ぐ|つぐ 諮る|はかる 年鑑|ねんかん 梅雨|ばいう 酸化|さんか 真理|しんり タイプライター|タイプライター 殖やす|ふやす 放れる|はなれる
生長|せいちょう 同志|どうし 銅貨|どうか""".split())
# Même mot qu'un autre une fois écrit en hiragana : 有る et 在る donnent ある, 従兄弟 et 従姉妹 donnent いとこ.
MOTS_ECARTES |= {"在る|ある", "従姉妹|いとこ", "被る|かぶる", "位|くらい", "椀|わん"}
# Phrases de Tatoeba peu naturelles ou trop obscures, relevées à la relecture.
PHRASES_ECARTEES = {"5765380", "1106414", "74036", "79060", "137483", "193882", "233545", "235158", "738506", "1106413", "3697648", "5765378"}


def lire_tgz(nom):
    with tarfile.open(SRC / nom) as t:
        return json.load(t.extractfile(next(m for m in t.getmembers() if m.isfile())))


def lire_tsv(nom):
    with bz2.open(SRC / nom, "rt", encoding="utf-8") as f:
        for ligne in f:
            yield ligne.rstrip("\n").split("\t")


def nettoyer(texte):
    return re.sub(r"[～~〜\s]|[(（].*?[)）]", "", texte)


def variantes(texte):
    return [nettoyer(v) for v in re.split(r"[;；、,/]", texte) if nettoyer(v)]


def lire_mots():
    vus = {f"{e}|{l}": dict(id=f"{e}|{l}", ecriture=e, lecture=l, niveau=5, anglais="", affixe=False) for e, l in MOTS_AJOUTES}
    for niveau in NIVEAUX:
        with open(SRC / f"n{niveau}.csv", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                ecritures, lectures = variantes(r["expression"]), variantes(r["reading"])
                if not ecritures:
                    continue
                e = ecritures[0]
                l = lectures[0] if lectures else e
                e, l = CORRECTIONS.get(f"{e}|{l}", (e, l))
                if len(l) > 2 and l.endswith("する") and not e.endswith("る"):
                    l = l[:-2]
                cle = f"{e}|{l}"
                if cle not in vus and cle not in MOTS_ECARTES:
                    vus[cle] = dict(id=cle, ecriture=e, lecture=l, niveau=5 if cle in BASES_N5 else niveau, anglais=r["meaning"],
                                    affixe=bool(re.search(r"[～~〜]", r["expression"])))
    for cle in MOTS_AJOUTES_N3:
        if cle in vus:
            sys.exit(f"MOTS_AJOUTES_N3 : {cle} est déjà dans la liste")
        e, l = cle.split("|")
        vus[cle] = dict(id=cle, ecriture=e, lecture=l, niveau=3, anglais="", affixe=False)
    return choisir_ecritures(list(vus.values()))


def choisir_ecritures(mots):
    """Montre chaque mot comme on l'écrit d'habitude : たくさん et non 沢山. Refuse un mot signalé par le dictionnaire et sans décision."""
    try:
        choisies = lire_ecritures()
    except Erreur as e:
        sys.exit(str(e))
    absents = set(choisies) - {m["id"] for m in mots}
    if absents:
        sys.exit(f"ecritures.txt contient des mots absents de la liste : {sorted(absents)}")
    dire = signaux()
    a_decider = [f"  {m['id']} : {', '.join(s)}" for m in mots if m["id"] not in choisies and KANJI.search(m["ecriture"]) and (s := dire(m["ecriture"], m["lecture"]))]
    if a_decider:
        sys.exit("Écriture à décider dans ecritures.txt, en kana ou en kanji :\n" + "\n".join(a_decider))
    for m in mots:
        m["ecriture"] = choisies.get(m["id"], m["ecriture"])
    return mots


def index_francais():
    par_forme = collections.defaultdict(list)
    for w in lire_tgz("jmdict-fre.tgz")["words"]:
        kana = {k["text"] for k in w["kana"]}
        sens = [[g["text"] for g in s["gloss"] if g["lang"] == "fre"] for s in w["sense"]]
        sens = [s for s in sens if s]
        if not sens:
            continue
        commun = any(k.get("common") for k in w["kanji"] + w["kana"])
        for k in {x["text"] for x in w["kanji"]} | kana:
            par_forme[k].append((kana, sens, commun))
    return par_forme


def trouver_sens(mot, index):
    """Renvoie (sens, nombre d'entrées possibles)."""
    ecriture = mot["id"].partition("|")[0]
    for e, l in ((ecriture, mot["lecture"]), (re.sub("する$", "", ecriture), re.sub("する$", "", mot["lecture"]))):
        c = [x for x in index.get(e, []) if l in x[0]]
        c.sort(key=lambda x: not x[2])
        if c:
            sens = []
            for groupe in c[0][1][:2]:
                for g in groupe[:3]:
                    if g not in sens:
                        sens.append(g)
            return sens[:4], len(c)
    return [], 0


def lire_kanji(ids):
    niveaux = json.loads((SRC / "kanji-niveaux.json").read_text(encoding="utf-8"))
    voulus = {k: v["jlpt_new"] for k, v in niveaux.items() if v.get("jlpt_new") in NIVEAUX}
    # Les kanji du N3 que cette liste oublie viennent des leçons, avec leur sens. Ils ont « ajoute ».
    ajoutes = {k: sens for l in lire_lecons() if l["niveau"] == 3 for k, sens in l["fiches"] if k not in voulus}
    res, durs, n4 = {}, set(), set()
    for c in lire_tgz("kanjidic2-all.tgz")["characters"]:
        k, misc = c["literal"], c["misc"]
        # Trop dur pour l'examen N3 : absent des anciennes listes officielles jusqu'au 2級, et appris après l'école primaire.
        if (misc["jlptLevel"] or 1) < 2 and (misc["grade"] or 9) > 6:
            durs.add(k)
        # L'examen N4 demande la lecture de kanji de l'ancien 2級 (便利, 雪, 港), jamais plus dur.
        if (misc["jlptLevel"] or 1) >= 2:
            n4.add(k)
        if k not in voulus and k not in ajoutes:
            continue
        g = c["readingMeaning"]["groups"]
        lect = [r for x in g for r in x["readings"]]
        niveau = 5 if k in KANJI_N5 else voulus.get(k, 3)
        res[k] = dict(sens=[m["value"] for x in g for m in x["meanings"] if m["lang"] == "fr"][:4],
                      on=[r["value"] for r in lect if r["type"] == "ja_on"][:3],
                      kun=[r["value"] for r in lect if r["type"] == "ja_kun"],
                      niveau=niveau, traits=misc["strokeCounts"][0])
        if k in ajoutes:
            res[k] |= dict(sens=ajoutes[k].partition(" > ")[0].split(" ; "), ajoute=True)
            # Les lectures des mots du site d'abord : きたない pour 汚, pas けがす.
            res[k]["kun"].sort(key=lambda r: f"{k}{r.partition('.')[2]}|{r.replace('.', '')}" not in ids)
        res[k]["kun"] = res[k]["kun"][:4]
    return res, durs, n4


def lire_phrases():
    liens = {}
    for a, b in lire_tsv("liens.tsv.bz2"):
        liens.setdefault(a, b)
    jp = {i: t for i, _, t in lire_tsv("jpn.tsv.bz2") if i in liens and i not in PHRASES_ECARTEES and 6 <= len(t) <= 28}
    voulus = {liens[i] for i in jp}
    fr = {i: t for i, _, t in lire_tsv("fra.tsv.bz2") if i in voulus}
    return sorted(((i, t, fr[liens[i]]) for i, t in jp.items() if liens[i] in fr), key=lambda x: (len(x[1]), int(x[0])))


SUITES = {"う": "わいうえおっ", "く": "かきくけこいっ", "ぐ": "がぎぐげごい", "す": "さしすせそ", "つ": "たちつてとっ",
          "ぬ": "なにぬねのん", "ぶ": "ばびぶべぼん", "む": "まみむめもん", "る": "らりるれろっまてたなよ", "い": "いくかけそさ"}
# Mots en kana qui apparaissent souvent à l'intérieur d'un autre mot.
SANS_PHRASE = {"まずい", "それに", "すると", "かける", "はいる", "おわる", "あげる", "やすい", "にくい", "ばかり", "ゆっくりと", "よると", "ついて"}


# Mots N3 dont la phrase trouvée montre un autre mot, ou est mal traduite, relevés à la relecture.
SANS_PHRASE_N3 = set("""去る 芝居 したがって しまった 自身 食物 食糧 性質 性格 スタイル スケート 少しも 積極的 空き 揚げる 当たる 悪魔 著す 現れ 一時 一生 行き いただきます 今に うがい うなる 得る 大家 思い出
下す 代える 限る 掻く 嗅ぐ 加減 貸し 数える 片付く 語る 楽器 感じ 感じる 代わる 考え 切れ 食う 腐る 下り 決まり 暮らす 暮れ 断る 知らせ 刺さる 挿す 指す 裂く 後輩 交際 切り 怒り 遅れ 教え 欠く 負う 片付け 戦う 建つ
だけど たった だって たとえ 平ら 叩く 試し 違い 散る 疲れ 付く 付ける 着ける 続き 勤め 務め 積む 連れ 突く ですから 解く 解ける 溶く ところが ところで もしも もっとも 留める 取れる 飛ばす 眺め 何で 日光 日中 抜く 抜ける 願う
望み 計る 量る 始まり 働き 吐く 引っ越し 含む 含める 振る 別に マイク 負け 擦る 断つ 問う 例え 向く 結ぶ 嫌う 離す お前 祝い 読み 別れ 割る そこで 経る 生まれ 借り 老い 手伝い 倒す 支払い 延ばす 巻く""".split())


def motif(mot):
    """Expression qui trouve le mot, conjugué ou non, sans le confondre avec un mot plus long."""
    e = mot["ecriture"]
    if not KANJI.search(e):
        return None if len(e) < 3 or e in SANS_PHRASE else re.compile(rf"(?<![ァ-ヶー]){re.escape(e)}(?![ァ-ヶー])")
    k = "一-龯々"
    if e[-1] in SUITES and len(e) > 1:
        return re.compile(rf"(?<![{k}]){re.escape(e[:-1])}[{SUITES[e[-1]]}]")
    if len(e) == 1:
        return None
    return re.compile(rf"(?<![{k}]){re.escape(e)}(?![{k}])")


# Sans niveau dans la liste des kanji, mais appris dans les leçons (voir lecons.py).
KANJI_OUBLIES = {5: {"分"}, 4: {"分"}, 3: {"分", "無", "身", "的", "可"}}


def lire_phrases_ecrites(mots, connus):
    """phrases.txt : une phrase par mot, écrite à la main. Refuse un mot inconnu, absent de sa phrase, ou un kanji trop difficile."""
    par_id, res, erreurs = {m["id"]: m for m in mots}, {}, []
    for ligne in (ICI / "phrases.txt").read_text(encoding="utf-8").splitlines():
        if not ligne.strip() or ligne.startswith(("#", "==")):
            continue
        nom, jp, fr = [x.strip() for x in ligne.split(" = ")]
        ident = nom if "|" in nom else f"{nom}|{nom}"
        m = par_id.get(ident)
        if not m or ident in res:
            erreurs.append(f"{ident} : mot inconnu ou en double")
            continue
        e = m["ecriture"]
        # Un mot qui se conjugue change de fin : 会う, 会います.
        if e not in jp and not (motif(m) and KANJI.search(e) and motif(m).search(jp)) and not (e[-1] in SUITES and e[:-1] in jp):
            erreurs.append(f"{ident} : absent de sa phrase")
        trop = set(KANJI.findall(jp)) - connus[4 if m["niveau"] > 3 else 3] - KANJI_OUBLIES[m["niveau"]] - set(KANJI.findall(e))
        if trop:
            erreurs.append(f"{ident} : kanji trop difficile {''.join(sorted(trop))}")
        res[ident] = dict(jp=jp, fr=fr)
    if erreurs:
        sys.exit("phrases.txt\n" + "\n".join(erreurs))
    return res


def lire_pourquoi(mots):
    """identifiant -> ce qui relie les kanji au sens du mot. Obligatoire dès deux kanji."""
    textes = {}
    for ligne in (ICI / "pourquoi-kanji.txt").read_text(encoding="utf-8").splitlines():
        if not ligne.strip() or ligne.startswith("#"):
            continue
        cle, _, texte = [x.strip() for x in ligne.partition(" = ")]
        if not texte or cle in textes:
            sys.exit(f"pourquoi-kanji.txt : ligne incomplète ou en double : {ligne}")
        textes[cle] = texte
    res, servis, erreurs = {}, set(), []
    for m in mots:
        signes = KANJI.findall(m["ecriture"])
        if len(signes) < 2:
            continue
        cle = next((c for c in (f"{m['ecriture']}|{m['lecture']}", m["ecriture"]) if c in textes), None)
        if not cle:
            erreurs.append(f"{m['ecriture']} : pas d'explication")
            continue
        servis.add(cle)
        res[m["id"]] = t = textes[cle]
        oublis = [k for k in signes if f"({k})" not in t and f"Ici, {k}" not in t]
        autres = set(KANJI.findall(t)) - set(signes)
        if oublis or autres or len(t) > 130:
            erreurs.append(f"{cle} : oubliés {oublis}, en trop {sorted(autres)}, {len(t)} caractères")
    erreurs += [f"{c} : mot absent du site" for c in textes.keys() - servis]
    if erreurs:
        sys.exit("pourquoi-kanji.txt\n" + "\n".join(erreurs))
    return res


def trouver_phrase(mot, phrases, connus, ambigus):
    m = None if mot["affixe"] or (mot["niveau"] == 3 and mot["id"].partition("|")[0] in SANS_PHRASE_N3) or mot["ecriture"] in ambigus else motif(mot)
    if not m:
        return None
    permis = connus | set(KANJI.findall(mot["ecriture"]))
    for i, jp, fr in phrases:
        if m.search(jp) and set(KANJI.findall(jp)) <= permis:
            return dict(id=int(i), jp=jp, fr=fr)
    return None


def main():
    mots, index, phrases = lire_mots(), index_francais(), lire_phrases()
    kanji, durs, n4 = lire_kanji({m["id"] for m in mots})
    f = ICI / "traductions.json"
    ajouts = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    inconnus = set(ajouts) - {m["id"] for m in mots}
    if inconnus:
        sys.exit(f"traductions.json contient des mots absents de la liste : {sorted(inconnus)}")
    # Pour chaque niveau, seulement ce qui est appris jusque-là : le N3 ne change rien aux phrases N5-N4.
    trop = en_trop([m["id"] for m in mots], lire_ecritures())
    phrases = [p for p in phrases if not trop.search(p[1])]
    connus = {n: {k for k, v in kanji.items() if v["niveau"] >= n and "ajoute" not in v} for n in NIVEAUX}
    ambigus = {n: {e for e, x in collections.Counter(m["ecriture"] for m in mots if m["niveau"] >= n).items() if x > 1} for n in NIVEAUX}
    ecrites = lire_phrases_ecrites(mots, connus)
    pourquoi = lire_pourquoi(mots)
    sorties, manquants, doutes, revue = [], [], [], []
    for m in mots:
        sens, n = trouver_sens(m, index)
        a = ajouts.get(m["id"])
        if a:
            sens = a
        elif not sens:
            manquants.append(m)
            continue
        else:
            revue.append((m, sens))
        if not a and (m["affixe"] or n > 1):
            doutes.append((m, sens))
        d = dict(id=m["id"], ecriture=m["ecriture"], lecture=m["lecture"], niveau=m["niveau"], sens=sens,
                 kanji=[k for k in dict.fromkeys(KANJI.findall(m["ecriture"])) if k in kanji])
        # Un mot N5 avec un kanji plus difficile : à l'examen N5, sa lecture est écrite au-dessus. Le site ne la demande qu'à partir
        # du niveau où tous ses kanji sont connus, ou jamais (0) quand un kanji n'est enseigné à aucun niveau. L'examen N4 demande déjà
        # 便利 et 雪, dont les kanji sont enseignés au N3.
        if m["niveau"] == 5 and (des := min([kanji[k]["niveau"] if k in kanji else 5 * (k in KANJI_OUBLIES[5]) for k in KANJI.findall(m["ecriture"]) if k != "々"], default=5)) < 5:
            d["lireDes"] = 4 if des == 3 and set(KANJI.findall(m["ecriture"])) <= n4 | {"々"} else des
        # Au N4 et au N3, l'examen demande aussi des kanji hors de la liste du site (雲, 訓練), mais jamais un kanji trop dur (挨拶, 雰囲気) :
        # sa lecture est au-dessus, ou le mot est en hiragana.
        if set(m["ecriture"]) & durs:
            d["lireDes"] = 0
        if m["affixe"]:
            d["affixe"] = True
        if autre := en_kanji(m["id"], m["ecriture"]):
            d["enKanji"] = autre
        if m["id"] in pourquoi:
            d["pourquoi"] = pourquoi[m["id"]]
        if a:
            d["traductionAjoutee"] = True
        p = ecrites.get(m["id"]) or trouver_phrase(m, phrases, connus[4 if m["niveau"] > 3 else 3], ambigus[4 if m["niveau"] > 3 else 3])
        if p:
            d["phrase"] = p
        sorties.append(d)
    if "--rapport" in sys.argv:
        n = int(sys.argv[-1])
        manquants, revue = [m for m in manquants if m["niveau"] == n], [x for x in revue if x[0]["niveau"] == n]
        print("MANQUANTS", len(manquants))
        for m in manquants: print(m["id"], "#", m["anglais"], "~" if m["affixe"] else "")
        vus = {m["id"] for m, _ in doutes}
        print("REVUE", len(revue))
        for m, s in revue:
            e, _, l = m["id"].partition("|")
            nom = e if e == l else f"{e}[{l}]"
            print(("?" if m["id"] in vus else "") + nom, "=", m["anglais"][:32], "=", ", ".join(s)[:62])
    SORTIE.mkdir(parents=True, exist_ok=True)
    for nom, x in (("mots", sorties), ("kanji", kanji)):
        (SORTIE / f"{nom}.json").write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(mots), "mots lus,", len(sorties), "écrits,", len(manquants), "sans traduction,",
          sum("phrase" in x for x in sorties), "avec phrase,", len(kanji), "kanji")


if __name__ == "__main__":
    main()
