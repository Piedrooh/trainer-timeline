#!/usr/bin/env python3
"""Monta o mapa da Reserva do Professor Willow (Rancho).
Peças: The Fan-tasy Tileset (Free) de Ventilatore, Serene Village de LimeZu (CC BY 4.0),
PixelWorlds Desert de GrayCat Games e Ashlands (Time Fantasy) de finalbossblues. Cores adaptadas em algumas áreas.
Entrada em PACKS (padrão /home/claude/packs e /home/claude/serene). Saída em img/reserva/ e tools/reserva.json."""
import os, re, json, math, random
import numpy as np
from PIL import Image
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

# ---------- mapa ----------
MW, MH = 68, 48
reg = np.full((MH, MW), '', dtype=object)
AREAS = [  # nome, retângulo em células
    ('floresta', 0, 0, 22, 16), ('campo', 22, 0, 39, 13), ('neve', 42, 0, 68, 15), ('jardim', 0, 16, 15, 31),
    ('centro', 15, 13, 39, 29), ('dojo', 15, 29, 28, 36), ('usina', 42, 15, 54, 27), ('montanha', 54, 15, 68, 33),
    ('escura', 0, 31, 15, 48), ('lago', 15, 36, 40, 48), ('vale', 40, 27, 55, 48), ('vulcao', 55, 33, 68, 48),
]
for n, x0, y0, x1, y1 in AREAS: reg[y0:y1, x0:x1] = n
reg[reg == ''] = 'centro'

gv = np.ones((MH + 1, MW + 1), int)       # chão: 1 grama, 2 terra (nos vértices)
rv = np.zeros((MH + 1, MW + 1), int)      # estrada
wv = np.zeros((MH + 1, MW + 1), int)      # água
gp = np.zeros((MH + 1, MW + 1), int)      # manchas de grama escura

def blob(v, cx, cy, r, val, jit=.35, rr=None):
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

rio = [(40.8, -1), (40.8, 6), (41.2, 11), (41.2, 18), (40.8, 25), (38, 31), (33, 37)]
linha(wv, rio, 2.6)
blob(wv, 27, 42, 6.5, 1, .3); blob(wv, 21, 44, 3.5, 1, .3); blob(wv, 33, 43, 4, 1, .25)
blob(wv, 7, 6, 2.6, 1, .2)    # nascente na floresta
blob(wv, 61, 5, 2.4, 1, .2)   # lago congelado
blob(wv, 7, 41, 3.2, 1, .35); blob(wv, 3, 36, 2.2, 1, .35); blob(wv, 11, 45, 2.0, 1, .35)   # pântano
C = (27, 21)
ESTR = [[C, (27, 12), (27, 1)], [C, (21, 21), (15, 21), (7, 22)], [C, (34, 21), (46, 21), (55, 22), (63, 23)],
        [C, (27, 27), (22, 31)], [(46, 21), (45, 28), (46, 33), (49, 39)], [(21, 21), (18, 13), (12, 9)],
        [(46, 21), (48, 13), (54, 8)], [(15, 21), (10, 30), (7, 35)]]
for pts in ESTR: linha(rv, pts, 1.6)
PONTE = []
for y in range(MH + 1):
    for x in range(MW + 1):
        if wv[y, x] and rv[y, x]: PONTE.append((x, y))
        if wv[y, x]: rv[y, x] = 0
rg = random.Random(9)
for _ in range(14): blob(gv, rg.randrange(MW), rg.randrange(MH), rg.uniform(1, 2), 2, .5)
blob(gv, 27, 21, 4.5, 2, .2); blob(gv, 21.5, 32.5, 3.6, 2, .15)
for _ in range(70): blob(gp, rg.randrange(MW), rg.randrange(MH), rg.uniform(1.2, 3.2), 1, .6)

def corners(v, x, y): return (v[y, x], v[y, x + 1], v[y + 1, x + 1], v[y + 1, x])

# fronteiras irregulares entre áreas (ruído suave)
def ruido(x, y, k):
    return math.sin(x * .37 + k) * 1.3 + math.sin(y * .29 + k * 2) * 1.3 + math.sin((x + y) * .17 + k * 3)
reg2 = reg.copy()
for y in range(MH):
    for x in range(MW):
        xx = int(round(x + ruido(x, y, 1))); yy = int(round(y + ruido(y, x, 2)))
        reg2[y, x] = reg[min(MH - 1, max(0, yy)), min(MW - 1, max(0, xx))]
reg = reg2
# chão de terra/pedra na montanha e na usina; estrada some dentro do vulcão
for y in range(MH):
    for x in range(MW):
        if reg[y, x] in ('montanha', 'usina'): gv[y:y + 2, x:x + 2] = 2
        if reg[y, x] == 'vulcao' and x > 57: rv[y:y + 2, x:x + 2] = 0
        if reg[y, x] in ('vale', 'vulcao', 'montanha', 'usina'): gp[y:y + 2, x:x + 2] = 0
rg = random.Random(3)
for _ in range(8):
    x, y = rg.randrange(42, 54), rg.randrange(15, 27)
    if reg[min(MH - 1, y), min(MW - 1, x)] == 'usina': blob(gv, x, y, rg.uniform(1.2, 2.4), 1, .5)

def mascara(nome, borda=10):
    m = np.zeros((MH * T, MW * T), np.float32)
    for y in range(MH):
        for x in range(MW):
            if reg[y, x] == nome: m[y * T:(y + 1) * T, x * T:(x + 1) * T] = 1
    # borda pontilhada (dither), no estilo pixel
    from PIL import ImageFilter
    b = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(borda))
    a = np.array(b).astype(np.float32) / 255
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
    th = np.tile(bayer, (MH * T // 4 + 1, MW * T // 4 + 1))[:MH * T, :MW * T]
    # dither em blocos de 2 px para ficar com cara de pixel art
    a2 = a[::2, ::2]; th2 = th[:a2.shape[0], :a2.shape[1]]
    d = (a2 > th2).astype(np.uint8).repeat(2, 0).repeat(2, 1)[:MH * T, :MW * T]
    return d

def ground(kind):
    im = Image.new('RGBA', (MW * T, MH * T)); rr = random.Random(11 + len(kind))
    for y in range(MH):
        for x in range(MW):
            px, py = x * T, y * T
            if kind == 'deserto':
                c = rr.random()
                t = cut(DES, 12, 10) if c < .06 else cut(DES, rr.choice((11, 12)), rr.choice((1, 2)))
            elif kind == 'pedra':
                t = cut(ASH, rr.choice((1, 2, 3, 4, 5, 6)), 3)
            elif kind == 'cinza':
                t = cut(ASH, rr.choice((1, 2, 3, 4, 5, 6, 7, 1, 2)), 1) if rr.random() > .12 else cut(ASH, rr.choice((8, 9)), 1)
            else:
                ids = G.pick(*corners(gv, x, y)) or [14]
                t = G.tile(rr.choice(ids))
            im.alpha_composite(t, (px, py))
    return im

def camadas(frame=0):
    im = Image.new('RGBA', (MW * T, MH * T)); rr = random.Random(5)
    for y in range(MH):
        for x in range(MW):
            for v, S in ((rv, R), (wv, W)):
                c = corners(v, x, y)
                if any(c):
                    ids = S.pick(*c)
                    if ids: im.alpha_composite(S.tile(rr.choice(ids), frame), (x * T, y * T))
    return im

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

def neve_fn(h, s, v):
    verde = (h > 50) & (h < 170) & (s > .2); agua = (h > 180) & (h < 250) & (s > .2); terra = (h > 15) & (h < 50) & (s > .15)
    s2 = np.where(verde, s * .12, np.where(agua, s * .45, np.where(terra, s * .5, s)))
    v2 = np.where(verde, .80 + v * .2, np.where(agua, np.minimum(1, v * 1.1 + .05), v))
    h2 = np.where(verde, 210, h)
    return h2, s2, v2
def noite_fn(h, s, v):
    verde = (h > 50) & (h < 170) & (s > .2); agua = (h > 180) & (h < 250) & (s > .2)
    h2 = np.where(verde, h - 18, h); s2 = np.where(verde, s * .8, np.where(agua, s * .55, s)); v2 = v * np.where(verde, .82, np.where(agua, .78, .92))
    # pântano: verde oliva e água turva
    return np.where(agua, 160, h2), s2, v2
def pinta(im, fn): return hsv_fn(im, fn)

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
add('arv_seca', az(35, 2, 4, 6)); add('arv_seca2', az(33, 2, 2, 6)); add('toco', az(31, 5, 1, 3)); add('toco2', az(32, 4, 1, 4))
add('espinhos', az(23, 14, 2, 2)); add('espinhos2', az(26, 14, 2, 2)); add('espinho', az(20, 14, 1, 2)); add('rocha_c', az(26, 12, 2, 2)); add('rocha_c2', az(20, 12, 2, 1))
add('osso', az(20, 16, 1, 1)); add('cranio', az(22, 16, 1, 1)); add('arb_c', az(20, 11, 2, 1)); add('tronco_c', az(31, 2, 2, 1)); add('lapide', az(24, 16, 1, 1)); add('lapide2', az(25, 16, 1, 1))
for k in list(LIB):
    im, b = LIB[k]; LIB[k] = (im, b)

OBJ = []      # (nome, x, y) com x,y = canto de cima à esquerda em px
CHAO = []     # enfeites assados no chão
bloq = np.zeros((MH, MW), np.uint8)  # 1 = obstáculo

def livre(x, y, w=1, h=1, agua_ok=False):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if not (0 <= xx < MW and 0 <= yy < MH): return False
            if bloq[yy, xx]: return False
            if not agua_ok and (wv[yy, xx] or wv[yy + 1, xx + 1] or wv[yy, xx + 1] or wv[yy + 1, xx]): return False
            if rv[yy, xx] and rv[yy + 1, xx + 1]: return False
    return True

def poe(nome, cx, cy, pe=1, chao=False, bloqueia=True):
    """cx,cy em células: onde fica a base do objeto"""
    im, b = LIB[nome]; x = int(cx * T - im.width / 2); y = int((cy + 1) * T - b)
    (CHAO if chao else OBJ).append((nome, x, y))
    if bloqueia and not chao:
        for k in range(-((pe - 1) // 2), pe // 2 + 1): 
            if 0 <= cy < MH and 0 <= int(cx) + k < MW: bloq[int(cy), int(cx) + k] = 1

LAVA = []
def espalha(area, nomes, n, dist=2.0, pe=1, chao=False, bloqueia=True, tent=4000, agua_ok=False, rr=None, borda=0, solto=False):
    rr = rr or random.Random(area + str(nomes))
    cel = [(x, y) for y in range(MH) for x in range(MW) if reg[y, x] == area]
    pts = [(o[1], o[2]) for o in []]
    feitos = []
    for _ in range(tent):
        if len(feitos) >= n: break
        x, y = rr.choice(cel)
        if not livre(x, y, 1, 1, agua_ok): continue
        if any((x - a) ** 2 + (y - b) ** 2 < dist * dist for a, b in feitos): continue
        if not chao:
            md = max(1.5, dist * .75)
            if any((x + .5 - (ox + LIB[on][0].width / 2) / T) ** 2 + (y - ((oy + LIB[on][1]) / T - 1)) ** 2 < md * md for on, ox, oy in OBJ): continue
        if borda and not all(reg[min(MH - 1, max(0, y + dy)), min(MW - 1, max(0, x + dx))] == area for dx in (-borda, borda) for dy in (-borda, borda)): continue
        nome = rr.choice(nomes); fx = x + .5 + rr.uniform(-.3, .3)
        if solto:
            im_ = LIB[nome][0]; bx0 = fx * T - im_.width / 2 - 3; bx1 = bx0 + im_.width + 6; by1 = (y + 1) * T - LIB[nome][1] + im_.height + 3; by0 = (y + 1) * T - LIB[nome][1] - 3
            def toca(ax0, ay0, ax1, ay1): return ax0 < bx1 and bx0 < ax1 and ay0 < by1 and by0 < ay1
            if any(toca(lx * T, ly * T, (lx + lw) * T, (ly + lh) * T) for lx, ly, lw, lh in LAVA): continue
            if any(toca(ox, oy, ox + LIB[on][0].width, oy + LIB[on][0].height) for on, ox, oy in OBJ): continue
        feitos.append((x, y)); poe(nome, fx, y, pe, chao, bloqueia)
    return feitos

# posto do Willow
def predio(nome, cx, cy, larg, prof=3):
    poe(nome, cx, cy, 1, bloqueia=False)
    for yy in range(cy - prof + 1, cy + 1):
        for xx in range(int(cx - larg / 2), int(cx + larg / 2) + 1):
            if 0 <= yy < MH and 0 <= xx < MW: bloq[yy, xx] = 1
predio('house_hay_2', 20.5, 17, 10, 3); predio('house_hay_1', 31.5, 17, 6, 3)
predio('well_hay_1', 31, 25, 3, 2); predio('bulletinboard_1', 23, 24, 2, 1)
for cx, cy in [(24, 19), (30, 19), (24, 23), (30, 23)]: poe('canteiro', cx, cy, 1)
for nome, cx, cy in [('bench_3', 21, 23), ('bench_3', 33, 23), ('crate_large_empty', 38, 19), ('crate_medium_closed', 37, 19), ('barrel_small_empty', 38.4, 20),
                     ('table_medium_1', 34, 26), ('sack_3', 16.5, 19), ('basket_empty', 17.5, 19), ('caixa_correio', 29, 18)]:
    poe(nome, cx, cy, 1)
# dojo
for cx, cy in [(19.5, 32), (23.5, 32), (21.5, 34)]: poe('chopped_tree_1', cx, cy, 2)
for nome, cx, cy in [('fireplace_1', 21.5, 30), ('crate_water_1', 16, 33), ('barrel_small_empty', 27, 33)]: poe(nome, cx, cy, 1)
# campo: currais com cerca
def curral(x0, y0, x1, y1):
    for x in range(x0, x1, 3): poe('cerca', x + 1.5, y0, 3); poe('cerca', x + 1.5, y1, 3)
    for y in range(y0 + 1, y1 + 1, 2): poe('cerca_v', x0 + .2, y, 1); poe('cerca_v', x1 - .2 + 1, y, 1)
curral(29, 2, 37, 8)
espalha('campo', ['haystack_2', 'haystack_2', 'sack_3', 'barrel_small_empty', 'crate_medium_closed', 'basket_empty'], 8, 2.6, 2)
espalha('campo', ['arv2', 'arb1', 'arb3', 'arb2', 'arv1'], 9, 3.2, 2, borda=1)
espalha('campo', ['flor_sv1', 'flor_sv2', 'flor_sv3', 'arb6', 'arb7', 'florv0', 'florb1', 'plant_2'], 40, 1.2, chao=True)
# floresta
espalha('floresta', ['arv1', 'arv2', 'arv3', 'arv4', 'arv1', 'arv3'], 46, 2.3, 2)
espalha('floresta', ['arb1', 'arb2', 'arb3', 'arb4', 'chopped_tree_1', 'ped4', 'ped1'], 22, 1.8, 1)
espalha('floresta', ['arb5', 'arb6', 'arb7', 'plant_2', 'ped6', 'ped9', 'florb0', 'florv1', 'florv2'], 60, 1.1, chao=True)
# jardim
espalha('jardim', ['florv0', 'florv1', 'florv2', 'florb0', 'florb1', 'florb2', 'flor_sv1', 'flor_sv2', 'flor_sv3'], 90, 1.05, chao=True)
espalha('jardim', ['canteiro', 'bench_1', 'arb3', 'arb1', 'arv2', 'arb4', 'canteiro'], 16, 2.4, 1)
# lago
espalha('lago', ['arb1', 'arb3', 'arb2', 'arv2', 'ped4', 'ped1', 'crate_water_1', 'arb4'], 16, 2.2, 1)
espalha('lago', ['arb5', 'arb6', 'arb7', 'plant_2', 'ped6', 'florb0'], 34, 1.2, chao=True)
# usina: pátio cercado com gerador e torres; linha de torres até o posto
from PIL import ImageDraw
def torre_img():
    im = Image.new('RGBA', (34, 70)); d = ImageDraw.Draw(im); c = (52, 56, 72, 255); l = (110, 116, 138, 255); x, y = 6, 4
    d.line([(x, y + 64), (x + 10, y)], fill=c, width=2); d.line([(x + 22, y + 64), (x + 12, y)], fill=c, width=2)
    for yy in range(y + 8, y + 62, 8):
        a = x + 10 - (yy - y) / 6.4; b = x + 12 + (yy - y) / 6.4
        d.line([(a, yy), (b, yy)], fill=l); d.line([(a, yy), (b, min(y + 64, yy + 8))], fill=l)
    d.line([(0, y + 6), (33, y + 6)], fill=c, width=2); d.line([(3, y + 15), (30, y + 15)], fill=c, width=2)
    for xx, yy in ((1, y + 7), (32, y + 7), (4, y + 16), (29, y + 16)): d.rectangle([xx - 1, yy, xx, yy + 3], fill=(240, 220, 120, 255))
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
predio('gerador', 48, 20, 3, 2)
TORRES = [(44.5, 17), (51.5, 17), (44.5, 25), (51.5, 25)]
for cx, cy in TORRES: poe('torre', cx, cy, 2)
LINHA = [(41.5, 22.6), (37, 22.6)]
for x in range(43, 54, 3): poe('cerca', x + 1.5, 15, 3); poe('cerca', x + 1.5, 26.4, 3)
for y in range(16, 27, 2): poe('cerca_v', 43.2, y, 1); poe('cerca_v', 54, y, 1)
for nome, cx, cy in [('crate_large_empty', 46, 23), ('crate_medium_closed', 47, 23), ('barrel_small_empty', 50.5, 23), ('barrel_small_empty', 51.2, 22.6), ('sign_1', 42.5, 21)]: poe(nome, cx, int(cy), 1)
espalha('usina', ['ped6', 'ped9'], 8, 1.8, chao=True)
FIOS = [((44.5, 17), (51.5, 17)), ((44.5, 25), (51.5, 25)), ((44.5, 17), (44.5, 25)), ((51.5, 17), (51.5, 25)), ((44.5, 25), (32.5, 15.4))]
# montanha
espalha('montanha', ['pedregulho', 'ped4', 'ped2', 'ped1', 'pedregulho', 'arv1', 'rocha_c', 'pedregulho'], 30, 2.0, 2)
espalha('montanha', ['ped6', 'ped9', 'arb7', 'rocha_c2'], 30, 1.3, chao=True)
# neve
espalha('neve', ['arv1', 'arv1', 'arv3', 'arv4', 'arv1'], 34, 2.5, 2)
espalha('neve', ['ped4', 'pedregulho', 'arb3', 'arb1'], 10, 2.6, 1)
espalha('neve', ['ped6', 'ped9', 'arb6', 'arb7'], 24, 1.4, chao=True)
# floresta escura
espalha('escura', ['arv2', 'arv3', 'arv1'], 18, 2.8, 2)
espalha('escura', ['arb1', 'arb3', 'toco', 'toco2', 'chopped_tree_1', 'ped4'], 12, 2.2, 1)
espalha('escura', ['arb6', 'arb7', 'ped6', 'plant_2', 'plant_2', 'arb6'], 34, 1.2, chao=True)
# vale (deserto) com oásis
CHAO.append(('_des', 45 * T, 36 * T, 0, 0, 4, 4))
for yy in range(36, 40):
    for xx in range(45, 49): bloq[yy, xx] = 1
for cx, cy in [(44.5, 38), (49.5, 37), (48, 41)]: poe('palmeira', cx, cy, 1)
espalha('vale', ['rocha_d', 'rocha_d', 'cacto', 'palmeira_p', 'rocha_d2', 'cacto', 'palmeira'], 20, 2.6, 2, borda=1, solto=True)
espalha('vale', ['pedrinha_d', 'pedrinha_d2', 'cacto_p', 'arb_d', 'osso'], 36, 1.3, chao=True)
# vulcão: lagos de lava
def lava(x0, y0, w, h):
    LAVA.append((x0, y0, w, h))
    for y in range(-1, h + 1):
        for x in range(-1, w + 1):
            if 0 <= y0 + y < MH and 0 <= x0 + x < MW: bloq[y0 + y, x0 + x] = 1
for r_ in [(57, 36, 5, 3), (63, 38, 4, 4), (58, 42, 6, 3), (64, 44, 3, 3)]: lava(*r_)
espalha('vulcao', ['arv_seca', 'arv_seca2'], 6, 3.0, 2, solto=True)
espalha('vulcao', ['toco', 'espinhos', 'espinhos2', 'rocha_c', 'toco2', 'tronco_c'], 10, 2.0, 2, solto=True)
espalha('vulcao', ['espinho', 'rocha_c2', 'osso', 'cranio', 'arb_c'], 26, 1.3, chao=True)
# sombras embaixo de árvores, pedras e casas (do Fan-tasy)
SH = {}
for n in ('16x16', '24x24', '32x16', '32x32', '48x24', '40x40'):
    _s = np.array(img(A + f'Shadows/Shadow_Round_{n}_Flat_Black.png')); _s[..., 3] = (_s[..., 3] * .32).astype(np.uint8); SH[n] = Image.fromarray(_s)
SOMBRA = []
def _elipse(w, h, a):
    yy, xx = np.mgrid[0:h, 0:w]; d = ((xx - (w - 1) / 2) / (w / 2)) ** 2 + ((yy - (h - 1) / 2) / (h / 2)) ** 2
    al = np.clip(1 - d, 0, 1) ** 1.5 * a; z = np.zeros((h, w, 4), np.uint8); z[..., 3] = al.astype(np.uint8); return Image.fromarray(z)
for nome, x, y in OBJ:
    im, b = LIB[nome]
    if not (nome.startswith(('arv', 'arb', 'ped', 'rocha', 'crate', 'barrel', 'toco', 'cacto', 'palmeira', 'house', 'well', 'haystack', 'chopped', 'tronco', 'lapide', 'gerador'))): continue
    al = np.array(im)[..., 3]; rows = np.where(al.max(1) > 0)[0]
    if not len(rows): continue
    fundo = rows[-1]; faixa = al[max(0, fundo - 3):fundo + 1].max(0); cols = np.where(faixa > 0)[0]
    if not len(cols): continue
    w = int((cols[-1] - cols[0] + 1) * (1.15 if nome.startswith(('house', 'well', 'gerador')) else .9)) + 4; w = max(8, min(w, 70)); h = max(4, w // 4)
    sh = _elipse(w, h, 70 if nome.startswith('arv') else 55)
    SOMBRA.append((sh, x + (cols[0] + cols[-1]) // 2 - w // 2, y + fundo - h // 2))

# ---------- montagem ----------
def grama_escura():
    im = Image.new('RGBA', (MW * T, MH * T)); rr = random.Random(21)
    for y in range(MH):
        for x in range(MW):
            if min(corners(gv, x, y)) < 2 and max(corners(gv, x, y)) == 1:
                c = corners(gp, x, y)
                if any(c):
                    ids = G.pick(*c)
                    if ids: im.alpha_composite(G.tile(rr.choice(ids)), (x * T, y * T))
    a = np.array(im).astype(np.float32); a[..., 0] *= .80; a[..., 1] *= .90; a[..., 2] *= .74
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def montar(frame=0):
    g = ground('normal'); g.alpha_composite(grama_escura())
    ESP = (('deserto', 'vale'), ('cinza', 'vulcao'), ('pedra', 'montanha'))
    esp = np.isin(reg, [a_ for _, a_ in ESP])
    # entre dois biomas sem grama, a grama não aparece no meio da transição
    viz = esp.copy()
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2): viz &= np.roll(np.roll(esp, dy, 0), dx, 1)
    for kind, area in ESP:
        o = np.array(ground(kind)); cel = (reg == area) & viz
        mh_ = cel.repeat(T, 0).repeat(T, 1); a = np.array(g); a[mh_] = o[mh_]; g = Image.fromarray(a)
    for kind, area in ESP:
        m = mascara(area, 8); o = ground(kind)
        a = np.array(g); b = np.array(o); a[m == 1] = b[m == 1]; g = Image.fromarray(a)
    g.alpha_composite(camadas(frame))
    for c in CHAO:
        if c[0] == '_rs': g.alpha_composite(cut(RS, c[3], c[4]), (c[1], c[2]))
        elif c[0] == '_des': g.alpha_composite(cut(DES, c[3], c[4], c[5], c[6]), (c[1], c[2]))
    for x0, y0, w, h in LAVA:
        f = frame % 3
        for y in range(h):
            for x in range(w):
                tx = 1 if x == 0 else (3 if x == w - 1 else 2); ty = 13 if y == 0 else (15 if y == h - 1 else 14)
                g.alpha_composite(cut(ASH, tx + f * 5, ty), ((x0 + x) * T, (y0 + y) * T))
    for c in CHAO:
        if c[0] in LIB: g.alpha_composite(LIB[c[0]][0], (c[1], c[2]))
    from PIL import ImageDraw
    grupos = []
    for p_ in PONTE:
        for gr in grupos:
            if any(abs(p_[0] - q[0]) <= 1 and abs(p_[1] - q[1]) <= 1 for q in gr): gr.append(p_); break
        else: grupos.append([p_])
    d = ImageDraw.Draw(g)
    for gr in grupos:
        xs = [p[0] for p in gr]; ys = [p[1] for p in gr]
        x0, x1, y0, y1 = (min(xs) - 1) * T, (max(xs) + 1) * T, min(ys) * T - 6, max(ys) * T + 2
        d.rectangle([x0, y0, x1, y1], fill=(150, 98, 56, 255))
        for x in range(x0, x1, 4): d.line([(x, y0), (x, y1)], fill=(112, 70, 40, 255))
        d.rectangle([x0, y0 - 3, x1, y0], fill=(96, 60, 34, 255)); d.rectangle([x0, y1, x1, y1 + 3], fill=(96, 60, 34, 255))
        for x in range(x0, x1 + 1, 12): d.rectangle([x - 1, y0 - 6, x + 1, y0], fill=(80, 50, 28, 255)); d.rectangle([x - 1, y1, x + 1, y1 + 5], fill=(80, 50, 28, 255))
    for s_, x, y in SOMBRA:
        if x >= 0 and y >= 0: g.alpha_composite(s_, (x, y))
    for area, fn in (('neve', neve_fn), ('escura', noite_fn)):
        m = mascara(area, 8); o = pinta(g, fn)
        a = np.array(g); b = np.array(o); a[m == 1] = b[m == 1]; g = Image.fromarray(a)
    return g

def exportar():
    import shutil, glob
    os.makedirs('img/reserva/o', exist_ok=True)
    for f in glob.glob('img/reserva/o/*.png'): os.remove(f)
    base = montar(); base.save('img/reserva/mapa.png', optimize=True)
    mn, me = mascara('neve', 8), mascara('escura', 8)
    feitos = {}; objs = []
    for nome, x, y in OBJ:
        im, b = LIB[nome]
        cx, cy = min(MW * T - 1, max(0, x + im.width // 2)), min(MH * T - 1, max(0, y + b - 2))
        k = nome + ('-n' if mn[cy, cx] else '-e' if me[cy, cx] else '')
        if k not in feitos:
            v = pinta(im, neve_fn) if k.endswith('-n') else pinta(im, noite_fn) if k.endswith('-e') else im
            v.save(f'img/reserva/o/{k}.png', optimize=True); feitos[k] = (v.width, v.height)
        objs.append([k, x, y, y + b])
    # grade: área e por onde dá para andar
    cod = {n: chr(97 + i) for i, (n, *_) in enumerate(AREAS)}
    lava_c = set((x0 + x, y0 + y) for x0, y0, w, h in LAVA for y in range(h) for x in range(w))
    ponte = set((x, y) for x, y in PONTE) | set((x - 1, y) for x, y in PONTE) | set((x, y - 1) for x, y in PONTE)
    area_s, andar_s = [], []
    for y in range(MH):
        a_, w_ = '', ''
        for x in range(MW):
            a_ += cod.get(reg[y, x], 'z')
            c = corners(wv, x, y)
            if (x, y) in ponte and any(c): w_ += '.'
            elif bloq[y, x] or (x, y) in lava_c: w_ += '#'
            elif all(c): w_ += '~'
            elif any(c): w_ += '#'
            else: w_ += '.'
        area_s.append(a_); andar_s.append(w_)
    # placas com o nome de cada área, numa célula livre perto do meio
    NOMES = {'floresta': 'Floresta', 'campo': 'Campo', 'neve': 'Neve', 'jardim': 'Jardim', 'centro': 'Posto do Prof. Willow', 'dojo': 'Dojo',
             'usina': 'Usina', 'montanha': 'Montanha', 'escura': 'Pântano', 'lago': 'Lago', 'vale': 'Vale dos Dragões', 'vulcao': 'Vulcão'}
    placas = []
    for n, x0, y0, x1, y1 in AREAS:
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        if n == 'centro': cx, cy = 27, 12.6
        placas.append([NOMES[n], n, int(cx * T), int(cy * T)])
    fios = [[int(a[0] * T), int(a[1] * T - 52), int(b[0] * T), int(b[1] * T - 52)] for a, b in FIOS]
    lavas = [[x0 * T, y0 * T, w * T, h * T] for x0, y0, w, h in LAVA]
    # máscara fina (4 px) com o pé de cada objeto, para ninguém andar por cima
    G4 = 4; mw, mh = MW * T // G4, MH * T // G4
    mk = np.zeros((mh, mw), np.uint8)
    def tapa(x0, y0, x1, y1):
        mk[max(0, int(y0 // G4)):max(0, int(math.ceil(y1 / G4))), max(0, int(x0 // G4)):max(0, int(math.ceil(x1 / G4)))] = 1
    for nome, x, y in OBJ:
        im, b = LIB[nome]; w = im.width; cx = x + w / 2; by = y + b
        if nome.startswith('arv') and not nome.startswith('arv_seca'): tapa(cx - w * .2, by - 12, cx + w * .2, by + 1)
        elif nome in ('palmeira', 'palmeira_p'): tapa(cx - 7, by - 9, cx + 7, by + 1)
        elif nome.startswith('arv_seca'): tapa(cx - 9, by - 10, cx + 9, by + 1)
        elif nome.startswith('house') or nome == 'gerador': tapa(x + 3, by - 40, x + w - 3, by)
        elif nome in ('lamppost_3', 'banner_stick_1_purple'): tapa(cx - 5, by - 6, cx + 5, by + 1)
        elif nome == 'torre': tapa(cx - 12, by - 10, cx + 12, by + 1)
        elif nome in ('cerca',): tapa(x, by - 8, x + w, by + 1)
        elif nome in ('cerca_v',): tapa(x - 2, y, x + w + 2, by + 1)
        else:
            hh = min(im.height * .65, 20); tapa(cx - w * .45, by - hh, cx + w * .45, by + 1)
    for x0, y0, w, h in LAVA: tapa(x0 * T - 4, y0 * T - 4, (x0 + w) * T + 4, (y0 + h) * T + 4)
    import base64
    bits = np.packbits(mk.flatten())
    dados_m = {'g': G4, 'mw': mw, 'mh': mh, 'b': base64.b64encode(bits.tobytes()).decode()}
    dados = {'m': dados_m, 'w': MW * T, 'h': MH * T, 't': T, 'cod': cod, 'area': area_s, 'andar': andar_s, 'objs': objs, 'tam': feitos, 'placas': placas, 'fios': fios, 'lava': lavas}
    json.dump(dados, open('tools/reserva.json', 'w'), separators=(',', ':'))
    print('exportado', base.size, len(objs), 'objetos', len(feitos), 'sprites', os.path.getsize('img/reserva/mapa.png') // 1024, 'KB')

if __name__ == '__main__':
    import sys
    if 'exportar' in sys.argv: exportar(); sys.exit()
    base = montar()
    base.save('/tmp/reserva_base.png')
    # prévia com objetos
    prev = base.copy()
    mn, me = mascara('neve', 8), mascara('escura', 8)
    for nome, x, y in sorted(OBJ, key=lambda o: o[2] + LIB[o[0]][1]):
        im = LIB[nome][0]
        cx, cy = min(MW * T - 1, max(0, x + im.width // 2)), min(MH * T - 1, max(0, y + im.height - 2))
        if mn[cy, cx]: im = pinta(im, neve_fn)
        elif me[cy, cx]: im = pinta(im, noite_fn)
        prev.alpha_composite(im, (x, y)) if x >= 0 and y >= 0 else prev.paste(im, (x, y), im)
    prev.save('/tmp/reserva_prev.png')
    print('ok', len(OBJ), 'objetos', len(CHAO), 'enfeites')
