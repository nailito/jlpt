"""Découpe les petites couches qui animent le paysage de l'accueil et le passage du jour à la nuit. Les paysages restent intacts.

Usage : uv run --with numpy --with pillow python contenu/paysage.py
Entrées : les quatre images fuji-baie de site/public
Sorties : site/public/paysage/*.webp et site/src/ecrans/paysage.json (places, en % de l'image)
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SITE = Path(__file__).resolve().parent.parent / 'site'
SORTIE = SITE / 'public' / 'paysage'
IMAGES = {'jour': 'fuji-baie.png', 'nuit': 'fuji-baie-nuit.webp', 'jour-m': 'fuji-baie-mobile.png', 'nuit-m': 'fuji-baie-nuit-mobile.webp'}
LUM = np.array([.3, .59, .11])


def S(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def remplir(a, x0, y0, x1, y1, bord=10):
    """Fond sans l'objet : chaque ligne relie les couleurs de ses deux côtés."""
    g = a[y0:y1, x0 - bord:x0].mean(1)
    d = a[y0:y1, x1:x1 + bord].mean(1)
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    return g[:, None] * (1 - t) + d[:, None] * t


def ecrire(nom, rgb, alpha, boite, taille):
    im = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 1) * 255]).round().astype('uint8')
    im[im[..., 3] == 0] = 0
    Image.fromarray(im, 'RGBA').save(SORTIE / f'{nom}.webp', quality=90, method=6)
    x0, y0, x1, y1 = boite
    L, H = taille
    return [nom, *(round(v, 4) for v in (100 * x0 / L, 100 * y0 / H, 100 * (x1 - x0) / L, 100 * (y1 - y0) / H))]


def bruit(h, w, graine, rx, ry):
    b = Image.fromarray(np.random.default_rng(graine).integers(0, 256, (h, w), 'uint8'))
    b = b.resize((max(2, w // rx), max(2, h // ry)), Image.NEAREST).resize((w, h), Image.BICUBIC)
    v = np.asarray(b, float)
    return (v - v.min()) / (np.ptp(v) + 1e-6)


# Places relevées à la main, en pixels. Pas d'éclats sous le panneau de l'accueil : ils ne se verraient pas et coûteraient de l'énergie.
P = {
    'jour': dict(
        bateau=[(487.5, 438), (500.5, 487.5), (504.5, 488.5), (497, 496.5), (473, 496.5), (465.5, 488.5), (472.5, 487.5)],
        reflets=[(296, 470, 392, 560), (468, 497, 506, 556), (770, 738, 816, 792), (978, 690, 1022, 752)],
        oiseaux=[(880, 316, 928, 344), (832, 355, 873, 376), (950, 351, 1008, 381)]),
    'nuit': dict(
        bateau=[(895.5, 455), (908.5, 505), (912, 507.5), (904, 517), (878, 517), (869.5, 507), (876.5, 505.5)], lanterne=(890, 506.5),
        reflets=[(278, 470, 396, 612), (292, 690, 384, 880), (872, 640, 950, 756)], feu=(874, 517, 908, 556),
        lune=(282, 176, 366, 258), eaux=[(278, 470, 396, 612), (292, 690, 384, 880), (668, 676, 764, 880), (872, 640, 950, 756)],
        fenetres=[(1466, 438, 1492, 463), (1312, 432, 1342, 466)], lampe=(868, 478, 914, 524)),
    'jour-m': dict(
        bateau=[(274, 879), (286.5, 924), (290, 925), (283, 933), (261, 933), (254, 925), (259.5, 924)],
        reflets=[(156, 906, 222, 970), (254, 933, 293, 992)],
        oiseaux=[(494, 774, 530, 796), (456, 806, 490, 822), (540, 804, 582, 827)]),
    'nuit-m': dict(
        bateau=[(509, 898), (518, 937), (523, 939), (516, 949), (496, 949), (488.5, 938.5), (495.5, 937)], lanterne=(506, 938.5),
        reflets=[(152, 907, 236, 1012)], feu=(490, 948, 522, 984),
        lune=(164, 662, 228, 736), eaux=[(152, 907, 236, 1012)],
        fenetres=[(828, 884, 848, 904), (720, 884, 744, 908)], lampe=(486, 916, 526, 954)),
}


def bords(h, w, n):
    x, y = (np.minimum(np.arange(k) + 1, np.arange(k, 0, -1)) / n for k in (w, h))
    return S(x)[None] * S(y)[:, None]


def passage(nom, a, p, T):
    """La même nuit, lumières éteintes. Posées sur l'image, ces couches s'effacent quand la nuit est tombée."""
    def morceau(b):
        return a[b[1]:b[3], b[0]:b[2]]

    b = p['lune']
    c, r = morceau(b), {}
    ciel = np.asarray(Image.fromarray(remplir(a, *b).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3)), float)
    al = bords(*c.shape[:2], 10)
    r['ciel_nu'] = ecrire(f'{nom}-ciel-nu', ciel, al, b, T)
    r['lune'] = ecrire(f'{nom}-lune', c, S((np.abs((c - ciel) @ LUM) - 3) / 26) * al, b, T)
    r['eaux'] = []
    for i, b in enumerate(p['eaux']):
        fond = remplir(a, *b)
        r['eaux'].append(ecrire(f'{nom}-eau{i}', fond, S(((morceau(b) - fond) @ LUM - 6) / 34) * bords(*fond.shape[:2], 5), b, T))
    # Lanterne et fenêtres : ce qui est chaud devient bleu.
    b = p['feu']
    c, fond = morceau(b), remplir(a, *b)
    al = np.maximum(S(((c - fond) @ LUM - 4) / 14), S((c[..., 0] - .3 * c[..., 2] - 4) / 14))
    r['feu_eteint'] = ecrire(f'{nom}-feu-eteint', fond, al * bords(*fond.shape[:2], 1.5), b, T)
    b = p['lampe']
    c = morceau(b)
    r['lampe'] = ecrire(f'{nom}-lampe', (c @ LUM)[..., None] * [.3, .52, .95], S((c[..., 0] - .6 * c[..., 2] - 4) / 22) * bords(*c.shape[:2], 9), b, T)
    r['fenetres'] = []
    for i, b in enumerate(p['fenetres']):
        c = morceau(b)
        r['fenetres'].append(ecrire(f'{nom}-f{i}', (c @ LUM)[..., None] * [.13, .26, .5] + [6, 18, 40], S((c[..., 0] - .42 * c[..., 2] - 4) / 22) * bords(*c.shape[:2], 2), b, T))
    return r


def eteindre(a, b):
    """L'eau sans éclat, là seulement où ça brille."""
    x0, y0, x1, y1 = b
    fond = remplir(a, *b)
    ecart = (a[y0:y1, x0:x1] - fond) @ LUM
    bx = np.minimum(np.arange(x1 - x0) + 1, np.arange(x1 - x0, 0, -1)) / 9
    by = np.minimum(np.arange(y1 - y0) + 1, np.arange(y1 - y0, 0, -1)) / 4
    return fond, S((ecart - 6) / 34) * S(bx)[None] * S(by)[:, None]


SORTIE.mkdir(exist_ok=True)
for f in SORTIE.glob('*.webp'):
    f.unlink()
sortie = {}
for nom, p in P.items():
    im = Image.open(SITE / 'public' / IMAGES[nom]).convert('RGB')
    a = np.asarray(im, float)
    H, L = a.shape[:2]
    T = (L, H)
    r = dict(taille=[L, H], reflets=[])

    # Voilier : l'eau sans lui, puis le voilier seul.
    pts, m, f = p['bateau'], 5, 8
    xs, ys = zip(*pts)
    b = (int(min(xs)) - m, int(min(ys)) - m, int(max(xs)) + m, int(max(ys)) + m)
    x0, y0, x1, y1 = b
    q = (x1 - x0, y1 - y0)
    g = Image.new('L', (q[0] * f, q[1] * f))
    ImageDraw.Draw(g).polygon([((x - x0) * f, (y - y0) * f) for x, y in pts], fill=255)
    forme = np.asarray(g.resize(q, Image.LANCZOS), float) / 255
    large = np.asarray(g.filter(ImageFilter.MaxFilter(17)).resize(q, Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8)), float) / 255
    r['fond'] = ecrire(f'{nom}-fond', remplir(a, *b), large * 1.15, b, T)
    r['bateau'] = ecrire(f'{nom}-bateau', a[y0:y1, x0:x1], forme, b, T)

    # Reflets : trois groupes de traits, chacun à son rythme.
    for i, b in enumerate(p['reflets']):
        fond, al = eteindre(a, b)
        n = np.stack([bruit(*al.shape, 10 * i + k, 22, 5) for k in range(3)]) ** 3
        n /= n.sum(0) + 1e-6
        r['reflets'] += [ecrire(f'{nom}-r{i}{k}', fond, al * np.clip(n[k] * 1.5, 0, 1), b, T) for k in range(3)]
    if 'feu' in p:
        fond, al = eteindre(a, p['feu'])
        r['feu'] = ecrire(f'{nom}-feu', fond, al, p['feu'], T)
        r['lanterne'] = [round(100 * p['lanterne'][0] / L, 4), round(100 * p['lanterne'][1] / H, 4)]
    if 'lune' in p:
        r['passage'] = passage(nom, a, p, T)
    if 'oiseaux' in p:
        r['oiseaux'], r['ciel'] = [], []
        for i, b in enumerate(p['oiseaux']):
            x0, y0, x1, y1 = b
            c = a[y0:y1, x0:x1]
            fond = remplir(a, *b, 4)
            al = S(((fond - c) @ LUM) / 120 - .06)
            encre = c[al > .95].mean(0) if (al > .95).any() else np.array([30, 80, 150])
            r['oiseaux'].append(ecrire(f'{nom}-o{i}', np.broadcast_to(encre, c.shape), al, b, T))
            r['ciel'].append(ecrire(f'{nom}-ciel{i}', fond, np.ones(al.shape), b, T))
    # Point autour duquel le voilier tangue : sa ligne de flottaison.
    _, x, y, l, h = r['bateau']
    r['pivot'] = [round(x + l / 2, 4), round(y + h * .88, 4)]
    sortie[nom] = r

(SITE / 'src' / 'ecrans' / 'paysage.json').write_text(json.dumps(sortie, separators=(',', ':')) + '\n')
l = list(SORTIE.glob('*.webp'))
print(len(l), 'couches,', sum(f.stat().st_size for f in l) // 1024, 'Ko')
