"""Banques audio chargées par leçon. Démarrer VOICEVOX Nemo (voir audio.py),
puis lancer python3 -I contenu/sons_parcours.py. Réécouter les prises ambiguës.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audio import CONTENU, LECTURES
from sons_journee import fabriquer

SOURCE = """
import { champs, solution } from './src/logique/journee.ts'
import { aParcours, parcoursPour } from './src/logique/parcours/moteur.ts'
import { groupes } from './src/logique/parcours/groupes.ts'
import {readFileSync} from 'node:fs'
const ids = JSON.parse(readFileSync('public/contenu/lecons-grammaire.json')).lecons.map(l => l.id)
const prises = {}
for (const id of ids) {
  if (!aParcours(id) || id === 'g5-1') continue
  const {lexique, exemples, exercices} = parcoursPour(id)
  const sons = prises[id] = Object.fromEntries(Object.entries(lexique).map(([m,[lu]])=>[m,lu]))
  // La bulle d'une construction lit le groupe d'un trait. Une clé ne peut avoir
  // qu'une prononciation par leçon, même si plusieurs sens coexistent.
  for (const [expression, lecture] of groupes[id] ?? []) {
    if (sons[expression] && sons[expression] !== lecture) throw Error(id + ' : lectures différentes pour ' + expression)
    sons[expression] = lecture
  }
  const ajouter = jp => { for(const s of jp.split(/(?<=。)/)) if(s) sons[s] = s }
  for(const ex of Object.values(exemples).flat()) ajouter(ex.jp)
  for(const ex of exercices) for (const q of [ex.question, ex.reprise]) {
    if (!q) continue
    if(q.type === 'trous') {
      let combinaisons = [[]]
      for(const variantes of champs(q.phrase)) combinaisons = combinaisons.flatMap(r => variantes.map(v => [...r,v]))
      for(const r of combinaisons) ajouter(solution(q,r))
    } else {
      ajouter(solution(q))
      if(q.type === 'construire') q.variantes.forEach(ajouter)
    }
  }
}
console.log(JSON.stringify(prises))
"""
# Isolés en kana, ces groupes perdent le う final ou font lire は comme une
# particule (母に devient ワワニ). Les kanji lèvent l’ambiguïté pour Nemo.
LIRE_EN_KANJI = {
    "使う", "洗う", "八月", "母", "母に", "歯", "働か", "何という花", "上手に話したい",
    "母ほど", "母ほど早く起きません", "母しか来ませんでした", "母がいない間に",
}
DOSSIER = CONTENU / "sons-parcours"
INDEX = CONTENU / "sons-parcours.json"


def encoder(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"


def main():
    lecons = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", SOURCE], cwd=CONTENU.parents[1]))
    DOSSIER.mkdir(exist_ok=True)
    anciens = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    sons = {}
    for fichiers in anciens.values():
        for nom in fichiers:
            fichier = DOSSIER / nom
            if fichier.exists():
                # Le texte lu fait partie de la clé : 何 se lit なに ou なん selon la leçon.
                sons.update({(k, v[0]): v for k, v in json.loads(fichier.read_text()).items()})
    # Les mots isolés sont lus avec la lecture du lexique, y compris les particules.
    # Une même graphie peut se prononcer différemment dans deux leçons.
    communs = {}
    banques = {id_: {} for id_ in lecons}
    for id_, textes in lecons.items():
        for cle, lu in textes.items():
            texte = cle if cle in LIRE_EN_KANJI else lu
            if cle == lu:
                texte = texte.replace("来させ", "こさせ")
                texte = texte.replace("降りそう", "ふりそう").replace("雨が降りました", "雨がふりました")
                texte = texte.replace("十分しか", "じゅっぷんしか").replace("日本に来た", "にほんに来た")
                for suite in ["人", "料理", "で"]:
                    texte = texte.replace("日本" + suite, "にほん" + {"人": "じん", "料理": "りょうり"}.get(suite, suite))
                # Sans pause, Nemo coupe « たくさんに / ほんじん ».
                texte = texte.replace("たくさんにほんじん", "たくさん、にほんじん")
                for ecrit, prononce in LECTURES.items():
                    texte = texte.replace(ecrit, prononce)
                # N5 : sans pause ou en kanji, Nemo se trompe de découpe (« きのお、かで », « らいしゅうに、ほんえ »).
                for ecrit, prononce in {
                    "昨日家で": "昨日、家で", "来週にほんへ": "来週、にほんへ", "まで十分かかります": "まで10分かかります",
                    "来月二十歳": "来月、はたち", "二十歳": "はたち", "辛い料理": "からい料理", "今台所": "今、台所", "今料理": "今、料理", "暇なとき本": "暇なとき、本",
                    "子どものとき山": "子どものとき、山",
                }.items():
                    texte = texte.replace(ecrit, prononce)
            partage = sum(t.get(cle) == lu for t in lecons.values()) > 1 and all(t.get(cle, lu) == lu for t in lecons.values())
            banque = communs if partage else banques[id_]
            if cle not in banque:
                banque[cle] = sons.get((cle, texte)) or [texte, fabriquer(texte)]
    def enregistrer(nom, banque):
        contenu = encoder(banque).encode()
        fichier = nom + "-" + hashlib.sha256(contenu).hexdigest()[:12] + ".json"
        (DOSSIER / fichier).write_bytes(contenu)
        print(fichier, len(banque), "extraits")
        return fichier
    commun = [enregistrer("commun", communs)] if communs else []
    index = {id_: commun + [enregistrer(id_, b)] for id_, b in banques.items()}
    INDEX.write_text(encoder(index))
    for nom in {n for liste in anciens.values() for n in liste} - {n for liste in index.values() for n in liste}:
        if Path(nom).name == nom and nom.endswith(".json"):
            (DOSSIER / nom).unlink(missing_ok=True)


if __name__ == "__main__":
    main()
