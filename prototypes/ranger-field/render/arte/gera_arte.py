#!/usr/bin/env python3
"""Gera assets/atlas.png, assets/atlas.json e fixtures/campo-prova.json. Só precisa de Pillow e numpy.

    python3 prototypes/ranger-field/render/arte/gera_arte.py

Cada plano é pintado separado e cortado em tiles de 16 px; o renderer é quem junta os planos, na hora de desenhar.
Roda sempre igual: as sementes são fixas.
"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atores, cenario as c

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)
T, COLS, ROWS = 16, 30, 20
W, H = COLS * T, ROWS * T
ALTURA = 32                                                   # px de altura do nível 1
PLATO = dict(x0=288, x1=432, topo=48, borda=112, pe=144)
ESCADA = dict(x=336, y=96, w=32, h=48)

yy, xx = np.mgrid[0:H, 0:W]
def caixa(x0, y0, x1, y1, r=10):
    dx = np.maximum(np.maximum(x0 + r - xx, xx - (x1 - r - 1)), 0); dy = np.maximum(np.maximum(y0 + r - yy, yy - (y1 - r - 1)), 0)
    return dx * dx + dy * dy <= r * r
def treme(m, semente, forca=3):
    """Deixa a beirada irregular, sem serrilhado solto."""
    n = (c.ruido(W, H, 13, semente) - .5) * 2 * forca
    dentro, fora = c.distancia(m, 8), c.distancia(~m, 8)
    return np.where(m, dentro, -fora) + n > 0

# ---------- planos ----------
chao = c.grama(W, H, 21)
trilha = caixa(78, 92, 100, 160, 8) | caixa(78, 136, 376, 162, 10) | caixa(338, 140, 368, 196, 8)
trilha = treme(trilha, 31, 2.5); trilha[:98] &= (xx[:98] > 78) & (xx[:98] < 98)
terra = c.vazio(W, H); base = chao.copy(); c.caminho(base, trilha, 41)
mud = (base != chao).any(2); terra[mud] = base[mud]
c.flores(chao, [(150, 100, '#ffffff', '#ffd76b'), (143, 106, '#ffffff', '#ffd76b'), (157, 108, '#ffffff', '#ffd76b'), (24, 60, '#f39ac0', '#fff3b0'), (18, 68, '#f39ac0', '#fff3b0'), (30, 70, '#ffffff', '#ffd76b'),
                (240, 190, '#ffd76b', '#ef8a4a'), (247, 196, '#ffd76b', '#ef8a4a'), (236, 200, '#ffffff', '#ffd76b'), (270, 30, '#f39ac0', '#fff3b0'), (277, 24, '#f39ac0', '#fff3b0'), (452, 60, '#ffffff', '#ffd76b'), (458, 68, '#ffffff', '#ffd76b'), (444, 120, '#ffd76b', '#ef8a4a')])

raso = treme(caixa(274, 190, 466, 306, 40) | caixa(250, 218, 320, 276, 26), 51, 4)
fundo = treme(caixa(352, 222, 440, 282, 24), 52, 3) & (c.distancia(raso, 14) > 13)
aguas = [c.agua(W, H, raso, fundo, q, 61) for q in range(4)]

tampo, face, escada = c.plato(W, H, PLATO['x0'], PLATO['x1'], PLATO['topo'], PLATO['borda'], PLATO['pe'],
                 (ESCADA['x'], ESCADA['x'] + ESCADA['w'], ESCADA['y'], ESCADA['y'] + ESCADA['h']), 71)
c.flores(tampo, [(300, 66, '#ffffff', '#ffd76b'), (307, 74, '#f39ac0', '#fff3b0'), (384, 100, '#ffffff', '#ffd76b')])
frente = c.vazio(W, H); mata = c.mata_da_frente(248, 81); frente[H - 40:H, 0:248] = mata

# ---------- grama alta (célula -> variante) ----------
GRAMA = ["........", ".#####..", "########", "########", "########", "#######.", ".####..."]      # a partir da célula (2, 10)
alta = [['.'] * COLS for _ in range(ROWS)]
for j, l in enumerate(GRAMA):
    for i, q in enumerate(l):
        if q == '#':
            esq = i == 0 or l[i - 1] != '#'; dir_ = i == len(l) - 1 or l[i + 1] != '#'
            alta[10 + j][2 + i] = 'E' if esq else 'D' if dir_ else 'ab'[(i * 3 + j * 5) % 7 % 2]

# ---------- atlas ----------
class Atlas:
    """Tiles de 16 px em cima, peças embaixo em prateleiras."""
    def __init__(s, larg=512): s.larg, s.tiles, s.idx, s.pecas = larg, [np.zeros((T, T, 4), np.uint8)], {bytes(T * T * 4): 0}, []
    def plano(s, im):
        g = []
        for r in range(ROWS):
            for q in range(COLS):
                t = im[r * T:(r + 1) * T, q * T:(q + 1) * T]; k = t.tobytes()
                if k not in s.idx: s.idx[k] = len(s.tiles); s.tiles.append(t.copy())
                g.append(s.idx[k])
        return g
    def peca(s, nome, im, **meta): s.pecas.append((nome, im, meta))
    def fecha(s):
        n = s.larg // T; y = -(-len(s.tiles) // n) * T; x = alto = 0; lugar = {}
        for nome, im, meta in sorted(s.pecas, key=lambda p: (-p[1].shape[0], p[0])):
            h, w = im.shape[:2]
            if x + w > s.larg: x, y, alto = 0, y + alto, 0
            lugar[nome] = dict(x=x, y=y, w=w, h=h, **meta); x += w; alto = max(alto, h)
        o = np.zeros((y + alto, s.larg, 4), np.uint8)
        for k, t in enumerate(s.tiles): o[k // n * T:k // n * T + T, k % n * T:k % n * T + T] = t
        for nome, im, _ in s.pecas: p = lugar[nome]; o[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = im
        return o, n, {k: lugar[k] for k in sorted(lugar)}

A = Atlas()
camadas = [
    dict(id='chao', role='ground', level=0, grid=A.plano(chao)),
    dict(id='terra', role='ground', level=0, grid=A.plano(terra)),
    dict(id='agua', role='ground', level=0, frames=[A.plano(a) for a in aguas], frameMs=320),
    dict(id='grama-alta', role='strips', level=0, sprite='grama-alta', pitch=4, rows=[''.join(l) for l in alta]),
    dict(id='plato-face', role='face', level=0, anchorY=PLATO['pe'], grid=A.plano(face)),
    dict(id='escada', role='surface', level=1, ramp='escada-plato', frontY=PLATO['pe'], grid=A.plano(escada)),
    dict(id='plato-tampo', role='surface', level=1, frontY=PLATO['pe'], grid=A.plano(tampo)),
    dict(id='mata-da-frente', role='foreground', level=0, grid=A.plano(frente)),
]
# grama alta: cada letra tem uma linha para a faixa par e outra para a ímpar; as 4 colunas são o balanço
tiras = [(0, 0), (1, 0), (0, -1), (0, 1)]
A.peca('grama-alta', np.concatenate([np.concatenate([c.faixa_grama(v, impar, b, p) for b in range(4)], 1) for v, p in tiras for impar in (0, 1)], 0),
       frame=[16, 14], variants={q: [2 * k, 2 * k + 1] for k, q in enumerate('abED')}, frames=4)
for nome, grande in (('arvore', True), ('arvorezinha', False)):
    tr, fo, anc = c.arvore(grande); A.peca(nome + '-tronco', tr, anchor=anc); A.peca(nome + '-copa', fo, anchor=anc)
f, d, p, anc = c.casa(); A.peca('casa-fachada', f, anchor=anc); A.peca('casa-interior', d, anchor=anc); A.peca('casa-porta', p, anchor=anc)
m, anc = c.muro(3); A.peca('muro', m, anchor=anc)
m, anc = c.pedra(); A.peca('pedra', m, anchor=anc)
m, anc = c.placa(); A.peca('placa', m, anchor=anc)
an = [c.anel(q) for q in range(3)]
A.peca('anel', np.concatenate([np.concatenate([a[0] for a in an], 1), np.concatenate([a[1] for a in an], 1)], 0), frame=[24, 11], frames=3, anchor=(12, 6))
for nome, (w, h) in {'sombra-pe': (16, 7), 'sombra-pe-2': (12, 5), 'sombra-pe-3': (8, 3), 'sombra-arvore': (62, 24), 'sombra-arvorezinha': (40, 15), 'sombra-pedra': (22, 8), 'sombra-placa': (18, 6)}.items():
    A.peca(nome, c.sombra(w, h), anchor=(w // 2, h // 2))
def poligono(w, h, f_):
    im = c.vazio(w, h); y, x = np.mgrid[0:h, 0:w]; im[f_(x, y)] = c.cor(c.SOMBRA); return im
A.peca('sombra-casa', poligono(96, 48, lambda x, y: ((x >= 80) & (x < 80 + np.minimum(14, y // 2 + 2)) | (y >= 42)) & (x - 6 >= (y - 42))), anchor=(44, 42))
A.peca('sombra-muro', poligono(56, 16, lambda x, y: ((y >= 9) | (x >= 48)) & (x < 48 + np.minimum(7, y)) & (x >= y - 9)), anchor=(24, 11))
A.peca('sombra-plato', poligono(156, 84, lambda x, y: ((y >= 78) | (x >= 143)) & (x < 143 + np.minimum(11, y // 3)) & (x >= 4)), anchor=(0, 78))
for nome, faz in (('exploradora', atores.exploradora), ('jardineiro', atores.jardineiro), ('bolota', atores.bolota)):
    im, _ = faz()
    A.peca(nome, im, frame=[atores.L, atores.A], anchor=(atores.PE_X, atores.PE_Y + 1), leg=atores.PERNA if nome != 'bolota' else 5, body=13 if nome != 'bolota' else 9,
           directions=8, animations=dict(idle=[0], walk=[1, 0, 3, 2]), shadow='sombra-pe' if nome != 'bolota' else 'sombra-pe-2', ring=True)
png, n, pecas = A.fecha()

# ---------- fixture ----------
def obj(id, tipo, x, y, parts, shade=None, level=0, **k): return dict(id=id, type=tipo, x=x, y=y, level=level, parts=parts, **({'shade': shade} if shade else {}), **k)
def arv(id, x, y, nome='arvore', level=0):
    return obj(id, 'tree', x, y, [dict(id='tronco', sprite=nome + '-tronco'), dict(id='copa', sprite=nome + '-copa')], dict(sprite='sombra-' + nome, dx=7 if nome == 'arvore' else 5, dy=1), level)
objetos = [
    obj('casa', 'house', 88, 96, [dict(id='interior', sprite='casa-interior', depth=-16), dict(id='porta', sprite='casa-porta', when='closed'), dict(id='fachada', sprite='casa-fachada')],
        dict(sprite='sombra-casa', dx=0, dy=0), state='closed'),
    arv('arvore-grande', 200, 248), arv('arvore-norte', 232, 80), arv('arvorezinha-oeste', 24, 134, 'arvorezinha'), arv('arvorezinha-plato', 404, 90, 'arvorezinha', 1), arv('arvorezinha-lago', 256, 206, 'arvorezinha'),
    obj('muro', 'wall', 184, 128, [dict(id='muro', sprite='muro')], dict(sprite='sombra-muro', dx=0, dy=0)),
    obj('pedra-a', 'rock', 262, 126, [dict(id='pedra', sprite='pedra')], dict(sprite='sombra-pedra', dx=2, dy=0)),
    obj('pedra-b', 'rock', 314, 92, [dict(id='pedra', sprite='pedra')], dict(sprite='sombra-pedra', dx=2, dy=0), 1),
    obj('placa', 'sign', 120, 124, [dict(id='placa', sprite='placa')], dict(sprite='sombra-placa', dx=3, dy=0)),
]
mat0 = [['g'] * COLS for _ in range(ROWS)]; mat1 = [['.'] * COLS for _ in range(ROWS)]
col0 = [['0'] * COLS for _ in range(ROWS)]; col1 = [['1'] * COLS for _ in range(ROWS)]
for r in range(ROWS):
    for q in range(COLS):
        s = (slice(r * T, r * T + T), slice(q * T, q * T + T))
        if trilha[s].mean() > .5: mat0[r][q] = 'c'
        if raso[s].mean() > .6: mat0[r][q] = 's'
        if fundo[s].mean() > .5: mat0[r][q] = 'd'
        if alta[r][q] != '.': mat0[r][q] = 't'
        if 18 <= q < 27 and 3 <= r < 7: mat1[r][q] = 'g'; col1[r][q] = '0'
        if 18 <= q < 27 and 3 <= r < 9: mat0[r][q] = 'p'; col0[r][q] = '1'      # o bloco inteiro do platô, da beirada do norte ao pé do paredão
        if q in (21, 22) and 6 <= r < 9: mat0[r][q] = mat1[r][q] = 'e'; col0[r][q] = col1[r][q] = '0'
def fecha(cel, g=col0):
    for q, r in cel: g[r][q] = '1'
fecha([(q, r) for q in range(3, 8) for r in range(3, 6) if (q, r) != (5, 5)])
fecha([(12, 15), (14, 4), (1, 8), (15, 12), (10, 7), (11, 7), (12, 7), (16, 7), (7, 7)]); fecha([(25, 5), (19, 5)], col1)
fecha([(q, 19) for q in range(COLS)]); fecha([(q, 0) for q in range(COLS)])
# lâmina d'água em células de 4 px: 0 seco, 1 beirada, 2 raso, 3 fundo
d = c.distancia(raso, 14); lam = np.where(fundo, 3, np.where(d > 9, 2, np.where(d > 4, 1, 0)))
mapa = dict(
    schemaVersion=1, id='campo-prova', width=W, height=H, cellSize=T,
    collision=dict(legend={'0': 'livre', '1': 'sólido'}, levels={'0': [''.join(l) for l in col0], '1': [''.join(l) for l in col1]},
                   note='Só para o passeio simulado da prévia. A física é da FIELD-B.'),
    materials=dict(legend={'g': 'shortGrass', 't': 'tallGrass', 's': 'shallowWater', 'd': 'deepWater', 'p': 'stone', 'e': 'stairs', 'c': 'ground', '.': None},
                   levels={'0': [''.join(l) for l in mat0], '1': [''.join(l) for l in mat1]},
                   water=dict(cellSize=4, rows=[''.join(str(v) for v in lam[j, 2::4]) for j in range(2, H, 4)])),
    doors=[dict(id='porta-casa', objectId='casa', x=88, y=96, level=0)],
    objects=objetos,
    shades=[dict(id='sombra-do-plato', level=0, sprite='sombra-plato', x=PLATO['x0'], y=PLATO['pe'] - 1)],
    layers=camadas)
# no contrato, "height" é ao mesmo tempo a altura do mapa em px e o campo de níveis; os níveis ficaram em "elevation" (ver README)
mapa['elevation'] = dict(levels={'0': 0, '1': ALTURA}, ramps=[dict(id='escada-plato', axis='y', fromLevel=0, toLevel=1, **ESCADA)])

os.makedirs(os.path.join(RAIZ, 'assets'), exist_ok=True)
Image.fromarray(png).save(os.path.join(RAIZ, 'assets', 'atlas.png'), optimize=True)
def grava(nome, o):
    t = json.dumps(o, ensure_ascii=False, indent=1)
    import re
    t = re.sub(r'\[\s*((?:-?\d+|"[^"\n]*")(?:,\s*(?:-?\d+|"[^"\n]*"))*)\s*\]', lambda m: '[' + re.sub(r',\s*', ', ', m[1]) + ']' if '"' not in m[1] else m[0], t)
    open(os.path.join(RAIZ, nome), 'w', encoding='utf-8').write(t + '\n')
grava('assets/atlas.json', dict(schemaVersion=1, image='atlas.png', tileSize=T, tileColumns=n, tiles=len(A.tiles), sprites=pecas))
grava('fixtures/campo-prova.json', mapa)
print('tiles', len(A.tiles), 'atlas', png.shape[1], 'x', png.shape[0])

if len(sys.argv) > 1:                                         # prancha rápida, só para conferir a pintura
    v = chao.copy()
    for im in (terra, aguas[0], face, escada, tampo, frente): k = im[..., 3] > 0; v[k] = im[k]
    Image.fromarray(v[..., :3]).resize((W * 2, H * 2), 0).save(sys.argv[1]); Image.fromarray(png).save(sys.argv[1] + '.atlas.png')
