"""Assemble les ateliers guidés et leur lexique à partir des sources éditoriales, après lecons_grammaire.py.

Usage : python3 -I contenu/ateliers.py
Chaque niveau a ses fichiers, nommés chapitres-n5.txt, chapitres-n4.txt, etc. Voir site/src/logique/parcours/README.md.
Les lectures du japonais cité dans les consignes et les explications viennent de lectures.py.
"""
import json
import re
import sys
from collections import defaultdict
from itertools import permutations
from pathlib import Path

ICI = Path(__file__).resolve().parent
SITE = ICI.parent / 'site'
SORTIE = SITE / 'src/logique/parcours/ateliers.json'
sys.path.insert(0, str(ICI))
from questions import aider_francais, lire_dans  # noqa: E402

# Écrits à la main dans le site : g5-1 est « Ma journée », les deux autres sont les pilotes N4.
A_PART = {'g5-1', 'g4-1', 'g4-21'}


def lignes(nom, niveau, largeur, plusieurs=False):
    resultat = defaultdict(list) if plusieurs else {}
    for ligne in (ICI / f'{nom}-n{niveau}.txt').read_text().splitlines():
        if not ligne or ligne.startswith('#'):
            continue
        cle, *valeurs = ligne.split('|')
        if len(valeurs) not in (largeur if isinstance(largeur, tuple) else (largeur,)) or (cle in resultat and not plusieurs):
            raise ValueError(f'{nom}-n{niveau} : {ligne}')
        if plusieurs:
            resultat[cle].append(valeurs)
        else:
            resultat[cle] = valeurs
    return resultat


CORRIGES = ['clavier', 'reprise', 'mini-test', 'ordre', 'finale', *(f'{q} {c}' for q in ('piège', 'situation') for c in ('juste', 'faux', 'autre'))]
# « Je suis étudiant. » 学生 est un nom : … Ou, quand le choix ne veut rien dire : Cette phrase ne se dit pas. ます finit…
CHOIX_EXPLIQUE = re.compile(r'(?:«\s[^»]+\s»|(?:Cette phrase|Cette forme|Ce mot) [^«».]+\.) (.{30,})')


def lire_corriges(niveau):
    """Pourquoi chaque réponse va ou non, règle par règle. Une explication trop courte n'apprend rien : elle est refusée."""
    resultat = {}
    for bloc in (ICI / f'corriges-n{niveau}.txt').read_text().split('\n* ')[1:]:
        ident, *suite = bloc.strip().splitlines()
        champs = dict(l.split(' : ', 1) for l in suite)
        if ident in resultat or list(champs) != CORRIGES or len(champs) != len(suite):
            raise ValueError(f'corriges-n{niveau} : {ident}')
        for cle, texte in champs.items():
            if not (CHOIX_EXPLIQUE.fullmatch(texte) if ' ' in cle else len(texte) >= 60):
                raise ValueError(f'corriges-n{niveau}, {ident}, {cle} : explication trop courte ou sans traduction')
        resultat[ident] = champs
    return resultat


def nu(s):
    return re.sub(r'｛(.*?)\|.*?｝', r'\1', s).replace(' ', '')


def meme(s):
    """La phrase sans ponctuation ni crochets, pour repérer une question déjà lue ailleurs."""
    return re.sub(r'[、。\[\]]', '', nu(s))


def ordres_de(texte, tuiles):
    """Les autres ordres justes. « * » : les groupes avant le dernier se déplacent librement."""
    if texte != '*':
        return texte.split(';')
    *groupes, fin = tuiles
    return [''.join(p) + fin for p in permutations(groupes) if list(p) != groupes]


def assembler(lire):
    cours = json.loads((SITE / 'public/contenu/lecons-grammaire.json').read_text())
    return [c for niveau in (5, 4) for c in assembler_niveau(niveau, cours, lire)]


def assembler_niveau(niveau, cours, lire):
    aider = lambda s: aider_francais(s, lire)
    chapitres = lignes('chapitres', niveau, (4, 5))
    ateliers = lignes('ateliers', niveau, 8)
    reprises = lignes('reprises', niveau, 5)
    modeles = lignes('modeles', niveau, 3, plusieurs=True)
    # Facultatifs : ils prennent la place des exemples de la fiche.
    remplacants = lignes('exemples', niveau, 3, plusieurs=True) if (ICI / f'exemples-n{niveau}.txt').exists() else {}
    contrastes = lignes('contrastes', niveau, 3)
    nuances = lignes('nuances', niveau, 2)
    finales = lignes('finales', niveau, 3)
    corriges = lire_corriges(niveau)
    intrus = lignes('intrus', niveau, 2)
    ecoutes = lignes('ateliers-ecoute', niveau, 6)
    mots = lignes('lexique', niveau, 2)

    def clavier(base, demande, phrase, lectures, pourquoi):
        verbe, _, avec = base.partition('+')
        consigne = f'Utilise {base}.' if base.startswith('un ') else f'Complète {base}.' if base.startswith('avec ') else f'Complète à partir de *{verbe}*{" " + avec if avec else ""}.'
        if re.search(r'(?:ます|ました|ません|ませんか|ましょう|です|ですか|でした)\]', phrase):
            consigne += ' Termine à la forme polie.'
        kana, *autres = lectures.split('/')
        return dict(consigne=aider(consigne), demande=demande, phrase=phrase, kana=kana, autres=autres, pourquoi=pourquoi)

    def construction(tuiles, fr, pourquoi, autres):
        return dict(mots=tuiles, fr=fr, pourquoi=pourquoi, autres=[a + '。' for a in autres if a])

    resultat = []
    for l in cours['lecons']:
        if l['niveau'] != niveau or l['id'] in A_PART:
            continue
        phrases = [nu(d['jp']) for d in l['dialogue']]
        unites = []
        for ident in l['regles']:
            r = cours['regles'][ident]
            titre, *saisie, groupes, fr, ordres = ateliers.pop(ident)
            *bis, intention = reprises.pop(ident)
            preuve, question, *choix, indice = ecoutes.pop(ident)
            fin, objectif, ordres_fin = finales.pop(ident)
            situation, juste, faux = map(aider, contrastes.pop(ident))
            corrige = {cle: aider(texte) for cle, texte in corriges.pop(ident).items()}
            comparaisons = []
            for nom, ce_qu_on_veut, bon, mauvais, autre in zip(('piège', 'situation'), (intention, situation), (r['piege']['juste'], juste), (r['piege']['faux'], faux), map(aider, nuances.pop(ident))):
                if meme(autre) in {meme(bon), meme(mauvais)}:
                    raise ValueError('Troisième choix en double : ' + ident)
                comparaisons.append(dict(intention=ce_qu_on_veut, choix=[bon, mauvais, autre], raisons=[corrige[f'{nom} {c}'] for c in ('juste', 'faux', 'autre')]))
            ordre = r['ordre']
            constructions = dict(
                test=construction(groupes.split(), fr, corrige['mini-test'], ordres_de(ordres, groupes.split())),
                reprise=construction(list(map(nu, ordre['morceaux'])), ordre['fr'], corrige['ordre'], [''.join(map(nu, a)) for a in ordre['autres']]),
                finale=construction(fin.split(), objectif, corrige['finale'], ordres_de(ordres_fin, fin.split())))
            if ident in intrus:
                mot, pourquoi_pas = intrus.pop(ident)
                if mot in constructions['finale']['mots']:
                    raise ValueError('Morceau en trop déjà dans la phrase : ' + ident)
                constructions['finale']['intrus'] = dict(mot=mot, pourquoi=aider(pourquoi_pas))
            # Une phrase demandée au mini-test ne doit se lire ni dans les exemples ni au clavier de la séance.
            tests = [constructions['test'], constructions['reprise']]
            demandees = [r['piege']['juste'], juste] + [p for c in tests for p in [''.join(c['mots']), *c['autres']]]
            deja = {meme(p) for p in demandees}
            if deja & {meme(saisie[2]), meme(bis[2])} or len({meme(p) for p in demandees}) < len(demandees):
                raise ValueError('Mini-test recopié : ' + ident)
            premiers = [dict(jp=jp, fr=f, explication=aider(e)) for jp, f, e in modeles.pop(ident)]
            exemples = [dict(jp=nu(e['jp']).replace('→', '、'), fr=e['fr'], explication=e['schema']) for e in r['construire']]
            if ident in remplacants:
                exemples = [dict(jp=jp, fr=f, explication=aider(e)) for jp, f, e in remplacants.pop(ident)]
            exemples = [e for e in exemples if meme(e['jp']) not in deja and e['jp'] not in {p['jp'] for p in premiers}]
            if not exemples and len(premiers) > 2:
                exemples = [premiers.pop()]
            # En N5, les phrases sont courtes : un exemple contenu dans une bonne réponse suffirait à la trouver.
            if niveau == 5:
                bonnes = [meme(x) for x in (r['dire']['choix'][0], r['piege']['juste'], juste)]
                exemples = [e for e in exemples if not any(meme(e['jp']) in b or b in meme(e['jp']) for b in bonnes)]
            if len(premiers) < 2 or not exemples or deja & {meme(p['jp']) for p in premiers}:
                raise ValueError('Exemples à revoir : ' + ident)
            phrases.extend(e['jp'] for e in premiers + exemples)
            for ex in [saisie, bis]:
                phrases.append(ex[2].replace('[', '').replace(']', ''))
            for c in constructions.values():
                phrases.extend(c['mots'] + [''.join(c['mots'])] + c['autres'] + ([c['intrus']['mot']] if 'intrus' in c else []))
            unites.append(dict(id=ident, titre=titre, saisie=clavier(*saisie, corrige['clavier']), bis=clavier(*bis, corrige['reprise']),
                               modeles=premiers, exemples=exemples, quand=r['quand'], nuance=r['nuance'],
                               dire=r['dire'], comparaisons=comparaisons,
                               preuve=int(preuve)-1, question=question, choix=choix, indice=aider(indice),
                               constructions=constructions))
        # Les tuiles sont lues morceau par morceau avec le lexique de la leçon.
        # « g5-8:から » : ce mot a un autre sens dans ce seul chapitre.
        ici = {m: v for m, v in mots.items() if ':' not in m} | {m.split(':')[1]: v for m, v in mots.items() if m.startswith(l['id'] + ':')}
        lexique = {m: v for m, v in ici.items() if any(m in s for s in phrases)}
        objectif, *onglets = chapitres.pop(l['id'])
        resultat.append(dict(objectif=objectif, onglets=onglets, id=l['id'], titre=l['titre'], situation=l['situation'],
                             unites=unites, lexique=lexique))
    if chapitres or ateliers or reprises or ecoutes or modeles or contrastes or nuances or finales or corriges or intrus or remplacants:
        raise ValueError('Règles sans leçon')
    return resultat


if __name__ == '__main__':
    lire = lire_dans(json.loads((ICI / 'lectures.json').read_text(encoding='utf-8')))
    SORTIE.write_text(json.dumps(assembler(lire), ensure_ascii=False, separators=(',', ':')) + '\n')
