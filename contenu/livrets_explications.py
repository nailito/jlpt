"""Ajoute aux livrets officiels préparés les explications de chaque question.

    uv run --with sudachipy --with sudachidict_core python contenu/livrets_explications.py 2018-n5

Entrée : prive/livrets/explications/<nom>.txt et site/public/livrets/<nom>.livret. Sortie : le même paquet, avec ses explications.
La forme du fichier est décrite dans ses premières lignes. L'outil refuse un fichier incomplet, ou une réponse qui n'est pas celle du corrigé.
Après avoir relancé livrets.py, relancer cet outil : le paquet est refait sans explications.
"""
import json
import os
import re
import struct
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from livrets_forme import NOMBRES  # noqa: E402

PRIVE = Path(os.environ.get('JLPT_PRIVE', ICI.parent / 'prive')) / 'livrets'
PAQUETS = ICI.parent / 'site/public/livrets'
EPREUVES = {'v': 'vocabulaire', 'g': 'grammaire', 'e': 'ecoute'}
PLACES = ['En première place', 'En deuxième place', 'En troisième place', 'En quatrième place']
KANJI = re.compile('[㐀-鿿々]')


def lire_paquet(nom):
    b = (PAQUETS / f'{nom}.livret').read_bytes()
    taille = struct.unpack('>I', b[4:8])[0]
    return json.loads(b[8:8 + taille]), b[8 + taille:]


def lire_texte(nom):
    """Les blocs du fichier : [(titre, lignes)]."""
    blocs = []
    for ligne in (PRIVE / f'explications/{nom}.txt').read_text(encoding='utf-8').splitlines():
        if ligne.startswith('['):
            titre, suite = re.fullmatch(r'\[(.+?)\]\s*(.*)', ligne).groups()
            blocs.append((titre, suite, []))
        elif ligne.strip() and not ligne.startswith('#'):
            blocs[-1][2].append(ligne.rstrip())
    return blocs


def typographie(t):
    return t.replace("'", '’')


def annoter(jp, niveau, lectures):
    """Les lectures au-dessus des kanji. Le bloc [lectures] du fichier passe avant celles de l'outil."""
    from lectures import au_dessus
    if not lectures:
        return au_dessus(jp, niveau)
    morceaux = re.split('(' + '|'.join(map(re.escape, sorted(lectures, key=len, reverse=True))) + ')', jp)
    return ''.join(lectures.get(m) or (au_dessus(m, niveau) if m else '') for m in morceaux)


def main(nom):
    tete, reste = lire_paquet(nom)
    niveau = int(nom[-1])
    public = ICI.parent / 'site/public/contenu'
    liens = {'mot:' + m['id'] for m in json.loads((public / 'mots.json').read_text())} | {'gram:' + g['id'] for g in json.loads((public / 'grammaire.json').read_text())}
    erreurs, textes, questions, lectures = [], {}, {}, {}
    for titre, suite, lignes in lire_texte(nom):
        if titre == 'lectures':
            for l in lignes:
                mot, lue = l.split(' ')
                lectures[mot] = lue if '｛' in lue else f'｛{mot}|{lue}｝'
            continue
        if titre.startswith('texte '):
            de, _, a = titre[7:].partition('-')
            for n in range(int(de), int(a or de) + 1):
                textes[f'g{n}'] = [typographie(l) for l in lignes]
            continue
        if titre in questions:
            erreurs.append(f'{titre} : en double')
        questions[titre] = (suite, lignes)

    sortie = {}
    for lettre, epreuve in EPREUVES.items():
        contenu = tete['epreuves'][epreuve]
        exercices = [i for i, n in enumerate(NOMBRES[nom][list(EPREUVES).index(lettre)]) for _ in range(n)]
        sortie[epreuve] = []
        for i, bonne in enumerate(contenu['reponses']):
            cle, entendus = f'{lettre}{i + 1}', False
            if cle not in questions:
                erreurs.append(f'{cle} : absente')
                continue
            lien, lignes = questions.pop(cle)
            q, juste, ordre, dialogue = {'choix': [], 'raisons': [], 'explication': []}, None, None, []
            for l in lignes:
                if m := re.fullmatch(r'(\* )?(\d)(?: (.*?))?(?: ?:: (.+))?', l):
                    if int(m[2]) != len(q['choix']) + 1:
                        erreurs.append(f'{cle} : choix {m[2]} mal placé')
                    if m[1]:
                        juste = int(m[2])
                    if m[1] and m[4]:
                        erreurs.append(f'{cle} : une raison sur la bonne réponse')
                    q['choix'].append(m[3] or '')
                    q['raisons'].append(typographie(m[4] or ''))
                elif l.startswith('ordre '):
                    ordre = [int(x) for x in l.split()[1:]]
                elif m := re.fullmatch(r'([=>?!d]) (.+)', l):
                    t = typographie(m[2])
                    if m[1] == 'd':
                        dialogue.append(t)
                    elif m[1] in '=>':
                        q['explication'].append(t)
                    else:
                        q['question' if m[1] == '?' else 'reponse'] = t
                else:
                    erreurs.append(f'{cle} : ligne inconnue « {l} »')
            if juste != bonne:
                erreurs.append(f'{cle} : réponse {juste}, le corrigé dit {bonne}')
            if ordre:
                if sorted(ordre) != [1, 2, 3, 4]:
                    erreurs.append(f'{cle} : ordre incomplet')
                q['raisons'] = ['' if n == bonne else PLACES[ordre.index(n)] for n in range(1, 5)]
            if not q['explication']:
                erreurs.append(f'{cle} : pas d’explication')
            if any(not r for n, r in enumerate(q['raisons'], 1) if n != bonne):
                erreurs.append(f'{cle} : une raison manque')
            if lien:
                q['lien'] = lien
                if lien not in liens:
                    erreurs.append(f'{cle} : lien inconnu {lien}')
            if lettre == 'e':
                dits = contenu['dialogues'][i]
                if len(dits) != len(dialogue):
                    erreurs.append(f'{cle} : {len(dialogue)} lignes traduites pour {len(dits)}')
                q['dialogue'] = [[voix, annoter(jp, niveau, lectures), fr] for (voix, jp), fr in zip(dits, dialogue)]
                dites = [l for l in q['dialogue'] if re.match(r'\d\. ', l[1])]
                # Choix entendus : leur texte et leur traduction viennent du dialogue.
                entendus = not any(q['choix'])
                if entendus:
                    q['choix'] = [re.sub(r'^\d\. ', '', l[1]) for l in dites]
            nombre = 3 if lettre == 'e' and exercices[i] >= len(NOMBRES[nom][2]) - 2 else 4
            if len(q['choix']) != nombre or not all(q['choix']) or len(set(q['choix'])) != nombre:
                erreurs.append(f'{cle} : {nombre} choix différents attendus, {q["choix"]}')
            if cle in textes:
                q['texte'] = textes.pop(cle)
            # Les deux premiers exercices portent sur les kanji eux-mêmes : la lecture y est donnée autrement.
            if not (lettre == 'v' and exercices[i] < 2):
                # Les choix entendus ont déjà les lectures de leur niveau : au N4, les kanji les plus simples restent nus.
                for t in [*([] if entendus else q['choix']), *q['raisons'], *q['explication']]:
                    if KANJI.search(re.sub('｛.+?｝', '', t)):
                        erreurs.append(f'{cle} : kanji sans lecture dans « {t} »')
            q['explication'] = '\n'.join(q['explication'])
            sortie[epreuve].append(q)
    erreurs += [f'{x} : pas dans le livret' for x in [*questions, *textes]]
    if erreurs:
        sys.exit('\n'.join(erreurs))
    tete['explications'] = sortie
    t = json.dumps(tete, ensure_ascii=False).encode()
    cible = PAQUETS / f'{nom}.livret'
    essai = cible.with_suffix('.tmp')
    essai.write_bytes(b'JLPT' + struct.pack('>I', len(t)) + t + reste)
    essai.replace(cible)
    print(f'{nom} : {sum(len(l) for l in sortie.values())} questions expliquées')


if __name__ == '__main__':
    for nom in sys.argv[1:]:
        main(nom)
