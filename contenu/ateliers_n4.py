"""Assemble les ateliers guidés et leur lexique à partir des sources éditoriales."""
import json
import re
from pathlib import Path

ICI = Path(__file__).resolve().parent
SITE = ICI.parent / 'site'
SORTIE = SITE / 'src/logique/parcours/ateliers.json'


def lignes(nom, largeur):
    resultat = {}
    for ligne in (ICI / (nom + '-n4.txt')).read_text().splitlines():
        if not ligne or ligne.startswith('#'):
            continue
        cle, *valeurs = ligne.split('|')
        if len(valeurs) != largeur or cle in resultat:
            raise ValueError(f'{nom} : {ligne}')
        resultat[cle] = valeurs
    return resultat


def nu(s):
    return re.sub(r'｛(.*?)\|.*?｝', r'\1', s).replace(' ', '')


# Un deuxième contexte pour les fiches qui n’ont qu’un seul exemple.
MODELES = {
    'te-aru': ('机の上に本が置いてあります。', 'Un livre a été posé sur le bureau.', '置く devient 置いて. Le livre est toujours là.'),
    'nagara': ('コーヒーを飲みながら、本を読みます。', 'Je lis en buvant un café.', 'La lecture est l’action principale. Le café l’accompagne.'),
    'hodo-nai': ('弟は私ほど大きくないです。', 'Mon frère est moins grand que moi.', '私 donne la référence et 大きくない place le frère en dessous.'),
    'shika-nai': ('母しか来ませんでした。', 'Seule ma mère est venue.', 'La fin négative exclut toutes les autres personnes.'),
    'made-ni': ('夜まで本を読みます。', 'Je lis jusqu’au soir.', 'La lecture dure. Il n’y a pas de tâche à rendre.'),
    'aida-ni': ('授業の間、静かにします。', 'Je reste silencieux pendant tout le cours.', 'Le silence dure du début à la fin.'),
    'te-iku-kuru': ('人が増えてきました。', 'Le nombre de personnes a augmenté.', 'Le changement se poursuit jusqu’au moment où je parle.'),
    'sou-da-apparence': ('雨が降りそうです。', 'On dirait qu’il va pleuvoir.', 'La base sans ます donne une impression visuelle.'),
    'sou-da-ouidire': ('雨が降るそうです。', 'On m’a dit qu’il allait pleuvoir.', 'La forme du dictionnaire présente une information rapportée.'),
}


def assembler():
    cours = json.loads((SITE / 'public/contenu/lecons-grammaire.json').read_text())
    chapitres = lignes('chapitres', 4)
    ateliers = lignes('ateliers', 8)
    reprises = lignes('reprises', 6)
    ecoutes = lignes('ateliers-ecoute', 6)
    mots = lignes('lexique', 2)
    resultat = []
    for l in cours['lecons']:
        if l['niveau'] != 4 or l['id'] in ('g4-1', 'g4-21'):
            continue
        phrases = [nu(d['jp']) for d in l['dialogue']]
        unites = []
        for ident in l['regles']:
            r = cours['regles'][ident]
            titre, *saisie, groupes, fr = ateliers.pop(ident)
            *bis, intention = reprises.pop(ident)
            preuve, question, *choix, indice = ecoutes.pop(ident)
            exemples = []
            for e in r['construire']:
                jp = nu(e['jp']).replace('→', '、')
                exemples.append(dict(jp=jp, fr=e['fr'], explication=e['schema']))
                phrases.append(jp)
            if ident in MODELES:
                jp, fr_modele, explication = MODELES[ident]
                exemples = [dict(jp=jp, fr=fr_modele, explication=explication)] + [
                    e for e in exemples if e['jp'] != jp]
                phrases.append(jp)
            for ex in [saisie, bis]:
                phrases.append(ex[2].replace('[', '').replace(']', ''))
            ordre = r['ordre']
            morceaux = list(map(nu, ordre['morceaux']))
            for tuiles in [morceaux, groupes.split()]:
                phrases.extend(tuiles + [''.join(tuiles)])
            autres = [''.join(map(nu, a)) + '。' for a in ordre['autres']]
            phrases.extend(autres)
            unites.append(dict(id=ident, titre=titre, saisie=saisie, bis=bis,
                               exemples=exemples, quand=r['quand'], nuance=r['nuance'],
                               dire=r['dire'], piege=r['piege'], intention=intention,
                               preuve=int(preuve)-1, question=question, choix=choix, indice=indice,
                               groupes=groupes.split(), fr=fr, morceaux=morceaux,
                               autres=autres, objectif=ordre['fr']))
        # Les tuiles sont lues morceau par morceau avec le lexique de la leçon.
        lexique = {m: v for m, v in mots.items() if any(m in s for s in phrases)}
        objectif, *onglets = chapitres.pop(l['id'])
        resultat.append(dict(objectif=objectif, onglets=onglets, id=l['id'], titre=l['titre'], situation=l['situation'],
                             unites=unites, lexique=lexique))
    if chapitres or ateliers or reprises or ecoutes:
        raise ValueError('Règles sans leçon')
    return resultat


if __name__ == '__main__':
    SORTIE.write_text(json.dumps(assembler(), ensure_ascii=False, separators=(',', ':')) + '\n')
