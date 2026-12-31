#!/usr/bin/env python3
# FORMATO ANTIGO (antes dos mapas de 31/12/2026): NÃO rodar por cima do tools/reserva.json atual. Ver docs/mapas-pmd-v9.md.
"""Monta os mapas (um por área) da Reserva do Professor Willow.
Peças: The Fan-tasy Tileset (Free) de Ventilatore, Serene Village de LimeZu (CC BY 4.0),
PixelWorlds Desert de GrayCat Games e Ashlands (Time Fantasy) de finalbossblues. Cores adaptadas em algumas áreas.
Entrada em PACKS (padrão /home/claude/packs e /home/claude/serene). Saída em img/reserva/ e tools/reserva.json."""
import os, re, json, math, random
import numpy as np
from PIL import ImageEnhance, Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
P = os.environ.get('PACKS', '/home/claude/packs')
FAN = P + '/fan11/x/The Fan-tasy Tileset (Free)'
T = 16
rnd = random.Random(7)

def img(p): return Image.open(p).convert('RGBA')

# ---------- conjuntos wang do Fan-tasy ----------
class Wang:
    def __init__(self, tsx, png):
        s = open(tsx).read(); self.im = img(png); self.cols = self.im.width // T
        self.by = {}
        for t, w in re.findall(r'<wangtile tileid="(\d+)" wangid="([\d,]+)"', s):
            self.by.setdefault(tuple(int(v) for v in w.split(',')), []).append(int(t))
        self.anim = {}
        for tid, body in re.findall(r'<tile id="(\d+)"[^>]*>\s*<animation>(.*?)</animation>', s, re.S):
            self.anim[int(tid)] = [int(x) for x in re.findall(r'tileid="(\d+)"', body)]
    def tile(self, tid, frame=0):
        if frame and tid in self.anim: tid = self.anim[tid][frame % len(self.anim[tid])]
        x, y = tid % self.cols, tid // self.cols
        return self.im.crop((x * T, y * T, x * T + T, y * T + T))
    def pick(self, tl, tr, br, bl):
        # posições: topo, topo-dir, dir, baixo-dir, baixo, baixo-esq, esq, topo-esq
        best = None
        for w, ids in self.by.items():
            if (w[7], w[1], w[3], w[5]) != (tl, tr, br, bl): continue
            sc = 0
            for e, (a, b) in ((0, (tl, tr)), (2, (tr, br)), (4, (br, bl)), (6, (bl, tl))):
                sc += 0 if w[e] in (a, b) else 5
                if a == b and w[e] != a: sc += 5
            if best is None or sc < best[0]: best = (sc, ids)
        return best[1] if best else None

G = Wang(FAN + '/Tiled/Tilesets/Tileset_Ground.tsx', FAN + '/Art/Ground Tileset/Tileset_Ground.png')
R = Wang(FAN + '/Tiled/Tilesets/Tilesets_Road.tsx', FAN + '/Art/Ground Tileset/Tileset_Road.png')
W = Wang(FAN + '/Tiled/Tilesets/Tileset_Water.tsx', FAN + '/Art/Water and Sand/Tileset_Water.png')
DES = img(P + '/desert/x/tileset.png'); ASH = img(P + '/ash/x/ashlands_tileset.png'); SV = img('/home/claude/serene/sv16.png')
def cut(sheet, tx, ty, w=1, h=1): return sheet.crop((tx * T, ty * T, (tx + w) * T, (ty + h) * T))


# ---------- cores por área ----------
def hsv_fn(im, fn):
    a = np.array(im).astype(np.float32) / 255; rgb = a[..., :3]
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx); r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; m = d > 1e-6
    i = m & (mx == r); h[i] = ((g - b)[i] / d[i]) % 6
    i = m & (mx == g) & ~(mx == r); h[i] = ((b - r)[i] / d[i]) + 2
    i = m & (mx == b) & ~(mx == r) & ~(mx == g); h[i] = ((r - g)[i] / d[i]) + 4
    h *= 60; s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0); v = mx
    h, s, v = fn(h, s, v)
    hh = (h % 360) / 60; c = v * s; xx = c * (1 - np.abs(hh % 2 - 1)); z = v - c; k = np.floor(hh).astype(int) % 6
    out = np.zeros_like(rgb)
    tab = [(c, xx, 0 * c), (xx, c, 0 * c), (0 * c, c, xx), (0 * c, xx, c), (xx, 0 * c, c), (c, 0 * c, xx)]
    for kk, (A, B, Cc) in enumerate(tab):
        sel = k == kk
        out[..., 0][sel] = A[sel]; out[..., 1][sel] = B[sel]; out[..., 2][sel] = Cc[sel]
    out += z[..., None]
    a[..., :3] = np.clip(out, 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8))


# ---------- objetos ----------
A = FAN + '/Art/'
LIB = {}
def add(nome, im, base=None):  # base: altura da "linha do chão" a partir do topo (para profundidade)
    LIB[nome] = (im, im.height if base is None else base)
for i in range(1, 5): add(f'arv{i}', img(A + f'Trees and Bushes/Tree_Emerald_{i}.png'))
for i in range(1, 8): add(f'arb{i}', img(A + f'Trees and Bushes/Bush_Emerald_{i}.png'))
for i in (1, 2, 4, 6, 9): add(f'ped{i}', img(A + f'Rocks/Rock_Brown_{i}.png'))
for n in ['Bench_1', 'Bench_3', 'BulletinBoard_1', 'Chopped_Tree_1', 'Crate_Large_Empty', 'Crate_Medium_Closed', 'LampPost_3', 'Plant_2', 'Sack_3', 'Sign_1', 'Sign_2', 'Banner_Stick_1_Purple', 'Crate_Water_1', 'Fireplace_1', 'HayStack_2', 'Barrel_Small_Empty', 'Basket_Empty', 'Table_Medium_1']:
    add(n.lower(), img(A + f'Props/{n}.png'))
for n in ['House_Hay_1', 'House_Hay_2', 'House_Hay_3', 'House_Hay_4_Purple', 'Well_Hay_1', 'CityWall_Gate_1']:
    add(n.lower(), img(A + f'Buildings/{n}.png'))
FL = img(A + 'Props/Animation/Flowers_Red.png'); FW = img(A + 'Props/Animation/Flowers_White.png')
for k in range(3): add(f'florv{k}', FL.crop((k * 32, 0, k * 32 + 32, 32))); add(f'florb{k}', FW.crop((k * 32, 0, k * 32 + 32, 32)))
RS = img(A + 'Rock Slopes/Tileset_RockSlope_Simple.png')
add('pedregulho', RS.crop((0, 64, 48, 96))); add('pedras_fila', RS.crop((0, 128, 32, 144)))
# Serene Village
sv = lambda x, y, w, h: SV.crop((x, y, x + w, y + h))
add('cerca', sv(64, 243, 48, 14)); add('cerca_v', sv(64, 252, 6, 36)); add('flor_sv1', sv(32, 193, 16, 15)); add('flor_sv2', sv(48, 193, 16, 15)); add('flor_sv3', sv(80, 193, 16, 15))
add('canteiro', sv(64, 287, 32, 17)); add('caixa_correio', sv(112, 256, 16, 32))
# deserto
dz = lambda tx, ty, w, h: cut(DES, tx, ty, w, h)
add('palmeira', dz(5, 9, 3, 4)); add('palmeira_p', dz(2, 9, 3, 2)); add('cacto', dz(4, 10, 1, 2)); add('cacto_p', dz(3, 12, 1, 1)); add('rocha_d', dz(0, 10, 2, 2)); add('rocha_d2', dz(0, 9, 2, 1))
add('pedrinha_d', dz(2, 11, 1, 1)); add('pedrinha_d2', dz(3, 11, 1, 1)); add('mesa', dz(8, 9, 4, 4)); add('arb_d', dz(3, 10, 1, 1))
# cinzas
az = lambda tx, ty, w, h: cut(ASH, tx, ty, w, h)
def junta(im):   # no tileset o tronco e as raízes vêm separados por uma faixa vazia: cola os dois
    import numpy as _n
    a = _n.array(im); cheia = a[..., 3].any(1); ys = _n.where(cheia)[0]; a = a[ys[0]:ys[-1] + 1]; cheia = cheia[ys[0]:ys[-1] + 1]
    return Image.fromarray(a[cheia])
add('arv_seca', az(35, 2, 4, 5)); add('arv_seca2', az(33, 3, 2, 4));   # a linha de baixo do tileset são raízes soltas, não o pé da árvore add('toco', az(31, 5, 1, 3)); add('toco2', az(32, 4, 1, 4))
add('espinhos', az(23, 14, 2, 2)); add('espinhos2', az(26, 14, 2, 2)); add('espinho', az(20, 14, 1, 2)); add('rocha_c', az(26, 12, 2, 2)); add('rocha_c2', az(20, 12, 2, 1))
add('osso', az(20, 16, 1, 1)); add('cranio', az(22, 16, 1, 1)); add('arb_c', az(20, 11, 2, 1)); add('tronco_c', az(31, 2, 2, 1)); add('lapide', az(24, 16, 1, 1)); add('lapide2', az(25, 16, 1, 1))
from PIL import ImageDraw
def torre_img():   # torre de alta tensão, alta e com sombreado no aço
    W_, H_ = 44, 124; im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
    esc, cla, luz = (44, 48, 62, 255), (96, 104, 126, 255), (150, 158, 182, 255)
    base, topo, mx = H_ - 2, 10, W_ // 2
    def larg(y): return 3 + (y - topo) / (base - topo) * 14
    d.line([(mx - larg(base), base), (mx - 3, topo)], fill=esc, width=2); d.line([(mx + larg(base), base), (mx + 3, topo)], fill=esc, width=2)
    d.line([(mx - larg(base) + 2, base), (mx - 2, topo)], fill=luz)
    ys = list(range(topo + 6, base, 9))
    for i, y in enumerate(ys):
        a_, b_ = mx - larg(y), mx + larg(y); d.line([(a_, y), (b_, y)], fill=cla)
        if i + 1 < len(ys):
            y2 = ys[i + 1]; d.line([(a_, y), (mx + larg(y2), y2)], fill=cla); d.line([(b_, y), (mx - larg(y2), y2)], fill=cla)
    for y, w in ((topo + 2, 21), (topo + 14, 17), (topo + 26, 13)):
        d.rectangle([mx - w, y, mx + w, y + 2], fill=esc); d.line([(mx - w, y), (mx + w, y)], fill=luz)
        for xx in (mx - w + 1, mx + w - 1): d.rectangle([xx - 1, y + 3, xx + 1, y + 8], fill=(214, 220, 236, 255)); d.point((xx, y + 9), fill=(120, 126, 150, 255))
    d.rectangle([mx - 2, topo - 8, mx + 2, topo], fill=esc); d.point((mx, topo - 9), fill=(240, 70, 60, 255))
    for xx in (mx - larg(base), mx + larg(base)): d.rectangle([xx - 3, base - 2, xx + 3, base + 1], fill=(120, 120, 120, 255))
    return im
def gerador_img():
    im = Image.new('RGBA', (44, 40)); d = ImageDraw.Draw(im)
    d.rectangle([2, 10, 41, 37], fill=(84, 92, 112, 255), outline=(40, 44, 58, 255))
    d.rectangle([2, 6, 41, 12], fill=(110, 118, 140, 255), outline=(40, 44, 58, 255))
    for x in range(6, 40, 5): d.line([(x, 15), (x, 33)], fill=(64, 70, 88, 255))
    d.rectangle([14, 16, 29, 31], fill=(240, 200, 40, 255), outline=(40, 44, 58, 255))
    d.polygon([(23, 17), (17, 25), (21, 25), (19, 30), (26, 22), (22, 22), (24, 17)], fill=(40, 44, 58, 255))
    d.rectangle([0, 36, 43, 39], fill=(52, 56, 72, 255))
    return im
add('torre', torre_img()); add('gerador', gerador_img())

# ---------- Pokémon Ranger (casas da Ringtown, ripadas por Vice; objetos de Shadows of Almia, ripados por Lemon;
#            obstáculos de Guardian Signs). Fundos sólidos viram transparentes. ----------
from scipy import ndimage as _nd
RG = os.path.join(root, 'tools', 'ranger')
def _sem_fundo(a, cor):
    """a: RGB uint8; tira a cor de fundo ligada à borda"""
    m = (a[..., 0] == cor[0]) & (a[..., 1] == cor[1]) & (a[..., 2] == cor[2])
    lab, n = _nd.label(m); borda = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    out = np.zeros(a.shape[:2] + (4,), np.uint8); out[..., :3] = a; out[..., 3] = np.where(np.isin(lab, list(borda)) | m, 0, 255)
    return Image.fromarray(out)
_OB = {}
def rg(folha, box, cor=(255, 255, 255)):
    if folha not in _OB: _OB[folha] = np.array(Image.open(os.path.join(RG, folha)).convert('RGB'))
    x, y, w, h = box; im = _sem_fundo(_OB[folha][y:y + h, x:x + w], cor); return im.crop(im.getbbox())
def pecas(im):
    """separa um recorte com várias peças soltas (lado a lado ou em grade)"""
    a = np.array(im)[..., 3] > 0; lab, n = _nd.label(a, np.ones((3, 3)))
    sl = [s_ for s_ in _nd.find_objects(lab) if (s_[0].stop - s_[0].start) * (s_[1].stop - s_[1].start) > 120]
    sl.sort(key=lambda s_: (s_[0].start // 20, s_[1].start))
    return [im.crop((s_[1].start, s_[0].start, s_[1].stop, s_[0].stop)) for s_ in sl]
O1 = json.load(open(os.path.join(RG, 'obj1.json'))); O2 = json.load(open(os.path.join(RG, 'obj2.json')))
o1 = lambda i: rg('obj1.png', O1[i]); o2 = lambda i: rg('obj2.png', O2[i])
ANIM = {}   # nome -> (quadros, ms por quadro): sai como tira e anima na página
def add_anim(nome, quadros, ms, base=None):
    W_ = max(q.width for q in quadros); H_ = max(q.height for q in quadros); fs = []
    for q in quadros:
        c = Image.new('RGBA', (W_, H_)); c.alpha_composite(q, ((W_ - q.width) // 2, H_ - q.height)); fs.append(c)
    add(nome, fs[0], base); ANIM[nome] = (fs, ms)
NATIVO = set()   # já desenhados para o bioma: não passam pelo ajuste de cor da área (ex.: pinheiros com neve)
# casas e a base dos Rangers (laboratório do Professor Willow), recortadas do mapa da Ringtown
_RT = np.array(Image.open(os.path.join(RG, 'ringtown.png')).convert('RGB')).astype(int)
_CHAO = set()
for x0, y0, x1, y1 in ((430, 200, 500, 320), (270, 470, 560, 510), (780, 160, 1000, 200), (150, 140, 200, 330), (820, 250, 860, 520), (390, 300, 560, 345)):
    _CHAO.update(map(tuple, _RT[y0:y1, x0:x1].reshape(-1, 3)))
def casa(x0, y0, x1, y1):
    a = _RT[y0:y1, x0:x1]; m = np.array([[tuple(c) in _CHAO for c in row] for row in a])
    lab, n = _nd.label(m); borda = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sol = ~np.isin(lab, list(borda)); l2, n2 = _nd.label(sol)
    if n2 > 1:
        tam = _nd.sum(sol, l2, range(1, n2 + 1)); sol = np.isin(l2, [i + 1 for i, t in enumerate(tam) if t >= 60])
    sol = _nd.binary_fill_holes(sol); out = np.zeros(a.shape[:2] + (4,), np.uint8); out[..., :3] = a; out[..., 3] = np.where(sol, 255, 0)
    o = Image.fromarray(out); return o.crop(o.getbbox())
add('house_azul', casa(240, 160, 412, 296)); add('house_vermelha', casa(510, 176, 700, 310)); add('house_laranja', casa(575, 350, 765, 486))
add('house_base', casa(212, 318, 375, 462))
add_anim_tarde = [('arv_r', (61, 62, 63, 62)), ('arv_neve', (81, 82, 83, 82))]   # folhas balançando, ida e volta
add('pedra_r', o1(11)); add('pedra_verm', o1(44)); add('pedra_ard', o1(98)); add('pedra_gelo', o1(3)); NATIVO.add('pedra_gelo')
add('gelo_r', o2(35)); NATIVO.add('gelo_r')
add('cristal_gelo', rg('obj2.png', (634, 478, 64, 86))); NATIVO.add('cristal_gelo')
add('cristal_teal', o2(73)); add('pedra_marrom', o2(123)); add('pedra_alta', o1(139));
add('rocha_red', pecas(o1(90))[0]); add('rocha_red_v', pecas(o1(101))[0]); add('rocha_grande', o1(108)); add('rochedo_verm', pecas(o1(138))[0])
add('caixa_r', pecas(o1(12))[0]); add('caixa_verde', o2(19)); add('placa_r', o2(74)); add('folhas_r', o2(168))
add('cerca_r', o2(2)); _tr = pecas(o2(44)); add('tronco_r', _tr[0]); add('tronco_r2', _tr[1]); add('tronco_obst', pecas(rg('log.png', (0, 0, 280, 70), (0, 38, 255)))[0])
add('pedra_obst', pecas(rg('rock.png', (0, 0, 310, 130), (0, 38, 255)))[0])
def balanca(im):
    """folhas ao vento: a copa entorta 1 px (2 px no alto) para um lado e para o outro; o tronco fica parado"""
    a = np.array(im); h = a.shape[0]; fs = []
    for d in (0, 1, 0, -1):
        b = np.zeros_like(a)
        for y in range(h):
            sh = 0 if y >= h * .62 else (d if y >= h * .3 else 2 * d)
            b[y] = np.roll(a[y], sh, axis=0)
            if sh > 0: b[y, :sh] = 0
            elif sh < 0: b[y, sh:] = 0
        fs.append(Image.fromarray(b))
    return fs
for _n, _fs in add_anim_tarde:   # as três são árvores diferentes (A, B e C): cada uma balança sozinha
    for _k, _i in enumerate(_fs[:3]): add_anim(f'{_n}{_k + 1}', balanca(o2(_i)), 420 + 30 * _k)
NATIVO.update({'arv_neve1', 'arv_neve2', 'arv_neve3'})
add_anim('rocha_lava', pecas(o2(1)), 220)
add_anim('tocha', [o2(i) for i in (15, 16, 17, 18)], 120)
add_anim('maquina', [o2(i) for i in (42, 43, 65, 66)], 260)
add_anim('fogo', [rg('obj2.png', (434 + 48 * k, 471, 48, 51)) for k in range(4)], 110)
add_anim('tronco_fogo', [rg('obj2.png', (477 + 64 * k, 576, 62, 32)) for k in range(3)], 200)

# ======================================================================
# Cenas: um mapa por área
# ======================================================================
def blob(v, cx, cy, r, val, jit=.35):
    for y in range(max(0, int(cy - r - 2)), min(v.shape[0], int(cy + r + 3))):
        for x in range(max(0, int(cx - r - 2)), min(v.shape[1], int(cx + r + 3))):
            a = math.atan2(y - cy, x - cx); k = 1 + jit * math.sin(a * 3 + cx) * .6 + jit * .4 * math.sin(a * 5 + cy)
            if math.hypot(x - cx, y - cy) <= r * k: v[y, x] = val

def linha(v, pts, larg, val=1):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n; y = y0 + (y1 - y0) * i / n
            for yy in range(int(y - larg / 2), int(y + larg / 2) + 1):
                for xx in range(int(x - larg / 2), int(x + larg / 2) + 1):
                    if 0 <= yy < v.shape[0] and 0 <= xx < v.shape[1]: v[yy, xx] = val

def corners(v, x, y): return (v[y, x], v[y, x + 1], v[y + 1, x + 1], v[y + 1, x])

# cores
def neve_chao(h, s, v):   # tudo vira neve: branco azulado com a textura da grama
    return np.full_like(h, 205), s * 0 + .10, .80 + v * .2
def neve_obj(h, s, v):    # folhagem: luz vira neve, sombra fica verde-escuro frio
    verde = (h > 50) & (h < 170) & (s > .2)
    luz = verde & (v > .62)
    h2 = np.where(luz, 205, np.where(verde, 165, h)); s2 = np.where(luz, .08, np.where(verde, s * .55, s)); v2 = np.where(luz, .97, np.where(verde, v * .78, v))
    return h2, s2, v2
def gelo(h, s, v):        # água congelada, margem coberta de neve
    agua = (h > 180) & (h < 250) & (s > .15); terra = (h > 10) & (h < 60) & (s > .15)
    return np.where(agua | terra, 200, h), np.where(agua, s * .35, np.where(terra, .12, s)), np.where(agua, np.minimum(1, v * 1.15 + .08), np.where(terra, .78 + v * .15, v))
def pantano(h, s, v):     # verde oliva e água turva
    verde = (h > 50) & (h < 170) & (s > .2); agua = (h > 180) & (h < 250) & (s > .2)
    return np.where(agua, 140, np.where(verde, h - 28, h)), np.where(agua, s * .55, np.where(verde, s * .8, s)), v * np.where(verde, .74, np.where(agua, .62, .9))
CORES = {'neve': ('n', neve_obj), 'escura': ('e', pantano)}

CW, CH = 44, 26
LAVA_T = 3
SAIDAS = {'centro': {'L': 'campo', 'R': 'floresta', 'T': 'jardim', 'B': 'lago'}, 'campo': {'R': 'centro', 'L': 'usina', 'T': 'celeiro'}, 'usina': {'R': 'campo'},
          'floresta': {'L': 'centro', 'R': 'dojo'}, 'dojo': {'L': 'floresta'}, 'jardim': {'B': 'centro', 'T': 'escura'}, 'escura': {'B': 'jardim'},
          'lago': {'T': 'centro', 'R': 'montanha'}, 'montanha': {'L': 'lago', 'R': 'neve', 'B': 'vale'}, 'neve': {'L': 'montanha'},
          'vale': {'T': 'montanha', 'R': 'vulcao'}, 'vulcao': {'L': 'vale'},
          'celeiro': {'B': 'campo'}}

_NMP = Image.open('/home/claude/packs2/nature/Nature_MP_Stumps.png').convert('RGBA')   # Nature MP: troncos e tocos
for _n, _b in {'nmp_toco': (0, 1, 27, 27), 'nmp_toco2': (128, 1, 26, 30), 'nmp_tronco': (292, 1, 43, 30), 'nmp_tronco2': (246, 1, 35, 31), 'nmp_tronco_d': (198, 7, 41, 23)}.items():
    add(_n, _NMP.crop((_b[0], _b[1], _b[0] + _b[2], _b[1] + _b[3])), _b[3] - 3)
FOTO_DIR = '/home/claude/packs2/terrain/'   # texturas do Terrain Pack 2 (Pas7 Studio); só entram já montadas no mapa
_FOTO = {}
FOTO_AJUSTE = {'Snow': (1.42, .55)}   # (brilho, cor)
def foto_chao(nome, size):
    """Chão com a textura do pack, reduzida e em pixels grandes para combinar com o resto do mapa."""
    if (nome, size) in _FOTO: return _FOTO[(nome, size)].copy()
    t = Image.open(FOTO_DIR + nome + '.png').convert('RGB')
    if nome in FOTO_AJUSTE: t = ImageEnhance.Brightness(t).enhance(FOTO_AJUSTE[nome][0]); t = ImageEnhance.Color(t).enhance(FOTO_AJUSTE[nome][1])
    t = t.resize((256, 256), Image.LANCZOS).quantize(48, method=Image.Quantize.MEDIANCUT).convert('RGB').resize((512, 512), Image.NEAREST)
    g = Image.new('RGBA', size)
    for y in range(0, size[1], 512):
        for x in range(0, size[0], 512): g.paste(t, (x, y))
    _FOTO[(nome, size)] = g; return g.copy()

class Cena:
    def __init__(s, nome, seed=1, chao='normal'):
        s.nome = nome; s.rr = random.Random(seed); s.kind = chao
        s.gv = np.ones((CH + 1, CW + 1), int); s.rv = np.zeros((CH + 1, CW + 1), int); s.wv = np.zeros((CH + 1, CW + 1), int); s.gp = np.zeros((CH + 1, CW + 1), int)
        s.bloq = np.zeros((CH, CW), np.uint8); s.OBJ = []; s.CHAO = []; s.LAVA = []; s.FIOS = []; s.DOCA = []; s.LIVRE = set(); s.BAIAS = []
    # ---------- colocação ----------
    def livre(s, x, y, agua_ok=False):
        if not (0 <= x < CW and 0 <= y < CH) or s.bloq[y, x]: return False
        if not agua_ok and any(corners(s.wv, x, y)): return False
        if s.rv[y, x] and s.rv[y + 1, x + 1]: return False
        return True
    def caixa(s, nome, fx, y):
        im, b = LIB[nome]; x0 = fx * T - im.width / 2; y0 = (y + 1) * T - b
        return x0, y0, x0 + im.width, y0 + im.height
    def toca(s, bx):
        x0, y0, x1, y1 = bx
        for on, ox, oy in s.OBJ:
            im = LIB[on][0]
            if ox < x1 + 2 and x0 - 2 < ox + im.width and oy < y1 + 2 and y0 - 2 < oy + im.height: return True
        for lx, ly, lw, lh in s.LAVA:
            if lx * T - 4 < x1 and x0 < (lx + lw) * T + 4 and ly * T - 4 < y1 and y0 < (ly + lh) * T + 4: return True
        return False
    def poe(s, nome, cx, cy, pe=1, chao=False, bloqueia=True):
        im, b = LIB[nome]; x = int(cx * T - im.width / 2); y = int((cy + 1) * T - b)
        (s.CHAO if chao else s.OBJ).append((nome, x, y))
        if bloqueia and not chao:
            for k in range(-((pe - 1) // 2), pe // 2 + 1):
                if 0 <= int(cy) < CH and 0 <= int(cx) + k < CW: s.bloq[int(cy), int(cx) + k] = 1
    def espalha(s, nomes, n, dist=2.0, pe=1, chao=False, ret=None, solto=True, agua_ok=False, perto=None, longe_borda=0, tent=6000):
        x0, y0, x1, y1 = ret or (0, 0, CW, CH); feitos = []
        for _ in range(tent):
            if len(feitos) >= n: break
            x, y = s.rr.randrange(int(x0), int(x1)), s.rr.randrange(int(y0), int(y1))
            if longe_borda and not (longe_borda <= x < CW - longe_borda and longe_borda <= y < CH - longe_borda): continue
            if not s.livre(x, y, agua_ok) or (x, y) in s.LIVRE: continue
            if perto and not perto(x, y): continue
            if any((x - a) ** 2 + (y - b) ** 2 < dist * dist for a, b in feitos): continue
            nome = s.rr.choice(nomes); fx = x + .5 + s.rr.uniform(-.25, .25)
            if not chao and solto and s.toca(s.caixa(nome, fx, y)): continue
            if not chao and s.na_estrada(s.caixa(nome, fx, y)): continue
            if not chao:   # nada cortado pela borda: copa inteira dentro do mapa, no máximo um quarto para fora dos lados
                bx = s.caixa(nome, fx, y); wd = bx[2] - bx[0]
                if bx[1] < 0 or bx[0] < -wd * .25 or bx[2] > CW * T + wd * .25: continue
            feitos.append((x, y)); s.poe(nome, fx, y, pe, chao)
        return feitos
    def na_estrada(s, bx):
        x0, y0, x1, y1 = bx; mx, my = (x1 - x0) * .12, (y1 - y0) * .12
        a, b = max(0, int((x0 + mx) // T)), min(CW, int((x1 - mx) // T) + 1)
        c_, d = max(0, int((y0 + my) // T)), min(CH, int((y1 - my) // T) + 1)
        return bool(s.rv[c_:d + 1, a:b + 1].any())
    def predio(s, nome, cx, cy, larg, prof=3):
        s.poe(nome, cx, cy, 1, bloqueia=False)
        for yy in range(cy - prof + 1, cy + 1):
            for xx in range(int(cx - larg / 2), int(cx + larg / 2) + 1):
                if 0 <= yy < CH and 0 <= xx < CW: s.bloq[yy, xx] = 1
    def lava(s, x0, y0, w, h):
        s.LAVA.append((x0, y0, w, h))
        for y in range(-1, h + 1):
            for x in range(-1, w + 1):
                if 0 <= y0 + y < CH and 0 <= x0 + x < CW: s.bloq[y0 + y, x0 + x] = 1
    def reserva(s, x0, y0, x1, y1):   # espaço que fica vazio (para os Pokémon andarem)
        for y in range(y0, y1):
            for x in range(x0, x1): s.LIVRE.add((x, y))
    # ---------- desenho ----------
    def ground(s):
        im = Image.new('RGBA', (CW * T, CH * T)); rr = random.Random(11)
        for y in range(CH):
            for x in range(CW):
                k = s.kind
                if k == 'deserto':
                    c = rr.random(); t = cut(DES, 12, 10) if c < .05 else cut(DES, rr.choice((11, 12)), rr.choice((1, 2)))
                elif k == 'pedra': t = cut(ASH, rr.choice((1, 2, 3, 4, 5, 6)), 3)
                elif k == 'cinza': t = cut(ASH, rr.choice((1, 2, 3, 4, 5, 6, 7, 1, 2)), 1) if rr.random() > .1 else cut(ASH, rr.choice((8, 9)), 1)
                else: t = G.tile(rr.choice(G.pick(*corners(s.gv, x, y)) or [14]))
                im.alpha_composite(t, (x * T, y * T))
        if s.kind == 'normal':
            gp = Image.new('RGBA', im.size)
            for y in range(CH):
                for x in range(CW):
                    if max(corners(s.gv, x, y)) == 1 and any(corners(s.gp, x, y)):
                        ids = G.pick(*corners(s.gp, x, y))
                        if ids: gp.alpha_composite(G.tile(rr.choice(ids)), (x * T, y * T))
            a = np.array(gp).astype(np.float32); a[..., 0] *= .80; a[..., 1] *= .90; a[..., 2] *= .74
            im.alpha_composite(Image.fromarray(a.clip(0, 255).astype(np.uint8)))
        return im
    def camada(s, v, S, frame=0):
        im = Image.new('RGBA', (CW * T, CH * T)); rr = random.Random(5)
        for y in range(CH):
            for x in range(CW):
                c = corners(v, x, y)
                if any(c):
                    ids = S.pick(*c)
                    if ids: im.alpha_composite(S.tile(rr.choice(ids), frame), (x * T, y * T))
        return im
    def montar(s, frame=0):
        g = s.ground()
        if getattr(s, 'FOTO', None): g = foto_chao(s.FOTO, g.size)
        if s.nome == 'neve' and not getattr(s, 'FOTO', None): g = hsv_fn(g, neve_chao)
        if s.nome == 'escura': g = hsv_fn(g, pantano)
        for c in s.CHAO:
            if c[0] == '_ash': g.alpha_composite(cut(ASH, c[3], c[4], c[5], c[6]), (c[1], c[2]))
        if getattr(s, 'TEXTURA', False) and not getattr(s, 'FOTO', None):   # manchas de luz e sombra no chão, para não ficar liso
            a = np.array(g).astype(np.float32); rr = random.Random(8)
            yy, xx = np.mgrid[0:CH * T, 0:CW * T]
            n = np.zeros((CH * T, CW * T), np.float32)
            for k in range(6):
                fx, fy, ph = rr.uniform(.01, .05), rr.uniform(.01, .05), rr.uniform(0, 6)
                n += np.sin(xx * fx + ph) * np.cos(yy * fy + ph * 1.7)
            n = (np.floor((n / 6) * 4) / 4)   # em degraus, com cara de pixel art
            a[..., :3] *= (1 + n[..., None] * .12); g = Image.fromarray(a.clip(0, 255).astype(np.uint8))
        g.alpha_composite(s.camada(s.rv, R))
        agua = s.camada(s.wv, W, frame)
        if s.nome == 'neve': agua = hsv_fn(agua, gelo)
        if s.nome == 'escura': agua = hsv_fn(agua, pantano)
        g.alpha_composite(agua)
        for c in s.CHAO:
            if c[0] == '_des': g.alpha_composite(cut(DES, c[3], c[4], c[5], c[6]), (c[1], c[2]))
        if getattr(s, 'METAL', None):
            x0, y0, x1, y1 = s.METAL; rr = random.Random(4)
            for y in range(y0, y1):
                for x in range(x0, x1): g.alpha_composite(chapa(rr), (x * T, y * T))
            d0 = ImageDraw.Draw(g); d0.rectangle([x0 * T - 1, y0 * T - 1, x1 * T, y1 * T], outline=(60, 64, 76, 255))
        f = frame % 3
        for x0, y0, w, h in s.LAVA:
            for y in range(h):
                for x in range(w):
                    tx = 1 if x == 0 else (3 if x == w - 1 else 2); ty = 13 if y == 0 else (15 if y == h - 1 else 14)
                    g.alpha_composite(cut(ASH, tx + f * 4, ty), ((x0 + x) * T, (y0 + y) * T))
        d = ImageDraw.Draw(g)
        for x0, y0, x1, y1 in s.DOCA:   # píer/ponte de tábuas, em px
            d.rectangle([x0, y0, x1, y1], fill=(150, 98, 56, 255))
            if x1 - x0 >= y1 - y0:
                for x in range(x0, x1, 4): d.line([(x, y0), (x, y1)], fill=(112, 70, 40, 255))
            else:
                for y in range(y0, y1, 4): d.line([(x0, y), (x1, y)], fill=(112, 70, 40, 255))
            d.rectangle([x0, y0, x1, y1], outline=(96, 60, 34, 255))
        cor = CORES.get(s.nome)
        for c in s.CHAO:
            if c[0] in LIB:
                im = LIB[c[0]][0]
                if cor: im = sprite(c[0], s.nome)
                g.alpha_composite(im, (c[1], c[2])) if c[1] >= 0 and c[2] >= 0 else g.paste(im, (c[1], c[2]), im)
        return g
    def dados(s):
        lava_c = set((x0 + x, y0 + y) for x0, y0, w, h in s.LAVA for y in range(h) for x in range(w))
        doca_c = set()
        for x0, y0, x1, y1 in s.DOCA:
            for y in range(y0 // T, (y1 - 1) // T + 1):
                for x in range(x0 // T, (x1 - 1) // T + 1): doca_c.add((x, y))
        andar = []
        for y in range(CH):
            r = ''
            for x in range(CW):
                c = corners(s.wv, x, y)
                if (x, y) in doca_c: r += '.'
                elif s.bloq[y, x] or (x, y) in lava_c: r += '#'
                elif all(c): r += '~'
                elif any(c): r += '#'
                else: r += '.'
            andar.append(r)
        G4 = 4; mw, mh = CW * T // G4, CH * T // G4; mk = np.zeros((mh, mw), np.uint8)
        def tapa(x0, y0, x1, y1): mk[max(0, int(y0 // G4)):max(0, int(math.ceil(y1 / G4))), max(0, int(x0 // G4)):max(0, int(math.ceil(x1 / G4)))] = 1
        objs = []
        for nome, x, y in s.OBJ:
            im, b = LIB[nome]; w = im.width; cx = x + w / 2; by = y + b
            if nome == 'arv1': tapa(cx - w * .46, by - 22, cx + w * .46, by + 6)
            elif nome.startswith('arv') and not nome.startswith('arv_seca'): tapa(cx - w * .34, by - 18, cx + w * .34, by + 6)
            elif nome in ('palmeira', 'palmeira_p'): tapa(cx - 7, by - 9, cx + 7, by + 1)
            elif nome.startswith('arv_seca'): tapa(cx - w * .3, by - 14, cx + w * .3, by + 5)
            elif nome == 'house_base':   # prédio octogonal: colisão pelo contorno da imagem (Bruno, 30/12: paredes invisíveis grandes demais)
                al = np.array(im.convert('RGBA'))[..., 3] > 40
                for gy in range(max(0, y // G4), min(mh, (y + im.height + 3) // G4 + 1)):
                    for gx in range(max(0, x // G4), min(mw, (x + w) // G4 + 1)):
                        y0, y1, x0, x1 = gy * G4 - y, gy * G4 + G4 - y, gx * G4 - x, gx * G4 + G4 - x
                        if y1 > 8 and al[max(0, min(im.height, y0 - 3)):max(0, min(im.height, y1)), max(0, min(w, x0)):max(0, min(w, x1))].any(): mk[gy, gx] = 1
            elif nome in ('house_azul', 'house_vermelha', 'house_laranja'): tapa(x + 1, y + 8, x + w - 1, by + 5)   # visto de cima: o telhado também é o prédio
            elif nome.startswith('house') or nome == 'gerador': tapa(x + 1, by - 46, x + w - 1, by + 5)
            elif nome == 'torre': tapa(cx - 19, by - 12, cx + 19, by + 4)
            elif nome == 'cerca': tapa(x, by - 8, x + w, by + 1)
            elif nome == 'cerca_v': tapa(x - 2, y, x + w + 2, by + 1)
            elif nome.startswith('estab'): tapa(x + 3, y, x + w - 3, y + 34 + EXTRA_ESTAB.get(nome, 0))   # telhado e parede do fundo; o chão das baias fica livre
            elif nome == 'toca': tapa(x + 4, y + 8, x + w - 4, y + 80)
            else: tapa(cx - w * .5, by - min(im.height * .75, 24), cx + w * .5, by + 4)
            k = nome + ('-' + CORES[s.nome][0] if s.nome in CORES else '')
            objs.append([k, x, y, y + b])
        for x0, y0, w, h in s.LAVA: tapa(x0 * T - 8, y0 * T - 6, (x0 + w) * T + 8, (y0 + h) * T + 18)
        import base64
        # portas: o ponto da trilha na borda de cada saída (o treinador entra e sai por ali)
        saidas = {}
        for lado, dest in SAIDAS.get(s.nome, {}).items():
            if lado in 'LR':
                x = 0 if lado == 'L' else CW - 1; ys = [y for y in range(CH) if any(corners(s.rv, x, y)) and andar[y][x] == '.']
                if not ys: print('SEM TRILHA', s.nome, lado); continue
                y = ys[len(ys) // 2]; saidas[lado] = [dest, 10 if lado == 'L' else CW * T - 10, y * T + T - 3]
            else:
                y = 2 if lado == 'T' else CH - 1; xs = [x for x in range(CW) if any(corners(s.rv, x, y)) and andar[y][x] == '.']
                if not xs: print('SEM TRILHA', s.nome, lado); continue
                x = xs[len(xs) // 2]; saidas[lado] = [dest, x * T + T // 2, 36 if lado == 'T' else CH * T - 4]
        return {'andar': andar, 'objs': objs, 'saidas': saidas, 'm': {'g': G4, 'mw': mw, 'mh': mh, 'b': base64.b64encode(np.packbits(mk.flatten()).tobytes()).decode()},
                'fios': [[int(a[0] * T), int((a[1] + 1) * T - 112), int(b[0] * T), int((b[1] + 1) * T - 112)] for a, b in s.FIOS],
                'lava': [[x0 * T, y0 * T, w * T, h * T] for x0, y0, w, h in s.LAVA], 'baias': s.BAIAS, 'dorme': s.nome in AB.NOMES_DORME, 'faisca': getattr(s, 'FAISCA', None)}

def chapa(rr):
    t = Image.new('RGBA', (T, T)); d = ImageDraw.Draw(t); v = rr.randint(-6, 6)
    c = (118 + v, 124 + v, 136 + v, 255); d.rectangle([0, 0, T - 1, T - 1], fill=c)
    d.line([(0, 0), (T - 1, 0)], fill=(150 + v, 156 + v, 168 + v, 255)); d.line([(0, 0), (0, T - 1)], fill=(146 + v, 152 + v, 164 + v, 255))
    d.line([(0, T - 1), (T - 1, T - 1)], fill=(78, 82, 94, 255)); d.line([(T - 1, 0), (T - 1, T - 1)], fill=(84, 88, 100, 255))
    for x, y in ((2, 2), (T - 3, 2), (2, T - 3), (T - 3, T - 3)): d.point((x, y), fill=(178, 184, 196, 255)); d.point((x + 1, y + 1), fill=(70, 74, 86, 255))
    if rr.random() < .35:   # padrão de piso antiderrapante
        for k in range(3, T - 3, 4): d.line([(k, 5), (k + 2, 7)], fill=(98 + v, 104 + v, 116 + v, 255)); d.line([(k, 10), (k + 2, 12)], fill=(98 + v, 104 + v, 116 + v, 255))
    if rr.random() < .12: d.ellipse([rr.randint(3, 8), rr.randint(3, 8), rr.randint(9, 13), rr.randint(9, 13)], fill=(104, 86, 70, 120))
    return t

_SPR = {}
def sprite(nome, cena):
    k = (nome, cena)
    if k not in _SPR:
        im = LIB[nome][0]
        _SPR[k] = hsv_fn(im, CORES[cena][1]) if cena in CORES and nome not in NATIVO else im
    return _SPR[k]

def borda_arvores(c, nomes, n, faixa=3, dist=2.2, solto=False):
    perto = lambda x, y: x < faixa or x >= CW - faixa or y < faixa - 1 or y >= CH - faixa + 1
    return c.espalha(nomes, n, dist, 2, perto=perto, solto=solto)
def terra_sob(c, pts, r=1.6):   # chão de terra debaixo das árvores, como no Fan-tasy
    for x, y in pts: blob(c.gv, x + .5, y + .6, r, 2, .5)

# ---------- cada área ----------
FL_CHAO = ['arb5', 'arb6', 'arb7', 'plant_2', 'florb0', 'florv1', 'florv2', 'flor_sv1', 'flor_sv2', 'flor_sv3']
def c_centro():
    c = Cena('centro', 3)
    linha(c.rv, [(22, -1), (22, 27)], 1.8); linha(c.rv, [(-1, 16), (45, 16)], 1.8)
    blob(c.gv, 22, 16, 5, 2, .2); blob(c.gv, 8, 5, 2.5, 2, .5); blob(c.gv, 37, 22, 2.5, 2, .5)
    for _ in range(12): blob(c.gp, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.2, 2.6), 1, .6)
    c.predio('house_base', 12, 12, 10, 7); c.predio('house_vermelha', 32, 12, 11, 7)
    for n, x, y in [('well_hay_1', 27, 20), ('bulletinboard_1', 17, 19), ('bench_3', 14, 19), ('bench_3', 30, 19), ('caixa_correio', 24.6, 12),
                    ('caixa_r', 4.5, 12), ('barrel_small_empty', 4.6, 13), ('sack_3', 20, 11), ('canteiro', 19, 13), ('placa_r', 20.5, 15),
                    ('canteiro', 25, 13), ('table_medium_1', 33.5, 19), ('basket_empty', 34.6, 19), ('sign_1', 24, 23)]:
        c.poe(n, x, y, 1)
    c.reserva(15, 14, 30, 19)
    terra_sob(c, borda_arvores(c, ['arv_r1', 'arv_r2', 'arv_r3', 'arv_r1', 'arv_r2'], 22, 3, 2.6))
    c.espalha(['arb1', 'arb3', 'arb2', 'arb4'], 10, 2.2, 1)
    c.espalha(FL_CHAO, 40, 1.1, chao=True)
    return c

def c_floresta():
    c = Cena('floresta', 5)
    blob(c.wv, 33, 7, 3.2, 1, .25)
    linha(c.rv, [(-1, 15), (10, 14), (20, 17), (30, 15), (45, 18)], 1.4)
    for _ in range(16): blob(c.gp, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.4, 3), 1, .6)
    ar = borda_arvores(c, ['arv_r3', 'arv_r1', 'arv_r2', 'arv_r3', 'arv_r1', 'arv_r2'], 34, 4, 2.3, solto=False)
    for cx, cy in [(10, 6), (20, 7), (12, 21), (26, 22), (36, 13)]:
        ar += c.espalha(['arv_r3', 'arv_r1', 'arv_r2', 'arv_r3', 'arv_r1'], 3, 2.2, 2, ret=(cx - 3, cy - 2, cx + 3, cy + 2), solto=False)
    terra_sob(c, ar, 1.4)
    c.espalha(['nmp_troncog', 'nmp_troncog2', 'pedra_r', 'chopped_tree_1', 'ped4', 'arb1', 'arb3', 'folhas_r', 'arb4'], 14, 2.2, 1)
    c.espalha(FL_CHAO + ['ped6', 'ped9'], 70, 1.0, chao=True)
    return c

def c_campo():
    c = Cena('campo', 7)
    linha(c.rv, [(33, 11), (33, 18), (22, 20), (-1, 20)], 1.4); linha(c.rv, [(33, 18), (45, 18)], 1.4)
    linha(c.rv, [(19.5, 20), (19.5, -1)], 1.4)   # trilha para os lugares de dormir
    for _ in range(10): blob(c.gp, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.4, 3), 1, .6)
    def curral(x0, y0, x1, y1):
        for x in range(x0, x1, 3): c.poe('cerca', x + 1.5, y0, 3); c.poe('cerca', x + 1.5, y1, 3)
        for y in range(y0 + 1, y1 + 1, 2): c.poe('cerca_v', x0 + .2, y, 1); c.poe('cerca_v', x1 - .2 + 1, y, 1)
    curral(4, 3, 16, 11)
    c.predio('house_laranja', 34, 9, 11, 7)
    for n, x, y in [('haystack_2', 7, 6), ('haystack_2', 13, 8), ('haystack_2', 39, 11), ('sack_3', 29, 11), ('barrel_small_empty', 28, 11), ('caixa_r', 39.5, 13), ('tronco_r', 25, 6)]: c.poe(n, x, y, 2)
    for y in range(14, 19, 2):   # plantação
        for x in range(4, 16, 2): c.poe(c.rr.choice(['florv0', 'florv1', 'florb0', 'florb1']), x + .5, y, 1, chao=True); c.bloq[y, x] = 1
    terra_sob(c, borda_arvores(c, ['arv_r2', 'arv_r3', 'arv_r1', 'arv_r2', 'arv_r3'], 12, 3, 3.5))
    c.espalha(['arb1', 'arb3', 'arb2', 'nmp_troncog', 'nmp_troncog2'], 9, 3, 1)
    c.espalha(FL_CHAO, 50, 1.0, chao=True)
    return c

def c_neve():
    c = Cena('neve', 9)
    c.FOTO = 'Snow'
    blob(c.wv, 30, 9, 4.2, 1, .25); blob(c.wv, 11, 18, 2.6, 1, .3)
    linha(c.rv, [(-1, 7), (10, 8), (18, 8)], 1.4)
    ar = borda_arvores(c, ['arv_neve1', 'arv_neve2', 'arv_neve3', 'arv_neve1'], 30, 4, 2.4, solto=False)
    for cx, cy in [(18, 6), (38, 19), (24, 19)]: ar += c.espalha(['arv_neve2', 'arv_neve3', 'arv_neve1'], 3, 2.2, 2, ret=(cx - 3, cy - 2, cx + 3, cy + 2), solto=False)
    c.espalha(['pedra_gelo', 'gelo_r', 'cristal_gelo', 'pedra_gelo', 'ped4', 'arb3'], 13, 2.6, 1)
    c.espalha(['ped6', 'ped9', 'arb6', 'arb7'], 30, 1.3, chao=True)
    return c

def c_jardim():
    c = Cena('jardim', 11)
    linha(c.rv, [(22, -1), (22, 27)], 1.6); linha(c.rv, [(-1, 13), (45, 13)], 1.6)
    blob(c.gv, 22, 13, 4, 2, .15)
    blob(c.wv, 33, 20, 2.6, 1, .2); blob(c.wv, 9, 6, 2.2, 1, .2)
    c.poe('well_hay_1', 22, 14, 2)
    for x, y in [(18, 11), (26, 11), (18, 16), (26, 16), (14, 11), (30, 11), (14, 16), (30, 16)]: c.poe('canteiro', x, y, 2)
    for x, y in [(10, 11), (34, 15), (20, 21), (20, 5)]: c.poe('bench_1', x, y, 2)
    c.reserva(17, 10, 28, 17)
    terra_sob(c, borda_arvores(c, ['arv_r1', 'arv_r2', 'arv_r3', 'arv_r1', 'arv_r2', 'arb3'], 18, 3, 2.6))
    c.espalha(['arb1', 'arb3', 'arb4', 'arv_r3'], 8, 3, 1)
    for _ in range(3): c.espalha(['florv0', 'florv1', 'florv2', 'florb0', 'florb1', 'florb2', 'flor_sv1', 'flor_sv2', 'flor_sv3'], 40, 1.05, chao=True)
    return c

def c_dojo():
    c = Cena('dojo', 13)
    blob(c.gv, 22, 14, 7.5, 2, .12)
    linha(c.rv, [(-1, 14), (15, 14)], 1.6)
    c.predio('house_azul', 22, 6, 11, 7)
    for x, y in [(15, 10), (29, 10), (15, 18), (29, 18)]: c.poe('tocha', x, y, 1)
    for x, y in [(17, 11), (27, 11), (17, 17), (27, 17)]: c.poe('chopped_tree_1', x, y, 2)
    for n, x, y in [('fireplace_1', 22, 17), ('crate_water_1', 13, 8), ('barrel_small_empty', 31.5, 8), ('caixa_r', 33, 9), ('table_medium_1', 12, 18)]: c.poe(n, x, y, 1)
    c.reserva(18, 12, 27, 16)
    terra_sob(c, borda_arvores(c, ['arv_r1', 'arv_r2', 'arv_r3'], 18, 3, 2.6))
    c.espalha(['arb1', 'arb3', 'ped4', 'ped1'], 8, 3, 1, perto=lambda x, y: math.hypot(x - 22, y - 14) > 8)
    c.espalha(FL_CHAO, 36, 1.1, chao=True, perto=lambda x, y: math.hypot(x - 22, y - 14) > 7.5)
    return c

def c_usina():
    c = Cena('usina', 15)
    blob(c.gv, 22, 13, 12, 2, .1)
    for x in range(6, 39):
        for y in range(4, 23): c.gv[y, x] = 2
    linha(c.rv, [(39, 13), (45, 13)], 1.6)
    c.METAL = (7, 5, 38, 23)
    c.predio('maquina', 20.5, 12, 3, 2); c.predio('maquina', 23.5, 12, 3, 2)
    TOR = [(10, 8), (34, 8), (10, 21), (34, 21)]
    for x, y in TOR: c.poe('torre', x, y, 2)
    c.FIOS = [((10, 8), (34, 8)), ((10, 21), (34, 21)), ((10, 8), (10, 21)), ((34, 8), (34, 21)), ((10, 8), (-1, 11)), ((34, 21), (45, 24))]
    for x in range(5, 39, 3): c.poe('cerca', x + 1.5, 3, 3); c.poe('cerca', x + 1.5, 23, 3)
    for y in range(4, 24, 2):
        c.poe('cerca_v', 5.2, y, 1)
        if not 11 <= y <= 15: c.poe('cerca_v', 39, y, 1)
    for n, x, y in [('crate_large_empty', 15, 16), ('crate_medium_closed', 16, 16), ('barrel_small_empty', 28, 16), ('barrel_small_empty', 29, 16.6), ('sign_1', 41, 11), ('crate_medium_closed', 30, 9)]: c.poe(n, x, int(y), 1)
    terra_sob(c, borda_arvores(c, ['arv_r1', 'arv_r2'], 8, 2, 3))
    c.espalha(FL_CHAO, 18, 1.2, chao=True, perto=lambda x, y: not (5 <= x <= 39 and 3 <= y <= 23))
    return c

def c_montanha():
    c = Cena('montanha', 17)
    for y in range(CH + 1):
        for x in range(CW + 1): c.gv[y, x] = 2
    for _ in range(9): blob(c.gv, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.5, 3), 1, .6)
    linha(c.wv, [(30, -1), (28, 6), (31, 12), (27, 18), (29, 27)], 1.8)
    linha(c.rv, [(-1, 9), (12, 11), (26, 9)], 1.4); linha(c.rv, [(33, 10), (40, 6), (45, 6)], 1.4); linha(c.rv, [(14, 11), (12, 20), (6, 27)], 1.2)
    c.TEXTURA = True
    c.DOCA = [(26 * T, 9 * T - 2, 33 * T, 10 * T + 6)]
    c.reserva(24, 8, 35, 12)   # nada em cima da ponte nem na cabeceira
    c.espalha(['arv_r3'], 9, 4, 2)
    c.espalha(['pedra_r', 'ped4', 'pedra_ard', 'rocha_grande', 'pedra_alta', 'pedra_obst', 'ped2', 'pedra_marrom'], 26, 2.4, 2)
    c.espalha(['ped6', 'ped9', 'ped6', 'pedrinha_d', 'pedrinha_d2', 'arb7'], 110, .9, chao=True)
    return c

def c_escura():
    c = Cena('escura', 19)
    for x, y, r in [(12, 8, 3.4), (18, 11, 2.4), (30, 16, 3.6), (36, 9, 2.6), (8, 19, 2.8), (24, 21, 2)]: blob(c.wv, x, y, r, 1, .35)
    linha(c.rv, [(16, 27), (16, 17), (22, 15)], 1.4)
    for _ in range(18): blob(c.gp, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.6, 3.4), 1, .6)
    c.espalha(['arv_seca', 'arv_seca2'], 8, 4.5, 2)
    borda_arvores(c, ['arv_r1', 'arv_r2', 'arv_r3'], 14, 3, 3)
    c.espalha(['arb1', 'chopped_tree_1', 'folhas_r'], 10, 2.6, 1)
    c.espalha(['plant_2', 'plant_2', 'arb6', 'arb7', 'ped6'], 46, 1.0, chao=True)
    return c

def c_lago():
    c = Cena('lago', 21)
    for x, y, r in [(22, 12, 7.5), (14, 14, 4.2), (30, 14, 4.5), (22, 18, 4)]: blob(c.wv, x, y, r, 1, .22)
    c.DOCA = [(21 * T, 3 * T + 6, 23 * T, 8 * T)]
    linha(c.rv, [(22, -1), (22, 3)], 1.4); linha(c.rv, [(45, 13), (36, 13)], 1.4)
    c.reserva(20, 0, 24, 4)
    for n, x, y in [('crate_water_1', 24, 3), ('barrel_small_empty', 20, 3)]: c.poe(n, x, y, 1)
    terra_sob(c, borda_arvores(c, ['arv_r1', 'arv_r2', 'arv_r3'], 14, 2, 3))
    c.espalha(['arb1', 'arb3', 'pedra_r', 'ped4', 'tronco_r', 'arb4', 'rocha_red'], 12, 2.6, 1)
    c.espalha(['plant_2', 'arb5', 'arb6', 'arb7', 'ped6', 'florb0'], 40, 1.1, chao=True)
    return c

def c_vale():
    c = Cena('vale', 23, 'deserto')
    blob(c.wv, 22, 12, 2.6, 1, .25)
    linha(c.rv, [(6, -1), (10, 7), (17, 13)], 1.4); linha(c.rv, [(45, 13), (27, 13)], 1.4)
    for x, y in [(18.5, 10), (25.5, 9), (24, 16), (19.5, 16)]: c.poe('palmeira', x, y, 1)
    c.espalha(['palmeira_p', 'cacto', 'cacto', 'rocha_d', 'rocha_d2', 'palmeira'], 18, 3, 2)
    c.espalha(['pedrinha_d', 'pedrinha_d2', 'cacto_p', 'arb_d', 'osso'], 40, 1.3, chao=True)
    return c

def c_vulcao():
    c = Cena('vulcao', 25, 'cinza')
    LV = [(6, 4, 5, 3), (30, 3, 6, 4), (16, 15, 4, 3), (33, 17, 5, 4), (5, 19, 3, 3)]
    for r in LV: c.lava(*r)
    linha(c.rv, [(-1, 12), (12, 12)], 1.4)
    for x0, y0, w, h in LV:   # labaredas saindo da lava
        c.OBJ.append(('fogo', int((x0 + w / 2) * T - LIB['fogo'][0].width / 2), int((y0 + h - .6) * T - LIB['fogo'][1])))
    c.espalha(['arv_seca', 'arv_seca2'], 6, 5, 2)
    c.espalha(['rocha_lava', 'pedra_verm', 'rochedo_verm', 'tronco_fogo', 'rocha_red_v', 'espinhos', 'rocha_c', 'rocha_lava'], 14, 3, 2)
    c.espalha(['espinho', 'rocha_c2', 'osso', 'cranio', 'arb_c'], 30, 1.4, chao=True)
    return c

def c_dormir(nome):
    """Mapa de dormir: uma cama para cada Pokémon que dorme nesse tipo de lugar, em fileiras arrumadas."""
    kind = {'caverna': 'pedra'}.get(nome, 'normal')
    c = Cena(nome, 41 + len(nome), kind)
    if nome == 'caverna': c.TEXTURA = True
    c.FOTO = {'ninhos': 'FloweryGrass', 'beira': 'FloweryGrass', 'celeiro': 'FloweryGrass', 'tocas': 'FloweryGrass'}.get(nome)
    if nome == 'celeiro': linha(c.rv, [(22, 27), (22, 24.5)], 1.4)
    elif nome == 'beira': linha(c.rv, [(-1, 24.5), (24, 24.5)], 1.4)
    else: linha(c.rv, [(-1, 24.5), (45, 24.5)], 1.4)
    if kind == 'normal':
        for _ in range(10): blob(c.gp, c.rr.randrange(CW), c.rr.randrange(CH), c.rr.uniform(1.4, 3), 1, .6)
    y0 = 2 * T + 8
    if nome == 'beira':
        for y in range(0, 6):
            for x in range(0, CW + 1): c.wv[y, x] = 1
        for x in range(0, CW + 1, 1): c.wv[6, x] = 1 if c.rr.random() < .5 else 0
        y0 = 8 * T
    lista = sorted(QD.get(nome, []), key=lambda t: t[2])
    if nome == 'celeiro':   # o abrigo de madeira com baias, em fileiras retas
        fil = [[]]
        for t in [t for t in lista if t[3] == 'baia']:
            if fil[-1] and sum(int(x[1] * 1.3) + 6 for x in fil[-1]) + int(t[1] * 1.3) + 6 > 620: fil.append([])
            fil[-1].append(t)
        y = y0
        for i, f in enumerate(fil):
            extra = max(0, max(t[2] for t in f) - 26) + 12   # celeiro alto, com telhado de verdade
            im, centros, pe = AB.estabulo([int(t[1] * 1.3) + 6 for t in f], 'madeira', seed=i + 3, extra=extra)
            nm = f'cel_{i}'; add(nm, im, 22); EXTRA_ESTAB['estab_' + nm] = extra
            x = (CW * T - im.width) // 2; c.OBJ.append(('estab_' + nm, x, y)); LIB['estab_' + nm] = LIB[nm]
            for ty in range(y // T, (y + 34 + extra) // T + 1):
                for tx in range(x // T, (x + im.width) // T + 1): c.bloq[ty, tx] = 1
            for ty in range((y + 34 + extra) // T, (y + im.height + 4) // T + 1):
                for tx in range(x // T, (x + im.width) // T + 1): c.LIVRE.add((tx, ty))
            for t, cx in zip(f, centros): c.BAIAS.append([t[0], x + cx, y + pe + (8 if 'Mamoswine' in t[0] else 0), 'baia'])
            y += im.height + 14
    # ---- celeiro: guardas no chão e o Aegislash de vigia ----
    outros = [t for t in lista if t[3] != 'baia']
    guardas = [t for t in outros if t[3] == 'guarda']
    est = [o for o in c.OBJ if o[0].startswith('estab_')]
    for yy_ in range(12, 20):
        for xx_ in range(12, 33): c.rv[yy_, xx_] = 1
    for x in range(12, 33, 3): c.poe('cerca', x + 1.5, 12, 3); c.poe('cerca', x + 1.5, 19, 3)
    for y in range(13, 20, 2): c.poe('cerca_v', 12 + .2, y, 1); c.poe('cerca_v', 33 - .2, y, 1)
    for n, x, y in [('haystack_2', 15, 15), ('haystack_2', 29, 16), ('barrel_small_empty', 19, 17), ('sack_3', 26, 14), ('nmp_tronco', 22.5, 17.5)]: c.poe(n, x, y, 2)
    for n, x, y in [('haystack_2', 7, 12), ('haystack_2', 8.5, 13.5), ('barrel_small_empty', 36, 12), ('barrel_small_empty', 37, 13), ('nmp_toco', 37, 16), ('sack_3', 7, 16)]: c.poe(n, x, y, 2)
    terra_sob(c, borda_arvores(c, ['arv_r2', 'arv_r3', 'arv_r1'], 14, 3, 3.2))
    fg = []
    for t, bx in zip(guardas, [(290, 334, 430, 360), (560, 200, 660, 310), (60, 200, 180, 310), (440, 334, 540, 360)]): cama_em(c, t, *acha_ponto(c, bx, t[1], fg, 60))
    for t in outros:
        if t[3] == 'vigia':
            o = est[0]; c.BAIAS.append([t[0], o[1] + 18, o[2] + LIB[o[0]][0].height + 14, 'chao'])
    if kind == 'normal': c.espalha(FL_CHAO, 26, 1.1, chao=True)
    return c

# ---------- peças do Drive para os lugares de dormir ----------
_NMP = '/home/claude/packs2/nature/'
def _corte(path, box, esc=1):
    im = Image.open(path).convert('RGBA').crop((box[0], box[1], box[0] + box[2], box[1] + box[3]))
    return im.resize((im.width * esc, im.height * esc), Image.NEAREST) if esc != 1 else im
def _cav(nome, w):   # pack de cavernas reduzido para o pixel dos mapas
    import glob
    im = Image.open(glob.glob('/home/claude/packs2/cave/*/Tiles/')[0] + nome).convert('RGBA'); h = round(im.height * w / im.width)
    sm = im.resize((w, h), Image.LANCZOS); a = sm.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    out = sm.convert('RGB').quantize(24, method=Image.Quantize.MEDIANCUT).convert('RGB').convert('RGBA'); out.putalpha(a); return out
for _n, _b in {'nmp_fern0': (70, 88, 22, 22), 'nmp_fern1': (96, 90, 27, 21), 'nmp_fern2': (38, 85, 17, 20), 'nmp_fern3': (160, 80, 31, 31)}.items():
    _im = _corte(_NMP + 'Nature_MP_Smaller_Plants.png', _b, 2); add(_n, _im, _im.height - 3); NATIVO.add(_n)
for _i, _b in enumerate([(1, 86, 11, 8), (21, 81, 10, 9), (1, 96, 31, 15), (38, 85, 17, 20)]):
    _im = _corte(_NMP + 'Nature_MP_Smaller_Plants.png', _b); add(f'nmp_tufo{_i}', _im, _im.height - 1); NATIVO.add(f'nmp_tufo{_i}')
for _i, _b in enumerate([(97, 65, 14, 15), (114, 65, 11, 15), (130, 65, 14, 15), (146, 65, 12, 15), (162, 65, 14, 15)]):
    _im = _corte(_NMP + 'Nature_MP_Smaller_Plants.png', _b); add(f'nmp_flor{_i}', _im, _im.height - 1); NATIVO.add(f'nmp_flor{_i}')
for _i, _b in enumerate([(18, 18, 20, 11), (1, 32, 44, 15), (48, 17, 32, 27)]):
    _im = _corte(_NMP + 'Nature_MP_Rocks.png', _b); add(f'nmp_pedra{_i}', _im, _im.height - 3); NATIVO.add(f'nmp_pedra{_i}')
_im = _corte(_NMP + 'Nature_MP_Stumps.png', (292, 1, 43, 30), 2); add('nmp_troncog', _im, _im.height - 9); NATIVO.add('nmp_troncog')
_im = _corte(_NMP + 'Nature_MP_Stumps.png', (246, 1, 35, 31), 2); add('nmp_troncog2', _im, _im.height - 9); NATIVO.add('nmp_troncog2')
for _n, _f, _w in [('cav_talus', 'Greyrock_Formations/talus_fan.png', 110), ('cav_talus_p', 'Greyrock_Formations/talus_fan.png', 70), ('cav_espinho', 'Greyrock_Formations/stalagmite_spire.png', 52),
                   ('cav_pilar', 'Greyrock_Formations/limestone_pillar.png', 44), ('cav_pilar_m', 'Greyrock_Formations/limestone_pillar.png', 32), ('cav_pilar_p', 'Greyrock_Formations/limestone_pillar.png', 24)]:
    _im = _cav(_f, _w); add(_n, _im, _im.height - 6); NATIVO.add(_n)

def bloqueia(c, nome, x, y):
    im, b = LIB[nome]; ty = (y + b) // T
    for tx in range((x + im.width // 5) // T, (x + im.width * 4 // 5) // T + 1):
        if 0 <= ty < CH and 0 <= tx < CW: c.bloq[ty, tx] = 1
def obj_em(c, nome, x, y, bloq=True):
    c.OBJ.append((nome, int(x), int(y)))
    if bloq: bloqueia(c, nome, int(x), int(y))
def cama_em(c, t, px, py, tipo='chao', extra=()):
    c.BAIAS.append([t[0], int(px), int(py), tipo] + list(extra))
    for tx in range(int(px - t[1] / 2) // T, int(px + t[1] / 2) // T + 1): c.LIVRE.add((tx, int(py) // T))
def ok_pt(c, px, py, w):
    tx, ty = int(px) // T, int(py) // T
    if not (1 <= ty < CH - 1 and 0 <= tx < CW) or (tx, ty) in c.LIVRE or c.rv[ty, tx]: return False
    for o in c.OBJ:   # nada escondido atrás da copa de uma árvore
        if o[0].startswith(('arv', 'palmeira', 'nmp_tronco')):
            im, b = LIB[o[0]]
            if o[1] - w / 3 < px < o[1] + im.width + w / 3 and o[2] < py + 10 < o[2] + b + 14: return False
    return all(0 <= int(px + d) // T < CW and c.livre(int(px + d) // T, ty) and not c.rv[ty, int(px + d) // T] and not c.rv[ty - 1, int(px + d) // T] for d in (-w / 2, -w / 4, 0, w / 4, w / 2))
def acha_ponto(c, box, w, feitos, dist=56, tent=1500, perto=None):
    x0, y0, x1, y1 = box
    for k in range(tent):
        px, py = c.rr.randint(int(x0), int(x1)), c.rr.randint(int(y0), int(y1))
        if not ok_pt(c, px, py, w) or (perto and not perto(px, py)): continue
        if any(math.hypot(px - a, (py - b) * 1.3) < dist * (1 - k / tent / 2) for a, b in feitos): continue
        feitos.append((px, py)); return px, py
    print('SEM LUGAR', c.nome, w); feitos.append((x0, y0)); return x0, y0
def arvores(c, usadas):
    out = []
    for o in c.OBJ:
        if o[0] in ('arv_r1', 'arv_r2', 'arv_r3') and o not in usadas:
            im, b = LIB[o[0]]
            if not (o[2] >= -4 and 30 <= o[1] + im.width / 2 <= CW * T - 30): continue
            # nenhuma outra árvore na frente cobrindo a copa
            if any(q is not o and q[0].startswith('arv') and abs(q[1] - o[1]) < 56 and 0 < q[2] - o[2] < 70 for q in c.OBJ): continue
            out.append(o)
    c.rr.shuffle(out); return out
def camas_area(c):
    """Quem dorme nesta área (moradores e quem vem de fora à noite): cada um no seu jeito."""
    lista = QD.get(c.nome, [])
    if not lista: return
    por = {}
    for t in lista: por.setdefault(t[3], []).append(t)
    feitos = [(b[1], b[2]) for b in c.BAIAS]; usadas = []
    # copas: aves e macacos na árvore, meio escondidos pelas folhas
    for tipo in ('arvore', 'pendurado'):
        for t in por.get(tipo, []):
            arv = arvores(c, usadas)
            if tipo == 'pendurado':   # pendurado de cabeça para baixo: a árvore não pode estar na borda de baixo
                arv = [o for o in arv if 30 < o[1] + LIB[o[0]][0].width / 2 < CW * T - 30 and o[2] < CH * T - 150] or \
                      sorted([o for o in c.OBJ if o[0] in ('arv_r1', 'arv_r2', 'arv_r3') and 30 < o[1] + 37 < CW * T - 30 and o[2] < CH * T - 150], key=lambda o: -o[2])
            if not arv: print('SEM ARVORE', c.nome, t[0]); continue
            o = arv[0]; usadas.append(o); im, b = LIB[o[0]]; cx = o[1] + im.width / 2
            if tipo == 'arvore': c.BAIAS.append([t[0], int(cx + c.rr.randint(-8, 8)), int(o[2] + im.height * .46), 'arvore', o[2] + b + 2])
            else: c.BAIAS.append([t[0], int(cx + (12 if cx < CW * T / 2 else -14)), int(o[2] + im.height * .52), 'pendurado', o[2] + b + 2])
    for t in por.get('pe', []):   # ao pé de uma árvore, como guerreiro descansando
        for o in arvores(c, usadas):
            im, b = LIB[o[0]]; px, py = o[1] + im.width / 2 + 20, o[2] + b + 3
            if ok_pt(c, px, py, t[1]) and o[2] + b < CH * T - 20: usadas.append(o); cama_em(c, t, px, py); break
        else:
            for o in c.OBJ:
                if o[0] in ('arv_r1', 'arv_r2', 'arv_r3') and -20 < o[1] < CW * T - 40 and o[2] + LIB[o[0]][1] < CH * T - 20:
                    im, b = LIB[o[0]]; cx_ = o[1] + im.width / 2; px, py = cx_ + (22 if cx_ < CW * T / 2 else -22), o[2] + b + 4
                    if c.livre(int(px) // T, int(py) // T) and not c.rv[int(py) // T, int(px) // T]: cama_em(c, t, px, py); break
    for t in por.get('tronco', []):   # tronco oco: só os olhos lá dentro
        lw, lh = LIB['nmp_troncog'][0].size
        px, py = acha_ponto(c, (80, 90, CW * T - 120, CH * T - 40), lw, feitos, 90)
        x, y = int(px - lw / 2), int(py - LIB['nmp_troncog'][1]); obj_em(c, 'nmp_troncog', x, y)
        jo = 'Joltik' in t[0]; c.FAISCA = getattr(c, 'FAISCA', None) or (1 if jo else None); c.BAIAS.append([t[0], x + 16, y + 42, 'tronco', y + LIB['nmp_troncog'][1] + 1, '#5ac8ff' if jo else '#7ef0de', 1 if jo else 0])
    enc = por.get('encosto', [])
    if enc:   # encostados num tronco caído
        lw = LIB['nmp_troncog2'][0].width + 40
        px, py = acha_ponto(c, (80, 90, CW * T - 120, CH * T - 40), lw, feitos, 90)
        x, y = int(px - lw / 2 + 20), int(py - LIB['nmp_troncog2'][1]); obj_em(c, 'nmp_troncog2', x, y)
        for k_, t in enumerate(enc): cama_em(c, t, x + 14 + k_ * 44, y + LIB['nmp_troncog2'][1] + 6)
    fl = por.get('flor', [])
    if fl:   # um jardinzinho só de flores
        cx, cy = acha_ponto(c, (140, 120, CW * T - 140, CH * T - 90), 60, [], 0); f2 = []
        for t in fl: cama_em(c, t, *acha_ponto(c, (cx - 120, cy - 60, cx + 120, cy + 60), t[1], f2 + feitos, 46))
        feitos += f2
        for k_ in range(90):
            x, y = cx + c.rr.randint(-150, 150), cy + c.rr.randint(-80, 80)
            if c.livre(x // T, y // T) and not c.rv[y // T, x // T]: c.CHAO.append((f'nmp_flor{k_ % 5}', x, y))
    mt = por.get('mato', [])
    if mt:   # matagalzinho: mato alto e graminhas em volta
        cx, cy = acha_ponto(c, (140, 120, CW * T - 140, CH * T - 90), 60, feitos, 160); f2 = []
        for t in mt:
            px, py = acha_ponto(c, (cx - 100, cy - 50, cx + 100, cy + 50), t[1], f2 + feitos, 54); cama_em(c, t, px, py)
            for dx, dy in [(-30, -6), (26, -4)]: obj_em(c, f'nmp_fern{c.rr.randrange(4)}', px + dx - 22, py + dy - 40, bloq=False)
        feitos += f2
        for k_ in range(40):
            x, y = cx + c.rr.randint(-130, 130), cy + c.rr.randint(-70, 70)
            if c.livre(x // T, y // T) and not c.rv[y // T, x // T]: c.CHAO.append((f'nmp_tufo{k_ % 4}', x, y))
    for t in por.get('pedra', []):   # dragões ao lado das rochas
        rochas = [o for o in c.OBJ if o[0] in ('pedra_alta', 'rocha_grande', 'pedra_obst', 'rocha_d', 'rocha_d2')]; c.rr.shuffle(rochas); ok = 0
        for o in rochas:
            im, b = LIB[o[0]]
            for lado in (1, -1):
                px, py = o[1] + im.width / 2 + lado * (im.width / 2 + t[1] / 2 + 2), o[2] + b + 2
                if ok_pt(c, px, py, t[1]) and 40 < px < CW * T - 60 and py > 50 and all(math.hypot(px - a, py - b2) > 60 for a, b2 in feitos): cama_em(c, t, px, py); feitos.append((px, py)); ok = 1; break
            if ok: break
        if not ok: cama_em(c, t, *acha_ponto(c, (60, 60, CW * T - 60, CH * T - 40), t[1], feitos, 70))
    ld = por.get('lider', [])
    if ld:   # pilares de pedra soltos, como na natureza
        PIL = [('cav_pilar', -70, -46), ('cav_pilar_m', 54, -40), ('cav_pilar_p', -18, -58), ('cav_pilar_m', 80, 8), ('cav_pilar_p', -90, 6)]
        def cabe_pil(cx, cy):
            for yy in range(int(cy - 60) // T, int(cy + 16) // T + 1):
                for xx in range(int(cx - 96) // T, int(cx + 90) // T + 1):
                    if not (0 <= xx < CW and 0 <= yy < CH) or c.rv[yy, xx]: return False
            return all(c.livre(int(cx + dx) // T, int(cy + dy) // T) for _, dx, dy in PIL) and all(math.hypot(cx - a, cy - b) > 90 for a, b in feitos)
        for k_ in range(8000):
            cx, cy = c.rr.randint(130, CW * T - 130), c.rr.randint(110, CH * T - 40)
            if cabe_pil(cx, cy) and (k_ > 4000 or (ok_pt(c, cx - 24, cy, 40) and ok_pt(c, cx + 26, cy + 6, 40))): break
        else: print('PILARES SEM LUGAR')
        feitos.append((cx, cy))
        for nm, dx, dy in PIL:
            im, b = LIB[nm]; obj_em(c, nm, cx + dx - im.width // 2, cy + dy - b)
        for k_, t in enumerate(ld): cama_em(c, t, cx - 24 + k_ * 50, cy + 6 * k_)
    for t in por.get('margem', []):   # na beira d'água, entre plantas
        def perto_agua(px, py):
            tx, ty = int(px) // T, int(py) // T
            return any(any(corners(c.wv, tx + dx, ty + dy)) for dx in (-1, 0, 1) for dy in (-2, -1, 1, 2) if 0 <= tx + dx < CW and 0 <= ty + dy < CH)
        px, py = acha_ponto(c, (30, 50, CW * T - 30, CH * T - 30), t[1], feitos, 74, 4000, perto_agua); cama_em(c, t, px, py)
        for dx in (-34, 30): obj_em(c, f'nmp_fern{c.rr.randrange(4)}', px + dx - 20, py - 42 + c.rr.randint(-4, 4), bloq=False)
    g = por.get('gerador', [])
    if g:   # juntinhos ao lado do gerador
        o = [o for o in c.OBJ if o[0] == 'maquina'][0]; im, b = LIB[o[0]]
        x, y = o[1] + im.width + 14, o[2] + b - 2
        if not ok_pt(c, x + 20, y, 60): x, y = o[1] - 38, o[2] + b - 2
        for t in g: cama_em(c, t, x, y); x += max(14, int(t[1] * .45))
        c.FAISCA = 1
    for k_, t in enumerate(por.get('torre', [])):
        o = sorted([o for o in c.OBJ if o[0] == 'torre'], key=lambda o: o[1])[k_ % 4]; im, b = LIB[o[0]]
        px, py = o[1] + im.width / 2 + 34, o[2] + b + 6
        if not ok_pt(c, px, py, t[1]): px, py = acha_ponto(c, (o[1] - 80, o[2] + b - 20, o[1] + 120, o[2] + b + 60), t[1], feitos, 60)
        cama_em(c, t, px, py); c.FAISCA = 1
    for t in por.get('isolada', []): cama_em(c, t, *acha_ponto(c, (60, 60, CW * T - 60, CH * T - 40), t[1], feitos, 140))
    for t in por.get('pedras', []):   # Garchomp na sombra das pedras
        px, py = acha_ponto(c, (100, 120, CW * T - 140, CH * T - 40), 120, feitos, 160)
        obj_em(c, 'rocha_d', px - 62, py - LIB['rocha_d'][1] - 4); obj_em(c, 'rocha_d2', px + 26, py - LIB['rocha_d2'][1] - 2); cama_em(c, t, px, py)
    for t in por.get('palmeira', []):   # Krookodile na sombra da palmeira
        px, py = acha_ponto(c, (100, 120, CW * T - 140, CH * T - 40), 100, feitos, 160)
        im, b = LIB['palmeira']; obj_em(c, 'palmeira', px - im.width // 2 - 18, py - b - 2); cama_em(c, t, px + 10, py + 4)
    for t in por.get('zen', []) + por.get('areia', []) + por.get('chao', []):
        cama_em(c, t, *acha_ponto(c, (60, 80, CW * T - 60, CH * T - 40), t[1], feitos, 100), 'zen' if t[3] == 'zen' else 'chao')

CENAS = [c_centro, c_floresta, c_campo, c_neve, c_jardim, c_dojo, c_usina, c_montanha, c_escura, c_lago, c_vale, c_vulcao]
CENAS += [lambda: c_dormir('celeiro')]

import reserva_abrigos as AB
TIRAVEIS = ('arv', 'arb', 'flor', 'ped', 'plant', 'cogu', 'tronco_obst', 'tronco_r', 'tronco_c', 'galho', 'mato', 'folhas', 'chopped', 'rocha_d', 'rocha_red', 'rocha_c', 'rochedo', 'espinhos', 'cacto', 'palmeira', 'haystack', 'sack', 'barrel', 'crate', 'caixa', 'sign')
EXTRA_ESTAB = {}
def acha_lugar(c, W_, H_, margem=1, livre=True):
    """Canto livre do mapa (em px) para um bloco W_ x H_: sem estrada, água, lava, prédio nem área reservada.
       Árvores, arbustos, flores e pedras no caminho podem sair. Devolve (x, y, objetos a tirar)."""
    caixas = []
    for i, (on, ox, oy) in enumerate(c.OBJ):
        im = LIB[on][0]; caixas.append((i, on, ox, oy, ox + im.width, oy + im.height))
    melhor = None
    for py in range(2 * T, CH * T - H_ - margem * T, 8):
        for px in range(margem * T, CW * T - W_ - margem * T, 8):
            ok = True; tx0, ty0, tx1, ty1 = px // T, py // T, (px + W_ - 1) // T, (py + H_ - 1) // T
            for ty in range(ty0, ty1 + 1):
                for tx in range(tx0, tx1 + 1):
                    if (livre and (tx, ty) in c.LIVRE) or any(corners(c.wv, tx, ty)) or (c.rv[ty, tx] or c.rv[ty + 1, tx + 1] or c.rv[ty, tx + 1] or c.rv[ty + 1, tx]): ok = False; break
                if not ok: break
            if not ok: continue
            if any(lx * T - 12 < px + W_ and px < (lx + lw) * T + 12 and ly * T - 12 < py + H_ and py < (ly + lh) * T + 12 for lx, ly, lw, lh in c.LAVA): continue
            tira = []
            for i, on, x0, y0, x1, y1 in caixas:
                if x0 < px + W_ and px < x1 and y0 < py + H_ and py < y1:
                    if on.startswith(TIRAVEIS): tira.append(i)
                    else: ok = False; break
            if not ok: continue
            # fora da área bloqueada por algo que não sai (bloq sem objeto removível em cima)
            sc = len(tira) * 10 + abs(px + W_ / 2 - CW * T / 2) / 60 + abs(py + H_ / 2 - CH * T / 2) / 60
            if melhor is None or sc < melhor[0]: melhor = (sc, px, py, tira)
    return melhor
def tira_objs(c, idx):
    for i in sorted(idx, reverse=True):
        on, ox, oy = c.OBJ[i]; im, b = LIB[on]; cy = int((oy + b) / T) - 1; cx = int((ox + im.width / 2) / T)
        for k in (-1, 0, 1):
            if 0 <= cy < CH and 0 <= cx + k < CW: c.bloq[cy, cx + k] = 0
        del c.OBJ[i]
def poe_abrigos(c, mor):
    lista = mor.get(c.nome, []); grandes = mor.get('_grandes', {}).get(c.nome, [])
    if lista:
        est = AB.ESTILO_AREA.get(c.nome, 'madeira'); lista = sorted(lista, key=lambda t: t[2]); fila = [lista]; n = 0
        while fila:   # cada fileira vai para o melhor canto livre; se não couber, divide em duas
            f = fila.pop(0)
            if sum(t[1] for t in f) > 230 and len(f) > 1:
                h = len(f) // 2; fila[0:0] = [f[:h], f[h:]]; continue
            extra = max(0, max(t[2] for t in f) - 26) + 12   # celeiro alto, com telhado de verdade
            im, centros, pe = AB.estabulo([t[1] for t in f], est, seed=n + 3, extra=extra)
            m = acha_lugar(c, im.width, im.height + 6) or acha_lugar(c, im.width, im.height + 6, livre=False)
            if not m:
                if len(f) > 1: h = len(f) // 2; fila[0:0] = [f[:h], f[h:]]; continue
                print('SEM LUGAR PARA A BAIA', c.nome, f[0][0]); continue
            _, x, y, tira = m; tira_objs(c, tira)
            nome = f'estab_{c.nome}_{n}'; n += 1; add(nome, im, 22); NATIVO.add(nome); c.OBJ.append((nome, x, y)); EXTRA_ESTAB[nome] = extra
            for ty in range(y // T, (y + 34 + extra) // T + 1):
                for tx in range(x // T, (x + im.width - 1) // T + 1):
                    if 0 <= ty < CH and 0 <= tx < CW: c.bloq[ty, tx] = 1
            for ty in range((y + 34 + extra) // T, (y + im.height + 6) // T + 1):   # chão das baias: nada novo nasce ali
                for tx in range(x // T, (x + im.width - 1) // T + 1): c.LIVRE.add((tx, ty))
            for t, cx in zip(f, centros): c.BAIAS.append([t[0], x + cx, y + pe + (8 if 'Mamoswine' in t[0] else 0), 'baia'])
    for r, tipo in grandes:
        im = AB.toca_img() if tipo == 'toca' else AB.buraco_img(); nome = tipo
        add(nome, im, im.height - 4 if tipo == 'toca' else im.height); NATIVO.add(nome)
        m = acha_lugar(c, im.width, im.height + 8) or acha_lugar(c, im.width, im.height + 8, livre=False)
        if not m: print('SEM LUGAR', tipo, c.nome); continue
        _, px, py, tira = m; tira_objs(c, tira)
        if tipo == 'toca':
            c.OBJ.append((nome, px, py)); c.BAIAS.append([r, px + 71, py + 86, 'toca'])
            for ty in range(py // T, (py + 80) // T + 1):
                for tx in range((px + 4) // T, (px + 136) // T + 1):
                    if 0 <= ty < CH and 0 <= tx < CW: c.bloq[ty, tx] = 1
        else:
            c.CHAO.append((nome, px, py)); c.BAIAS.append([r, px + 35, py + 22, 'buraco'])
            for ty in range((py + 8) // T, (py + 32) // T + 1):
                for tx in range(px // T, (px + 70) // T + 1):
                    if 0 <= ty < CH and 0 <= tx < CW: c.LIVRE.add((tx, ty))

def exportar(prev=False):
    import glob
    os.makedirs('img/reserva/o', exist_ok=True)
    for f in glob.glob('img/reserva/*.png') + glob.glob('img/reserva/o/*.png'): os.remove(f)
    out = {'w': CW * T, 'h': CH * T, 't': T, 'cenas': {}, 'tam': {}}
    global MOR, QD; MOR = AB.moradores(); QD = AB.quem_dorme()
    for fn in CENAS:
        c = fn()
        if c.nome not in AB.NOMES_DORME: camas_area(c)
        base = c.montar(); base.save(f'img/reserva/{c.nome}.png', optimize=True)
        d = c.dados(); out['cenas'][c.nome] = d
        for nome, x, y in c.OBJ:
            k = nome + ('-' + CORES[c.nome][0] if c.nome in CORES else '')
            if k not in out['tam']:
                im = sprite(nome, c.nome)
                if nome in ANIM:
                    fs, ms = ANIM[nome]; tira = Image.new('RGBA', (im.width * len(fs), im.height))
                    if c.nome in CORES and nome not in NATIVO: fs = [hsv_fn(q, CORES[c.nome][1]) for q in fs]
                    for i_, q in enumerate(fs): tira.alpha_composite(q, (i_ * im.width, 0))
                    tira.save(f'img/reserva/o/{k}.png', optimize=True); out['tam'][k] = [im.width, im.height, len(fs), ms]
                else:
                    im.save(f'img/reserva/o/{k}.png', optimize=True); out['tam'][k] = [im.width, im.height]
        if prev:
            p = base.copy()
            for nome, x, y in sorted(c.OBJ, key=lambda o: o[2] + LIB[o[0]][1]):
                im = sprite(nome, c.nome); p.alpha_composite(im, (x, y)) if x >= 0 and y >= 0 else p.paste(im, (x, y), im)
            p.save(f'/tmp/cena_{c.nome}.png')
        print(c.nome, len(c.OBJ), 'objetos')
    import reserva_colisao; reserva_colisao.aplica(out)   # paredes invisíveis no contorno exato de cada item (Bruno, 30/12)
    json.dump(out, open('tools/reserva.json', 'w'), separators=(',', ':'))

if __name__ == '__main__':
    import sys
    exportar(prev='previa' in sys.argv or True)
