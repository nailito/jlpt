"""Prépare les sons de la page Kana : de vraies voix enregistrées, une prise par son.

    uv run --with numpy python contenu/sons_kana.py

Sortie : site/public/contenu/sons-kana.json, un MP3 en base64 par son (« ka », « gya »…), hiragana et katakana compris.
Les voix de synthèse disent mal un son isolé. Les prises ont été choisies avec une reconnaissance vocale (Whisper) : pour
chaque son, celle où il est le mieux reconnu parmi tous les autres. Sources, créditées dans les Réglages :
- TK : guide de Tae Kim, CC BY-SA 3.0. Chaque son y est dit deux fois : 0 ou 1 indique la prise gardée ;
- LL : Fukujinzuke sur Lingua Libre (Wikimedia Commons), CC BY 4.0, son isolé ou début d'un mot ;
- AMI : 小春音アミ, あみたろの声素材工房, https://amitaro.net/utau/licence01.html ;
- NEMO : VOICEVOX Nemo, pour « gyo » seulement. Moteur à lancer, comme pour audio.py.
Demande curl et ffmpeg. Wikimedia limite les téléchargements : au bout d'une vingtaine, le script attend dix minutes.
"""
import base64, hashlib, io, json, subprocess, time, urllib.parse, urllib.request, wave, zipfile
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
SOURCES = ICI / "sources" / "kana"
SORTIE = ICI.parent / "site" / "public" / "contenu" / "sons-kana.json"
R = 44100
DOSSIER_AMI = "https://drive.google.com/drive/folders/1IizcMM5mtn6F0TiIy8TTKeKL_w5smmMg"

TK = {
    0: "i u e ke ko sa se ta tsu na nu ne no ha he ma mi me mo ya ra n",
    1: "a o ka ki ku shi su so chi te to ni hi fu ho mu yu yo ru ro wa",
}
# Son : fichier, durée gardée en secondes (None : le son est seul dans le fichier).
LL = {
    "ri": ("り", None), "re": ("れい", .24),
    "ga": ("が", None), "gi": ("ぎ", None), "gu": ("ぐ", None), "ge": ("げ", None), "go": ("ご", None),
    "za": ("ざ", None), "ji": ("じ", None), "zu": ("ず", None), "ze": ("ぜ", None), "zo": ("ぞう", .28),
    "da": ("だ", None), "de": ("で", None), "do": ("ど", None),
    "ba": ("ば", None), "bi": ("び", None), "bu": ("ぶ", None), "be": ("べ", None), "bo": ("ボール", .28),
    "pa": ("ぱ", None), "pi": ("ぴ", None), "pe": ("ぺ", None), "po": ("ぽ", None),
    "kyu": ("きゅう", .3), "kyo": ("きょう", .3), "shu": ("しゅう", .3), "sho": ("しょう", .3), "cha": ("ちゃ", .3), "chu": ("ちゅうごく", .3), "cho": ("ちょう", .3),
    "nyu": ("ニュー", .3), "gyu": ("ぎゅうにく", .3), "ja": ("ジャーナリスト", .3), "ju": ("ジュース", .3), "jo": ("じょうほう", .3), "byo": ("びょうき", .3),
}
# Son : version, note, fichier.
AMITARO = {
    "pu": ("3.00", "C4", "ぷ"), "kya": ("2.20", "C4", "きゃ"), "sha": ("2.20", "C4", "しゃ"), "nya": ("2.20", "C4", "にゃ"), "nyo": ("3.00", "E4", "にょ"),
    "hya": ("3.00", "E4", "ひゃ"), "hyu": ("3.00", "E4", "ひゅ"), "hyo": ("2.20", "C4", "ひょ"), "mya": ("2.20", "C4", "みゃ"), "myu": ("2.20", "C4", "みゅ"), "myo": ("2.20", "C4", "みょ"),
    "rya": ("2.20", "C4", "りゃ"), "ryu": ("3.00", "C4", "りゅ"), "ryo": ("2.20", "C4", "りょ"), "gya": ("2.20", "C4", "ぎゃ"),
    "bya": ("3.00", "E4", "びゃ"), "byu": ("2.20", "C4", "びゅ"), "pya": ("3.00", "E4", "ぴゃ"), "pyu": ("3.00", "E4", "ぴゅ"), "pyo": ("3.00", "E4", "ぴょ"),
}
NEMO = {"gyo": ("ギョ", 10003)}


def charger(f):
    """Le son, en mono, entre -1 et 1."""
    b = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-ac", "1", "-ar", str(R), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(b, "<f4").copy()


def passages(x, seuil, trou=.25):
    """Début et fin de chaque passage sonore, séparés par au moins `trou` secondes."""
    pas = 256
    e = np.sqrt(np.convolve(x**2, np.ones(1024) / 1024, "same")[::pas] + 1e-12)
    res = []
    for i in np.flatnonzero(20 * np.log10(e / e.max()) > seuil) * pas:
        if res and i - res[-1][1] < trou * R: res[-1][1] = i
        else: res.append([i, i])
    return [(a, b) for a, b in res if b - a > .1 * R]


def fondu(x, duree):
    n = min(len(x), int(duree * R))
    x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return x


def telecharger(url, f):
    if f.exists() and f.stat().st_size > 1000: return f
    f.parent.mkdir(parents=True, exist_ok=True)
    while True:
        code = subprocess.run(["curl", "-sL", "-A", "kana-audio/1.0", "-o", str(f), "-w", "%{http_code}", url], capture_output=True, text=True).stdout
        if code == "200": time.sleep(4); return f
        f.unlink(missing_ok=True)
        if code != "429": raise SystemExit(f"{url} : {code}")
        print("Wikimedia demande d'attendre dix minutes…", flush=True); time.sleep(605)


def tae_kim(son, prise):
    z = telecharger("http://www.guidetojapanese.org/audio/basic_sounds.zip", SOURCES / "basic_sounds.zip")
    f = SOURCES / "tk" / f"{son}.mp3"
    if not f.exists():
        f.parent.mkdir(exist_ok=True); f.write_bytes(zipfile.ZipFile(z).read(f"basic_sounds/{son}.mp3"))
    x = charger(f); p = passages(x, -32)
    assert len(p) == 2, f"{son} : {len(p)} prises"
    a, b = p[prise]
    return fondu(x[max(0, a - int(.03 * R)):b + int(.05 * R)], .03)


def lingua_libre(mot, duree):
    n = f"LL-Q5287_(jpn)-Fukujinzuke-{mot}.wav"; h = hashlib.md5(n.encode()).hexdigest()
    x = charger(telecharger(f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{urllib.parse.quote(n)}", SOURCES / "ll" / f"{mot}.wav"))
    p = passages(x, -45); a, b = max(0, p[0][0] - int(.01 * R)), p[-1][1] + int(.03 * R)
    return fondu(x[a:min(b, a + int(duree * R))], .09) if duree else fondu(x[a:b], .03)


def amitaro(version, note, kana):
    f = SOURCES / "ami" / f"koharuneami_{version.replace('.', '').zfill(4)}.zip"
    if not f.exists(): raise SystemExit(f"{f.name} absent : uvx gdown --folder {DOSSIER_AMI} -O {f.parent}")
    with zipfile.ZipFile(f) as z:
        for i in z.infolist():
            nom = i.filename if i.flag_bits & 0x800 else i.filename.encode("cp437").decode("cp932", "replace")
            if nom.endswith(f"/{note}/{kana}_{note}.wav"):
                brut = SOURCES / "ami" / "brut.wav"; brut.write_bytes(z.read(i))
                return fondu(charger(brut)[:int(.6 * R)], .22)
    raise SystemExit(f"{kana} absent de {f.name}")


def nemo(kana, voix):
    def appeler(chemin, corps=b"", **p):
        r = urllib.request.Request(f"http://127.0.0.1:50121{chemin}?{urllib.parse.urlencode(p)}", data=corps, headers={"Content-Type": "application/json"})
        return urllib.request.urlopen(r).read()
    f = SOURCES / f"nemo-{kana}.wav"
    if not f.exists():
        q = json.loads(appeler("/audio_query", text=kana, speaker=voix)); q["speedScale"] = .6
        m = q["accent_phrases"][0]["moras"][0]; m["vowel_length"] = max(m["vowel_length"], .16)
        f.write_bytes(appeler("/synthesis", json.dumps(q).encode(), speaker=voix))
    x = charger(f); p = passages(x, -45)
    return fondu(x[max(0, p[0][0] - int(.01 * R)):p[-1][1] + int(.03 * R)], .03)


def encoder(x):
    """Même force pour tous, un court silence avant : le début n'est pas mangé par un casque sans fil."""
    fort = x[np.abs(x) > np.abs(x).max() / 10]
    x = x * min(.16 / np.sqrt(np.mean(fort**2)), .9 / np.abs(x).max())
    x = np.concatenate([np.zeros(int(.05 * R)), x, np.zeros(int(.08 * R))])
    w = io.BytesIO()
    with wave.open(w, "wb") as f:
        f.setparams((1, 2, R, 0, "NONE", "")); f.writeframes((x * 32767).astype("<i2").tobytes())
    mp3 = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-b:a", "64k", "-map_metadata", "-1", "-id3v2_version", "0", "-f", "mp3", "-"], input=w.getvalue(), check=True, capture_output=True).stdout
    return base64.b64encode(mp3).decode()


def main():
    sons = {s: tae_kim(s, p) for p, l in TK.items() for s in l.split()}
    sons |= {s: lingua_libre(*x) for s, x in LL.items()} | {s: amitaro(*x) for s, x in AMITARO.items()} | {s: nemo(*x) for s, x in NEMO.items()}
    assert len(sons) == 101, len(sons)
    SORTIE.write_text(json.dumps({s: encoder(x) for s, x in sorted(sons.items())}, separators=(",", ":")) + "\n")
    print(len(sons), "sons,", SORTIE.stat().st_size // 1000, "ko,", "de", round(min(map(len, sons.values())) / R, 2), "à", round(max(map(len, sons.values())) / R, 2), "s")


if __name__ == "__main__":
    main()
