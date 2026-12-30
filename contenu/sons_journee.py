"""Audio de Ma journée. Lancer VOICEVOX Nemo comme pour audio.py, puis python3 -I contenu/sons_journee.py."""
import base64
import json
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audio import appeler, CONTENU, VOIX

# Le contenu et les variantes acceptées restent définis une seule fois.
SOURCE = """
import {lexique, exemples, exercices, solution, champs, autresPersonnes, autresHeures, ehwa} from './src/logique/journee.ts'
const prises = Object.fromEntries(Object.entries(lexique).map(([mot, [lu]]) => [mot, ['を', 'は', 'へ'].includes(mot) ? lu : mot]))
function ajouter(texte) {
  for (const jp of texte.split('。')) if (jp) prises[jp + '。'] = jp + '。'
}
for (const ex of Object.values(exemples).flat()) ajouter(ex.jp)
ajouter(ehwa)
for (const q of [...autresPersonnes, ...autresHeures]) ajouter(solution(q))
for (const ex of exercices) for (const q of [ex.question, ex.reprise]) {
  if (!q) continue
  ajouter(solution(q))
  if (q.type === 'construire') q.variantes.forEach(ajouter)
  if (q.type === 'trous') champs(q.phrase).forEach((options, i) => {
    for (const mot of options.slice(1)) {
      const rep = []
      rep[i] = mot
      ajouter(solution(q, rep))
    }
  })
}
// Détacher 毎朝 de 家 pour éviter la lecture まいちょうか.
prises['毎朝家を出ます。'] = '毎朝、家を出ます。'
prises['毎朝駅を出ます。'] = '毎朝、駅を出ます。'
console.log(JSON.stringify(prises))
"""
SORTIE = CONTENU / "sons-journee.json"


def fabriquer(texte):
    voix = VOIX["F"]
    req = json.loads(appeler("/audio_query", text=texte, speaker=voix))
    req["speedScale"] = .76
    print(texte, req["kana"], flush=True)
    wav = appeler("/synthesis", json.dumps(req).encode(), speaker=voix)
    mp3 = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", "-", "-ar", "24000",
                                   "-b:a", "48k", "-f", "mp3", "-"], input=wav)
    return base64.b64encode(mp3).decode()


if __name__ == "__main__":
    textes = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", SOURCE], cwd=CONTENU.parents[1]))
    sons = json.loads(SORTIE.read_text()) if SORTIE.exists() else {}
    for cle, texte in textes.items():
        if cle not in sons:
            sons[cle] = fabriquer(texte)
    SORTIE.write_text(json.dumps({k: sons[k] for k in textes}, ensure_ascii=False, separators=(",", ":")) + "\n")
