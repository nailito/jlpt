"""Prépare la voix de chaque mot : un vrai enregistrement quand il existe, sinon VOICEVOX Nemo.

    uv run --with numpy python contenu/sons_mots.py

Sorties : site/public/contenu/voix/<nom>.mp3, un fichier par mot (voir `nom`), et contenu/sons-mots.json, d'où vient chacun.
Ne refait que les mots nouveaux ou dont la source a changé. Sources, dans l'ordre, créditées dans les Réglages :
- Tofugu et WaniKani, CC BY-SA 4.0 : seulement la voix d'homme, à l'accent de Tokyo. L'autre voix a celui du Kansai ;
- Kanji alive, CC BY 4.0 ;
- VOICEVOX Nemo : moteur à lancer, comme pour audio.py.
Un enregistrement ne sert que pour la même écriture et la même lecture : はし n'a pas la même mélodie dans 橋 et 箸.
À télécharger avant dans contenu/sources/ :
    git clone --depth 1 https://github.com/tofugu/japanese-vocabulary-pronunciation-audio.git tofugu
    kanjialive/ka_data.csv (github.com/kanjialive/kanji-data-media, language-data) et
    kanjialive/mp3/ (https://media.kanjialive.com/examples_audio/audio-mp3.zip)
"""
import csv, json, re, sys, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from audio import nom
from sons_kana import R, charger, en_mp3, fondu, passages

ICI = Path(__file__).resolve().parent
CONTENU = ICI.parent / "site" / "public" / "contenu"
TOFUGU, KANJIALIVE = ICI / "sources" / "tofugu" / "lib" / "mp3", ICI / "sources" / "kanjialive"
VOIX, INDEX = CONTENU / "voix", ICI / "sons-mots.json"
MOTEUR, NARRATRICE = "http://127.0.0.1:50121", 10004
# Prises écartées : la source suivante sert.
ECARTES = {
    # Peut-être la voix à l'accent du Kansai.
    "tofugu:歌手【かしゅ】.mp3", "tofugu:味【あじ】.mp3", "tofugu:習う【ならう】.mp3",
    # Mal comprises par la reconnaissance vocale : 出かける, 劇, 地位, 大使館, 大臣, 差, 損, 札, 浴びる, 湾, 筋, 綿, 軍.
    "kanjialive:de(ru)_06_i.mp3", "kanjialive:(en)geki_06_a.mp3", "kanjialive:kurai_06_b.mp3", "kanjialive:kan-tate(mono)_06_g.mp3",
    "kanjialive:(chuu)shin(gura)_06_e.mp3", "kanjialive:(ji)sa_06_a.mp3", "kanjialive:son(gai)_06_a.mp3", "kanjialive:satsu-fuda_06_a.mp3",
    "kanjialive:a(biru)_06_g.mp3", "kanjialive:(mekishiko)wan_06_a.mp3", "kanjialive:suji_06_d.mp3", "kanjialive:men-wata_06_g.mp3",
    "kanjialive:gun(tai)_06_a.mp3",
}


def hauteur(f):
    """Hauteur médiane de la voix, en hertz : un homme parle vers 120, une femme vers 230."""
    x = charger(f)[::4]; r = R // 4; res = []
    for a in range(0, len(x) - 512, 256):
        t = x[a:a + 512]
        if np.sqrt(np.mean(t**2)) < .15 * np.abs(x).max() / 1.4: continue
        t = t - t.mean(); c = np.correlate(t, t, "full")[511:]; c = c / (np.arange(512, 0, -1) * c[0] / 512 + 1e-9)
        bas, haut = r // 400, r // 65; k = bas + int(np.argmax(c[bas:haut]))
        # Le premier pic presque aussi haut que le plus haut : sinon on trouve une octave trop bas.
        for j in range(bas + 1, k):
            if c[j] > .85 * c[k] and c[j] >= c[j - 1] and c[j] >= c[j + 1]: k = j; break
        if c[k] > .5: res.append(r / k)
    return float(np.median(res)) if res else 0


def enregistrements(mots):
    """(écriture, lecture) : sources possibles, la meilleure d'abord."""
    voulus = {(m["ecriture"], m["lecture"]) for m in mots}
    trouves = {}
    for f in sorted(TOFUGU.iterdir()):
        n = unicodedata.normalize("NFC", f.stem); m = re.fullmatch("(.+?)【(.+?)】", n)
        cle = (m[1].strip("〜"), m[2]) if m else (n, n)
        if cle in voulus: trouves[cle] = f
    with ProcessPoolExecutor() as p:
        hommes = {c for c, h in zip(trouves, p.map(hauteur, trouves.values(), chunksize=20)) if 65 < h < 165}
    res = {c: [f"tofugu:{unicodedata.normalize('NFC', trouves[c].name)}"] for c in hommes}
    with open(KANJIALIVE / "ka_data.csv", encoding="utf-8") as f:
        for l in csv.DictReader(f):
            for i, (mot, _) in enumerate(json.loads(l["examples"])):
                m = re.fullmatch("(.+?)（([^/]+?)）", mot)
                if m and (m[1], m[2]) in voulus: res.setdefault((m[1], m[2]), []).append(f"kanjialive:{l['kname']}_06_{chr(97 + i)}.mp3")
    return res


# --- VOICEVOX Nemo ---
VOYELLES = {k: v for v, l in {"ア": "アカサタナハマヤラワガザダバパャァ", "イ": "イキシチニヒミリギジヂビピィ", "ウ": "ウクスツヌフムユルグズヅブプュゥヴ", "エ": "エケセテネヘメレゲゼデベペェ", "オ": "オコソトノホモヨロヲゴゾドボポョォ"}.items() for k in l}


def en_katakana(t):
    return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in t)


def norme(t):
    """Deux lectures qui se prononcent pareil ont la même norme : とうきょう et トーキョー."""
    res = ""
    for c in en_katakana(t).translate(str.maketrans("ヲヅヂ", "オズジ")):
        v = VOYELLES.get(res.rstrip("ー")[-1:])
        res += "ー" if (c, v) in (("ウ", "オ"), ("イ", "エ")) or (c in "アイウエオ" and c == v) else c
    return res


def appeler(chemin, corps=b"", **p):
    r = urllib.request.Request(f"{MOTEUR}{chemin}?{urllib.parse.urlencode(p)}", data=corps, headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(r).read()


def requete(m):
    """D'abord l'écriture, qui donne la bonne mélodie. Si le moteur la lit autrement, les kana."""
    for t in (m["ecriture"], m["lecture"], en_katakana(m["lecture"])):
        q = json.loads(appeler("/audio_query", text=t, speaker=NARRATRICE))
        lu = "".join(x["text"] for a in q["accent_phrases"] for x in a["moras"])
        # は et へ se lisent wa et e dans こんにちは : le moteur le sait.
        if norme(lu) in (norme(m["lecture"]), *([norme(re.sub("は$", "わ", m["lecture"]))] if m["lecture"].endswith("は") and len(m["lecture"]) > 2 else [])):
            q["speedScale"] = .9
            return t, q
    sys.exit(f"{m['id']} : le moteur lit {lu}")


def fabriquer(tache):
    ident, source, wav = tache
    sorte, f = source.split(":", 1)
    if sorte == "tofugu": f = next(p for p in (TOFUGU / f, TOFUGU / unicodedata.normalize("NFD", f)) if p.exists())
    x = charger(KANJIALIVE / "mp3" / f if sorte == "kanjialive" else wav or f)
    p = passages(x, -42)
    x = fondu(x[max(0, p[0][0] - int(.04 * R)):p[-1][1] + int(.08 * R)], .06)
    (VOIX / f"{nom(ident)}.mp3").write_bytes(en_mp3(x, "48k"))
    return ident, round(len(x) / R, 2)


def main():
    mots = json.loads((CONTENU / "mots.json").read_text(encoding="utf-8"))
    VOIX.mkdir(exist_ok=True)
    avant = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {}
    reels = enregistrements(mots); index, taches = {}, []
    tmp = ICI / "sources" / "nemo-mots"; tmp.mkdir(exist_ok=True)
    for m in mots:
        i = m["id"]
        source = next((s for s in reels.get((m["ecriture"], m["lecture"]), []) if s not in ECARTES), None)
        fait = (VOIX / f"{nom(i)}.mp3").exists() and avant.get(i)
        if source is None and fait and fait.startswith("nemo:"): index[i] = fait; continue
        wav = None
        if source is None:
            t, q = requete(m); source = f"nemo:{t}"; wav = tmp / f"{nom(i)}.wav"
            wav.write_bytes(appeler("/synthesis", json.dumps(q).encode(), speaker=NARRATRICE))
        index[i] = source
        if source != fait: taches.append((i, source, wav))
    with ProcessPoolExecutor() as p: durees = dict(p.map(fabriquer, taches, chunksize=10))
    noms = {nom(i) for i in index}
    assert len(noms) == len(mots), "deux mots ont le même nom de fichier"
    for f in VOIX.glob("*.mp3"):
        if f.stem not in noms: f.unlink()
    INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8")
    n = lambda s: sum(x.startswith(s) for x in index.values())
    print(len(index), "mots : Tofugu", n("tofugu"), ", Kanji alive", n("kanjialive"), ", Nemo", n("nemo"), "|", len(taches), "fabriqués")
    print("les plus longs :", sorted(durees.items(), key=lambda x: -x[1])[:12], "les plus courts :", sorted(durees.items(), key=lambda x: x[1])[:12])


if __name__ == "__main__":
    main()
