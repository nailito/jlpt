"""Prépare les livrets d'exemple officiels du JLPT (2012 et 2018) pour un usage personnel.

    uv run --with pdfplumber --with pillow python contenu/livrets.py

Tout reste dans prive/, jamais publié : prive/livrets/sources reçoit les fichiers officiels, prive/livrets/paquets
un fichier par livret, à ajouter dans son compte depuis le site (#/examen/livrets).
Ce fichier-ci ne contient aucun sujet : seulement les numéros des questions de chaque page.
Demande curl, ffmpeg et pdftoppm.
"""
import io
import json
import logging
import re
import struct
import subprocess
import sys
import time
from pathlib import Path

import pdfplumber
from PIL import Image

logging.disable(logging.ERROR)
RACINE = Path(__file__).resolve().parent.parent
PRIVE = RACINE / 'prive/livrets'
SOURCES, PAQUETS = PRIVE / 'sources', PRIVE / 'paquets'
SITE = 'https://www.jlpt.jp/samples'
LARGEUR = 1400  # pixels, pour une page entière

# Nombre de questions par exercice, comme dans site/src/logique/livrets.ts.
NOMBRES = {
    '2012-n5': [[10, 8, 10, 5], [16, 5, 5, 3, 2, 1], [7, 6, 5, 6]],
    '2018-n5': [[12, 8, 10, 5], [16, 5, 5, 3, 2, 1], [7, 6, 5, 6]],
    '2012-n4': [[9, 6, 9, 5, 5], [15, 5, 5, 4, 4, 2], [8, 7, 5, 8]],
    '2018-n4': [[9, 6, 10, 5, 5], [15, 5, 5, 4, 4, 2], [8, 7, 5, 8]],
    '2012-n3': [[8, 6, 9, 5, 5], [13, 5, 5, 4, 6, 4, 2], [6, 6, 3, 4, 8]],
    '2018-n3': [[8, 6, 11, 5, 5], [13, 5, 5, 4, 6, 4, 2], [6, 6, 3, 4, 9]],
}
# Dernière question de chaque page, à partir de la troisième (la première de la lecture).
# « t » : page de texte ou de document, sans question à elle. « x » : page vide, retirée.
PAGES = {
    '2012-n5': ('6 10 16 18 24 28 30 33', '5 12 16 17 21 t 26', '27 28 29 x 30 31 32 t', 't 2 4 6 7 t 9 11 13 t 15 17 18 24'),
    '2018-n5': ('6 12 18 20 26 30 32 35', '6 13 16 17 21 t 26', '27 28 29 x t 31 32 t', 't 2 4 6 7 t 9 11 13 t 15 17 18 24'),
    '2012-n4': ('8 9 15 22 24 27 29 32 34', '6 13 15 17 20 t 25', '26 27 28 29 31 33 35 t', 't 2 4 6 8 t 10 12 14 15 t 17 19 20 28'),
    '2018-n4': ('7 9 15 22 25 28 30 33 35', '7 14 15 18 20 t 25', '26 27 28 29 t 33 35 t', 't 1 3 4 6 8 t 10 12 14 15 t 17 19 20 28'),
    '2012-n3': ('8 14 23 28 33', '7 13 16 18 x t 23', '24 25 26 27 29 30 32 33 34 37 39 t', 't 2 4 6 t 8 10 12 15 t 17 19 27'),
    '2018-n3': ('8 14 25 30 35', '7 12 13 16 18 t 23', '24 25 26 27 29 30 33 x 34 37 39 t', 't 1 3 5 6 t 8 10 12 15 t 17 19 28'),
}


def curl(url: str, sortie: Path) -> bool:
    return subprocess.run(['curl', '-sfL', '-m', '240', '-o', sortie, url]).returncode == 0


def telecharger(annee: str, niveau: str, exercices: int) -> None:
    """Les PDF du site officiel. Le son de sa copie sur archive.org quand le site ne le donne pas."""
    dossier = SOURCES / annee
    dossier.mkdir(parents=True, exist_ok=True)
    essai = SOURCES / 'essai.tmp'
    noms = [(f'{niveau}{x}.pdf', 'pdf', b'%PDF') for x in ('V', 'G', 'R', 'L', 'answer', 'script')]
    noms += [(f'{niveau}Q{i + 1}.mp3', 'mp3', b'') for i in range(exercices)]
    for nom, genre, debut in noms:
        cible = dossier / nom
        if cible.exists():
            continue
        url = f'{SITE}/sample{annee}/{genre}/{nom}'
        for adresse in (url, *[f'https://web.archive.org/web/2022id_/{url}'] * 3):
            if curl(adresse, essai) and essai.stat().st_size > 20_000 and essai.read_bytes()[:4].startswith(debut) and b'<html' not in essai.read_bytes()[:400].lower():
                essai.replace(cible)
                break
            time.sleep(4)
        else:
            sys.exit(f'Introuvable : {url}')


def texte_pdf(fichier: Path, mini: float) -> list[list[tuple[float, str]]]:
    """Lignes de chaque page, sans les lectures imprimées en petit au-dessus des kanji."""
    pages = []
    with pdfplumber.open(fichier) as pdf:
        for page in pdf.pages:
            lignes: list[list[dict]] = []
            for c in sorted((c for c in page.chars if c['size'] > mini and c['text'].strip() and 0 <= c['x0'] <= page.width), key=lambda c: c['bottom']):
                if lignes and abs(lignes[-1][0]['bottom'] - c['bottom']) < 4:
                    lignes[-1].append(c)
                else:
                    lignes.append([c])
            pages.append([(min(c['x0'] for c in l), ''.join(c['text'] for c in sorted(l, key=lambda c: c['x0']))) for l in lignes])
    return pages


def corriges(annee: str, niveau: str) -> list[list[list[int]]]:
    """Bonnes réponses, par épreuve et par exercice."""
    texte = subprocess.run(['pdftotext', '-layout', SOURCES / annee / f'{niveau}answer.pdf', '-'], capture_output=True, text=True, check=True).stdout
    texte = texte.translate(str.maketrans('０１２３４５６７８９', '0123456789'))
    epreuves: list[list[list[int]]] = []
    numeros: list[int] | None = None
    for ligne in texte.splitlines():
        if '●' in ligne:
            epreuves.append([])
            continue
        if not epreuves:
            continue
        titre = re.search(r'問題\s*(\d)\s+(.*)', ligne)
        if titre:
            assert int(titre[1]) == len(epreuves[-1]) + 1, ligne
            epreuves[-1].append([])
        nombres = re.fullmatch(r'\s*(例\s+)?((?:\d+\s*)+)', titre[2] if titre else ligne)
        if not nombres:
            continue
        valeurs = [int(x) for x in nombres[2].split()]
        if titre or numeros is None:
            # Un numéro de page seul au bas de la feuille n'est pas une ligne de numéros.
            numeros, exemple = (valeurs, bool(nombres[1])) if titre or len(valeurs) > 1 else (None, False)
            continue
        valeurs = valeurs[1:] if exemple else valeurs
        assert len(valeurs) == len(numeros), ligne
        epreuves[-1][-1] += valeurs
        numeros = None
    return epreuves


def images(annee: str, niveau: str, epreuve: str, plan: str) -> list[bytes | None]:
    """Pages d'un PDF, sans les marges, en niveaux de gris."""
    sortie = SOURCES / 'pages'
    sortie.mkdir(exist_ok=True)
    base = sortie / f'{annee}-{niveau}{epreuve}'
    subprocess.run(['pdftoppm', '-gray', '-scale-to-x', str(LARGEUR), '-scale-to-y', '-1', '-png', SOURCES / annee / f'{niveau}{epreuve}.pdf', base], check=True, stderr=subprocess.DEVNULL)
    fichiers = sorted(sortie.glob(f'{base.name}-*.png'))[0 if epreuve == 'R' else 2:]
    assert len(fichiers) == len(plan.split()), (annee, niveau, epreuve, len(fichiers))
    pages = []
    for f in fichiers:
        im = Image.open(f).convert('L')
        l, h = im.size
        # Hors du cadre : le titre courant, l'onglet gris du bord et le numéro de page.
        cadre = (round(l * .062), round(h * .038), round(l * .938), round(h * .945))
        im = im.crop(cadre).point(lambda v: 255 if v > 232 else v // 17 * 17)
        pages.append((im, im.point(lambda v: 255 if v < 200 else 0).getbbox()))
    res: list[bytes | None] = []
    for i, ((im, boite), genre) in enumerate(zip(pages, plan.split())):
        if genre == 'x':
            res.append(None)
            continue
        # Même largeur pour toutes les pages de gauche, et pour toutes celles de droite : le texte garde sa taille.
        soeurs = [b for j, (_, b) in enumerate(pages) if j % 2 == i % 2 and plan.split()[j] != 'x']
        x0, x1 = min(b[0] for b in soeurs), max(b[2] for b in soeurs)
        im = im.crop((max(0, x0 - 16), max(0, boite[1] - 16), min(im.width, x1 + 16), min(im.height, boite[3] + 16)))
        tampon = io.BytesIO()
        im.save(tampon, 'WEBP', lossless=True, quality=90, method=6)
        res.append(tampon.getvalue())
    return res


def silences(fichier: Path) -> list[tuple[float, float]]:
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', fichier, '-af', 'silencedetect=noise=-45dB:d=2.5', '-f', 'null', '-'], capture_output=True, text=True)
    return [(float(a), float(b)) for a, b in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', r.stderr)]


def duree(fichier: Path) -> float:
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fichier], capture_output=True, text=True, check=True).stdout)


def passages(fichier: Path, nombre: int) -> list[tuple[float, float]]:
    """Début et fin de chaque question : un silence de durée fixe, 8, 10 ou 12 secondes, laisse le temps de répondre."""
    s = silences(fichier)
    choix = [[(fin - d, fin) for fin, d in s if abs(d - t) < .35] for t in (8.1, 10.1, 12.1)]
    fins = next((c for c in choix if len(c) == nombre), None)
    assert fins, (fichier.name, nombre, [len(c) for c in choix])
    # « では、始めます » est entre deux courts silences, avant l'exemple puis avant la première question.
    courts = [(fin, d) for fin, d in s if d < 4 and fin < fins[0][0]]
    paires = [b[0] for a, b in zip(courts, courts[1:]) if b[0] - a[0] < 6.5]
    depart = next(p for p in paires if p > paires[0] + 30)
    debuts = [depart, *[f[1] for f in fins[:-1]]]
    return [(d, f[0]) for d, f in zip(debuts, fins)]


VOIX = re.compile(r'([ＭＦMF])([１２12]?)[：:](.*)')
CHIFFRES = str.maketrans('０１２３４５６７８９', '0123456789')


def dialogues(annee: str, niveau: str, nombres: list[int]) -> list[list[list[str]]]:
    """Texte de chaque question : des couples [voix, phrase]. Voix : N, F, M, F1…"""
    res: list[list[list[str]]] = []
    exercice, actuel = 0, None
    marge = 0.0
    for page in texte_pdf(SOURCES / annee / f'{niveau}script.pdf', 7.5):
        for x, ligne in page:
            net = ligne.translate(CHIFFRES)
            # Titre courant, parfois imprimé en double.
            if re.search('聴解.*スク?', ligne) and len(set(ligne)) < 12:
                continue
            if re.fullmatch(r'問題\d', net) or re.fullmatch(r'もんだい\d', net):
                exercice, actuel, marge = int(net[-1]), None, x
                continue
            if net == '例' or not exercice:
                actuel = None
                continue
            m = re.fullmatch(r'(\d)番', net)
            if m:
                attendu = len(res) - sum(nombres[:exercice - 1]) + 1
                assert int(m[1]) == attendu, (annee, niveau, exercice, net, attendu)
                actuel = []
                res.append(actuel)
                continue
            # Les numéros de page sont hors du cadre du texte.
            if actuel is None or x < marge - 12 or re.fullmatch(r'\d{1,4}', net):
                continue
            v = VOIX.fullmatch(ligne)
            choix = re.fullmatch(r'([1-4])．?(\D.*)', net)
            if v:
                actuel.append([{'Ｍ': 'M', 'Ｆ': 'F'}.get(v[1], v[1]) + v[2].translate(CHIFFRES), v[3]])
            elif choix and len(actuel) and not (actuel[-1][0] != 'N' and x > marge + 12):
                actuel.append(['N', f'{choix[1]}. {choix[2]}'])
            elif actuel and (x > marge + 12 or actuel[-1][1][-1] not in '。？?！」'):
                actuel[-1][1] += ligne
            else:
                actuel.append(['N', ligne])
    assert len(res) == sum(nombres), (annee, niveau, len(res), nombres)
    # « １．…２．…３．… » : une ligne par choix.
    return [[[q, re.sub(r'^([1-4])．', r'\1. ', m)] for q, t in d for m in re.split(r'(?=[1-3]．)', re.sub(r'[１-３](?=．)', lambda c: c[0].translate(CHIFFRES), t)) if m] for d in res]


def preparer(nom: str) -> None:
    annee, niveau = nom.split('-n')[0], 'N' + nom[-1]
    nombres = NOMBRES[nom]
    telecharger(annee, niveau, len(nombres[2]))
    justes = corriges(annee, niveau)
    assert [[len(e) for e in x] for x in justes] == nombres, (nom, [[len(e) for e in x] for x in justes])
    fichiers: list[tuple[str, bytes]] = []
    epreuves = {}
    v, g, r, son = PAGES[nom]
    for cle, parties, attendus, reponses in (('vocabulaire', (('V', v),), nombres[0], justes[0]), ('grammaire', (('G', g), ('R', r)), nombres[1], justes[1]), ('ecoute', (('L', son),), nombres[2], justes[2])):
        pages, derniere = [], 0
        for lettre, plan in parties:
            for image, genre in zip(images(annee, niveau, lettre, plan), plan.split()):
                if image is None:
                    continue
                questions = [] if genre == 't' else [derniere + 1, int(genre)]
                derniere = derniere if genre == 't' else int(genre)
                pages.append({'image': len(fichiers), 'questions': questions})
                fichiers.append(('image/webp', image))
        assert derniere == sum(attendus), (nom, cle, derniere)
        # Un texte à trous est avant ses questions, un document à lire après les siennes.
        if cle == 'grammaire':
            for i, p in enumerate(pages):
                if not p['questions']:
                    voisine = pages[i + 1] if i + 1 < len(pages) else pages[i - 1]
                    p['avec'] = voisine['questions']
        epreuves[cle] = {'pages': pages, 'reponses': [x for e in reponses for x in e]}
    # Tout le son bout à bout, dans l'ordre de l'épreuve.
    pistes = []
    for i in range(len(nombres[2])):
        # Décodé d'abord : la durée annoncée par un MP3 peut se tromper de plusieurs secondes.
        pistes.append(SOURCES / f'piste{i + 1}.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SOURCES / annee / f'{niveau}Q{i + 1}.mp3', '-ac', '1', '-ar', '24000', pistes[-1]], check=True)
    ensemble = SOURCES / 'son.mp3'
    entrees = [x for p in pistes for x in ('-i', str(p))]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *entrees, '-filter_complex', f'concat=n={len(pistes)}:v=0:a=1[a]', '-map', '[a]', '-b:a', '48k', '-write_xing', '0', '-map_metadata', '-1', str(ensemble)], check=True)
    decalage, temps = 0.0, []
    for p, n in zip(pistes, nombres[2]):
        temps += [[round(decalage + a, 1), round(decalage + b, 1)] for a, b in passages(p, n)]
        decalage += duree(p)
    assert abs(duree(ensemble) - decalage) < .5, (nom, duree(ensemble), decalage)
    epreuves['ecoute'] |= {'son': len(fichiers), 'duree': round(duree(ensemble), 1), 'temps': temps, 'dialogues': dialogues(annee, niveau, nombres[2])}
    fichiers.append(('audio/mpeg', ensemble.read_bytes()))

    tete = json.dumps({'format': 'jlpt-livret', 'version': 1, 'nom': nom, 'epreuves': epreuves, 'fichiers': [[t, len(b)] for t, b in fichiers]}, ensure_ascii=False).encode()
    PAQUETS.mkdir(exist_ok=True)
    cible = PAQUETS / f'{nom}.livret'
    cible.write_bytes(b'JLPT' + struct.pack('>I', len(tete)) + tete + b''.join(b for _, b in fichiers))
    print(f'{cible.name} : {cible.stat().st_size / 1e6:.1f} Mo, {len(fichiers) - 1} pages, {decalage / 60:.0f} min de son')


if __name__ == '__main__':
    for nom in sys.argv[1:] or NOMBRES:
        preparer(nom)
