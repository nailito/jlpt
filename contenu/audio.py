"""Fabrique les dialogues avec VOICEVOX Nemo (crédit « VOICEVOX Nemo » obligatoire).

Usage : lancer le moteur, puis python3 -I contenu/audio.py
Ne refait que les dialogues nouveaux ou modifiés, d'après contenu/audio.json.
Les évaluations orales sont lues dans les modules TypeScript avec Node 24 ou plus.
Moteur : https://github.com/VOICEVOX/voicevox_nemo_engine/releases (0.26.0, port 50121)
Demande ffmpeg. Affiche la lecture de chaque réplique, à relire : le moteur peut mal lire un kanji.
"""
import hashlib, io, json, re, subprocess, tempfile, urllib.parse, urllib.request, wave
from pathlib import Path

CONTENU = Path(__file__).resolve().parent.parent / "site" / "public" / "contenu"
MOTEUR = "http://127.0.0.1:50121"
VOIX = {"N": 10004, "F": 10005, "M": 10001}  # 女声3, 女声1, 男声1
VITESSE = {5: 0.70, 4: 0.72, 3: 0.78}  # celle des livrets officiels, mesurée à texte égal
PAUSE = {"N": 1.0, "F": 0.45, "M": 0.45}
PAUSE_NUMERO = 0.3
EMPREINTES = Path(__file__).resolve().parent / "audio.json"
# Ce que le moteur lit mal, écrit comme il faut le prononcer. Le texte affiché ne change pas.
LECTURES = {
    "何ですか": "なんですか", "何と言": "なんと言", "日本へ": "にほんへ", "日本の": "にほんの", "生の魚": "なまの魚", "この間、": "このあいだ、",
    "十分ぐらい置": "じゅっぷんぐらい置", "自転車で十分": "自転車でじゅっぷん", "学生の方": "学生のカタ", "乗る方": "乗るかた", "今ベッド": "いまベッド",
    "その後で": "そのあとで", "その間に": "そのあいだに", "大木です": "おおきです", "十分のところ": "じゅっぷんのところ", "また？紙": "また？かみ",
    "くださる方が": "くださるかたが", "窓が開いて": "窓があいて", "いい人も": "いいひとも", "住む人が": "住むひとが", "お米": "おこめ",
    "何でもイン": "なんでもイン", "中が空に": "なかがからに",
    "場所が空く": "場所があく", "中山では": "なかやまでは", "たら言って": "たらいって",
    # Test de niveau.
    "二つ目の角": "二つ目のかど", "銀行の角": "銀行のかど", "みんな車を": "みんなくるまを", "黄色は、": "きいろは、", "日本でどう": "にほんでどう", "日本では、友": "にほんでは、友",
    "同じ国の人": "同じくにの人", "遅くなる方は": "遅くなるかたは", "さっき家で": "さっきうちで", "十分ほど前": "じゅっぷんほど前", "バスで十分の": "バスでじゅっぷんの", "この辺は": "このへんは",
    "という方、": "というかた、", "買ってくる方が": "買ってくるかたが", "とてもいい人で": "とてもいいひとで", "五分で済む": "ごふんで済む", "布団に入る方が": "布団に入るかたが",
    "十分ぐらいで行く": "じゅっぷんぐらいで行く", "駐車場代": "ちゅうしゃじょうだい", "日本人は冷": "にほんじんは冷",
    # Dialogues N5.
    "花屋は、開いて": "花屋は、あいて", "窓が開きました": "窓があきました", "はい、日本人": "はい、にほんじん", "日本に三年": "にほんに三年", "日本は、二年": "にほんは、二年",
    # Leçons de grammaire.
    "このスープは辛い": "このスープはからい", "ええ、十分ぐらいだ": "ええ、じゅっぷんぐらいだ", "本当ですね。雨が降りそう": "本当ですね。雨がふりそう", "乗るところ。十分": "乗るところ。じゅっぷん",
    "君に手伝って": "きみに手伝って", "いい店ができた": "いいみせができた", "日本人は、みんな魚が": "にほんじんは、みんなさかなが", "日本人だからと": "にほんじんだからと",
    "に基づいて作り": "に基づいてつくり", "何の木だった": "なんの木だった",
    # Écoute N3, deuxième série.
    "市場があ": "いちばがあ", "市場は": "いちばは", "市場で食": "いちばで食", "駅から十分です": "駅からじゅっぷんです", "十分ぐらいで行ける": "じゅっぷんぐらいで行ける",
    "次に待っている方": "次に待っているかた", "初めての方の": "初めてのかたの", "競争に出る方": "競争に出るかた", "近所の方です": "近所のかたです",
    "五歳以上の方": "五歳以上のかた", "心当たりの方": "心当たりのかた", "書いた方の顔": "書いたかたの顔", "次の方、": "次のかた、", "相手の方に、銀": "相手のかたに、銀",
    "空ける方が多い": "空けるかたが多い", "お急ぎの方": "お急ぎのかた", "部長の分です": "部長のぶんです", "もともと数に": "もともと、かずに", "でも、雨が降りそうだ": "でも、雨がふりそうだ",
    "その間は、別": "そのあいだは、別", "五時の間に": "五時のあいだに", "いい声でも": "いいこえでも", "どの辺が": "どのへんが", "あの角を": "あのかどを",
    "中山駅に、黒": "ナカヤマ駅に、黒", "八時まで開いて": "八時まであいて", "村中": "むらじゅう", "町で日本人": "町でにほんじん", "日本では、電車": "にほんでは、電車", "日本に来たばかりの": "にほんに来たばかりの",
    "私はね、": "わたしわね、", "十分のに入れる": "じゅっぷんのにハイレル", "三時からもやって": "三時からも、やって", "開いてるのを見": "あいてるのを見", "いつも開いてる": "いつもあいてる",
    "にぎやかすぎて": "にぎやか過ぎて", "聞くともなく聞": "聞くともなく、聞",
    # Examens blancs.
    "ところが空くんだ": "ところがあくんだ", "寝るという方は": "寝るというかたは", "何だと言って": "なんだと言って", "他の会社": "ほかの会社", "何とかなりません": "ナントカ成りません",
    "山の上のはどう": "山の上のやつはどう", "ははは": "あはは", "日本人と結婚": "にほんじんと結婚", "日本人の女": "にほんじんの女", "何についての案内": "なんについての案内",
    "紙を角に": "紙をかどに", "ほかの方が借りて": "ほかのかたが借りて", "ならないと開かない": "ならないとあかない", "この間ここで": "このあいだ、ここで",
    "日本に来て、何に": "にほんに来て、何に", "日本に来て三か月": "にほんに来て三か月", "よく日本料理": "よくにほん料理", "日本で会いました": "にほんで会いました",
    "何の花か当てる": "なんの花か当てる", "何についての放送": "なんについての放送", "何のために電話": "なんのために電話", "何でもないおしゃべり": "なんでもないおしゃべり",
    "はい、何でもいいですよ": "はい、なんでもいいですよ", "二日会社へ": "二日、会社へ", "毎日会社へ行く形": "毎日、会社へ行く形",
    "何とかなるんですよ。それより": "ナントカ成るんですよ。それより", "明日までに何とかなりそう": "明日までにナントカ成りそう", "昨日までに何とかなりました": "昨日までにナントカ成りました",
    "びっくりした方も": "びっくりしたかたも", "農家の方によると": "農家のかたによると", "お探しの方を": "お探しのかたを", "山川商店の方から": "山川商店のかたから", "両方はいて": "両方、履いて",
    # Évaluations orales N4 et N5.
    "もう開いていますか": "もうあいていますか", "十時になると開きます": "十時になるとあきます",
    "その間、犬の世話": "そのあいだ、犬の世話", "雪が降りましたから": "雪がふりましたから",
    "カレーは辛いですか": "カレーはからいですか",
    # Dictées.
    "日本でいちばん高い山": "にほんでいちばん高い山", "夏は日本ほど": "夏はにほんほど", "日本人かと思うほど": "にほんじんかと思うほど", "日本での一人": "にほんでの一人",
    "雨が降りそうだから傘": "雨がふりそうだから傘", "ご利用の方は、こちらにお名前": "ご利用のかたは、こちらにお名前",
    # Renfort N3.
    "その間、止めて": "そのあいだ、止めて", "何の薬か、": "なんの薬か、", "固くて開かない": "固くてあかない", "係の方が案内": "係のかたが案内", "住んでいる方は、大人": "住んでいるかたは、大人",
    "青か茶色": "あおか茶色", "かかる方のために": "かかるかたのために", "そういう方は、どの": "そういうかたは、どの", "楽しみにして来た方": "楽しみにして来たかた", "って通っていくの": "ってとおっていくの",
    "涙が出たんだよ": "涙がでたんだよ", "いらっしゃる方ですね": "いらっしゃるかたですね", "悔しがれる人": "悔しがれるひと", "近所の方がくださる": "近所のかたがくださる", "何て読むの": "なんて読むの",
    "びっくりしたのはね": "びっくりしたのわね", "絵はね": "絵わね", "この机は、何のために": "この机は、なんのために", "いつ店を開く": "いつみせを開く", "日本人とばかり": "にほんじんとばかり", "山や、建物": "やまや、建物",
    "免許をお持ちの方": "免許をお持ちのかた", "その方が、「今日は": "そのかたが、「今日は", "見ている方は": "見ているかたは", "東町の自動車": "ひがしまちの自動車", "この間は、お": "このあいだは、お",
    "買ってある、という方": "買ってある、というかた", "町の宝物": "町のたからもの", "何でも払え": "なんでも払え", "毎日暇で": "毎日ひまで", "大人の方がお二人": "大人のかたがお二人", "何ていったっけ": "なんていったっけ", "親切な方ですよ": "親切なかたですよ",
}


def sans_lectures(texte):
    return re.sub("｛(.+?)[|].+?｝", r"\1", texte)


def empreinte(q):
    """Change dès que le texte, le débit ou une voix change."""
    lu = "\n".join(prononcer(l) for l in sans_lectures(q["script"]).splitlines())
    return hashlib.sha256(json.dumps([lu, VITESSE[q["niveau"]], VOIX, PAUSE, PAUSE_NUMERO], ensure_ascii=False).encode()).hexdigest()[:16]


def prononcer(texte):
    for a, b in LECTURES.items():
        texte = texte.replace(a, b)
    return texte


def nom(ident):
    """Nom du fichier d'un mot : FNV-1a sur 32 bits, comme nomVoix dans site/src/logique/voix.ts."""
    h = 0x811C9DC5
    for o in ident.encode():
        h = (h ^ o) * 0x01000193 & 0xFFFFFFFF
    return f"{h:08x}"


def evaluations_orales():
    """Un dialogue inédit par chapitre N4 et N5, distinct de la découverte guidée."""
    source = """
    import n4 from './src/logique/oral/n4.ts'
    import n5 from './src/logique/oral/n5.ts'
    console.log(JSON.stringify([...n4, ...n5]))
    """
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", source], cwd=CONTENU.parents[1]))


def dialogues():
    """Questions d'écoute, dialogues des leçons de grammaire et évaluations orales."""
    questions = json.loads((CONTENU / "questions.json").read_text(encoding="utf-8"))
    lecons = json.loads((CONTENU / "lecons-grammaire.json").read_text(encoding="utf-8"))["lecons"]
    niveaux = {l["id"]: l["niveau"] for l in lecons}

    def dialogue(audio, niveau, lignes):
        return dict(audio=audio, niveau=niveau, script="\n".join(f"{x['qui']}: {x['jp']}" for x in lignes))

    return ([q for q in questions if q.get("audio")]
            + [dialogue(l["audio"], l["niveau"], l["dialogue"]) for l in lecons]
            + [dialogue("lecon-oral-" + e["id"], niveaux[e["id"]], e["repliques"]) for e in evaluations_orales()])


def appeler(chemin, corps=None, **p):
    r = urllib.request.Request(f"{MOTEUR}{chemin}?{urllib.parse.urlencode(p)}", data=corps if corps is not None else b"", headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(r).read()


def main():
    (CONTENU / "audio").mkdir(exist_ok=True)
    faits = json.loads(EMPREINTES.read_text()) if EMPREINTES.exists() else {}
    for q in dialogues():
        if faits.get(q["audio"]) == empreinte(q) and (CONTENU / "audio" / f"{q['audio']}.mp3").is_file():
            continue
        print("==", q["audio"])
        sortie = io.BytesIO()
        with wave.open(sortie, "wb") as w:
            for i, ligne in enumerate(sans_lectures(q["script"]).splitlines()):
                qui, texte = ligne.split(": ", 1)
                req = json.loads(appeler("/audio_query", text=prononcer(texte), speaker=VOIX[qui]))
                req["speedScale"] = VITESSE[q["niveau"]]
                print(qui, req["kana"])
                with wave.open(io.BytesIO(appeler("/synthesis", json.dumps(req).encode(), speaker=VOIX[qui]))) as v:
                    if i == 0:
                        w.setparams(v.getparams())
                    w.writeframes(v.readframes(v.getnframes()))
                    w.writeframes(b"\0" * (int(v.getframerate() * (PAUSE_NUMERO if texte.isdigit() else PAUSE[qui])) * v.getsampwidth() * v.getnchannels()))
        with tempfile.NamedTemporaryFile(suffix=".wav") as f:
            f.write(sortie.getvalue()); f.flush()
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f.name, "-ac", "1", "-b:a", "48k", str(CONTENU / "audio" / f"{q['audio']}.mp3")], check=True)
        faits[q["audio"]] = empreinte(q)
        EMPREINTES.write_text(json.dumps(faits, indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
