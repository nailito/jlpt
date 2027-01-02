"""Associe les phrases de grammaire aux identifiants du lexique, sans données personnelles.

uv run --with sudachipy==0.7.0 --with sudachidict_core==20261015 python contenu/cartographier.py
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ICI = Path(__file__).resolve().parent
SITE = ICI.parent / 'site'
SORTIE = SITE / 'src' / 'donnees' / 'lexique-grammaire.json'
sys.path.insert(0, str(ICI))
from lexique_grammaire import Lexique  # noqa: E402


def sources():
    code = """
    import { phrasesGrammaire } from './scripts/phrases-grammaire.ts'
    console.log(JSON.stringify(phrasesGrammaire()))
    """
    brut = subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=SITE)
    mots = json.loads((SITE / 'public/contenu/mots.json').read_text(encoding='utf-8'))
    return json.loads(brut), mots


def compact(objet):
    return json.dumps(objet, ensure_ascii=False, separators=(',', ':'))


# Le découpage automatique hésite sur les kana et les auxiliaires. Ces fragments
# ont été relus en contexte dans les dialogues et exemples du parcours guidé.
# Fragment, mots à retirer, mots à ajouter. On conserve les autres mots trouvés.
LECTURES_EN_CONTEXTE = [
    ("かさです", "", "傘|かさ"),
    ("かさが", "", "傘|かさ"),
    ("かさは", "", "傘|かさ"),
    ("かさと", "", "傘|かさ"),
    ("かさを持", "", "傘|かさ"),
    ("かさはだれ", "", "誰|だれ"),
    ("どんな", "", "どんな|どんな"),
    ("かぎを返", "", "鍵|かぎ"),
    ("かぎがかけて", "掛ける|かける", "鍵|かぎ"),
    ("はしでご飯", "", "箸|はし"),
    ("おなかがすいて", "", "お腹|おなか 空く|すく"),
    ("かぜをひいた", "", "風邪|かぜ"),
    ("道が混んで", "", "込む|こむ"),
    ("電気もついた", "", "点く|つく"),
    ("お客さん", "", "客|きゃく"),
    ("飲まされ", "", "飲む|のむ"),
    ("歌わされ", "", "歌う|うたう"),
    ("をあげま", "上げる|あげる", "あげる|あげる"),
    ("そこで何を", "そこで|そこで", "そこ|そこ"),
    ("「さくら」というレストラン", "桜|さくら", ""),
    ("それなら", "それ|それ", ""),
    ("何を", "何|なん", ""),
    ("ええ？", "ええ|ええ", ""),
    ("時間", "", "時間|じかん"),
]


def ajuster(texte, trouves, guide):
    phrase = re.sub(r"｛([^|]+)\|[^｝]+｝", r"\1", texte)
    corrections = [
        ("かどうか", "どう|どう", ""),
        ("ていただけ", "いただく|いただく", ""),
        ("てもらえ", "もらう|もらう", ""),
        ("電話をかけ", "掛ける|かける", "かける|かける"),
    ]
    if guide:
        corrections.extend(LECTURES_EN_CONTEXTE)
    for fragment, retirer, ajouter in corrections:
        if fragment in phrase:
            trouves = [m for m in trouves if m != retirer]
            trouves.extend(m for m in ajouter.split() if m not in trouves)
    return trouves


def cartographier(phrases, mots):
    lexique = Lexique(mots)
    ids = {m['id'] for m in mots}

    def reperer(texte, guide=False):
        trouves = ajuster(texte, lexique.reperer(texte), guide)
        if len(set(trouves)) != len(trouves) or not ids.issuperset(trouves):
            raise ValueError(f'Identifiants inconnus ou en double dans {texte} : {trouves}')
        return trouves

    # Les rangs sont ceux du dialogue et des exemples affichés. Un tableau
    # vide indique une phrase analysée sans correspondance assez sûre.
    return {
        'revisions': {cle: reperer(t) for cle, t in phrases['revisions'].items()},
        'lecons': {cle: {partie: [reperer(t, cle.startswith(('g5-', 'g4-'))) for t in lignes] for partie, lignes in lecon.items()}
                   for cle, lecon in phrases['lecons'].items()},
        'ecrits': {cle: {nom: reperer(t) for nom, t in textes.items()}
                   for cle, textes in phrases['ecrits'].items()},
    }


def encoder(phrases, mots, index):
    # Une ligne par question, chapitre ou règle pour faciliter les relectures.
    catalogue = [[m['id'], m['ecriture'], m['lecture'], m['niveau'], bool(m.get('affixe'))] for m in mots]
    cle = compact([phrases, catalogue])
    empreinte = hashlib.sha256(cle.encode()).hexdigest()
    sections = [f'  "empreinte": "{empreinte}"']
    for nom, table in index.items():
        lignes = [f'    {compact(k)}: {compact(v)}' for k, v in table.items()]
        sections.append(f'  "{nom}": {{\n' + ',\n'.join(lignes) + '\n  }')
    return '{\n' + ',\n'.join(sections) + '\n}\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verifier', action='store_true', help='Comparer sans réécrire le fichier.')
    args = parser.parse_args()
    phrases, mots = sources()
    index = cartographier(phrases, mots)
    resultat = encoder(phrases, mots, index)
    if args.verifier:
        if not SORTIE.exists() or SORTIE.read_text(encoding='utf-8') != resultat:
            sys.exit('Cartographie à refaire avec contenu/cartographier.py')
    else:
        SORTIE.write_text(resultat, encoding='utf-8')
    print(f"{len(index['revisions'])} phrases de révision, {len(index['lecons'])} chapitres, "
          f"{len(index['ecrits'])} règles pour les exercices écrits.")


if __name__ == '__main__':
    main()
