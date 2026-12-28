#!/usr/bin/env python3
"""Monta os cenários do Rancho a partir do Serene Village (LimeZu, CC BY 4.0), com cores adaptadas por área.
Entrada: RANCHO_SRC (padrão /home/claude/serene/sv16.png). Saída: img/rancho/<area>.png (chão), img/rancho/sv-<tom>.png
(folhas recoloridas para os objetos) e tools/rancho_mapas.json (objetos, área de andar, tamanho)."""
import os, json, random, colorsys
import numpy as np
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
SRC = os.environ.get('RANCHO_SRC', '/home/claude/serene/sv16.png')
base = Image.open(SRC).convert('RGBA')
T = 16

def hsv_map(im, fn):
    a = np.array(im).astype(np.float32) / 255
    rgb, al = a[..., :3], a[..., 3:]
    mx, mn = rgb.max(-1), rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    i = m & (mx == r); h[i] = ((g - b)[i] / d[i]) % 6
    i = m & (mx == g); h[i] = ((b - r)[i] / d[i]) + 2
    i = m & (mx == b); h[i] = ((r - g)[i] / d[i]) + 4
    h = h * 60; s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0); v = mx
    h, s, v = fn(h, s, v)
    h = (h % 360) / 60; c = v * s; x = c * (1 - np.abs(h % 2 - 1)); z = v - c
    o = np.zeros_like(rgb); k = h.astype(int) % 6
    for kk, (A, B, C) in enumerate([(c, x, 0), (x, c, 0), (0, c, x), (0, x, c), (x, 0, c), (c, 0, x)]):
        sel = k == kk
        for ch, val in enumerate((A, B, C)):
            o[..., ch][sel] = (val if np.isscalar(val) else val[sel]) if not np.isscalar(val) else val
    o = o + z[..., None]
    return Image.fromarray((np.concatenate([np.clip(o, 0, 1), al], -1) * 255).astype(np.uint8))

def verde(h, s): return (h > 55) & (h < 175) & (s > .25)
def agua(h, s): return (h > 185) & (h < 250) & (s > .3)
def terra(h, s): return (h >= 15) & (h <= 50) & (s > .25)

def tom_neve(h, s, v):
    g = verde(h, s); w = agua(h, s)
    s2 = np.where(g, s * .16, np.where(w, s * .35, s)); v2 = np.where(g, .72 + v * .3, np.where(w, np.minimum(1, v * 1.15), v)); h2 = np.where(g, 205, h)
    return h2, s2, v2
def tom_noite(h, s, v):
    g = verde(h, s); w = agua(h, s)
    h2 = np.where(g, h + 70, np.where(w, 285, h)); s2 = np.where(g, s * .55, s); v2 = v * np.where(g, .5, .62)
    return h2, s2, v2
def tom_lava(h, s, v):
    g = verde(h, s); w = agua(h, s); t = terra(h, s)
    h2 = np.where(w, 22 - (v - .6) * 40, np.where(g | t, 12, h)); s2 = np.where(w, .95, np.where(g | t, s * .35, s * .6))
    v2 = np.where(w, np.minimum(1, v * 1.25), np.where(g | t, v * .38, v * .55))
    return h2, s2, v2
def tom_pedra(h, s, v):
    g = verde(h, s); t = terra(h, s)
    return h, np.where(t, s * .12, np.where(g, s * .7, s)), np.where(t, v * .86, v)
def tom_canion(h, s, v):
    g = verde(h, s); t = terra(h, s)
    return np.where(t, h - 8, np.where(g, 40, h)), np.where(t, np.minimum(1, s * 1.15), np.where(g, s * .55, s)), np.where(g, v * .85, v)

TONS = {'normal': None, 'neve': tom_neve, 'noite': tom_noite, 'lava': tom_lava, 'pedra': tom_pedra, 'canion': tom_canion}
FOLHAS = {k: (base if f is None else hsv_map(base, f)) for k, f in TONS.items()}

def tile(sh, tx, ty): return FOLHAS[sh].crop((tx * T, ty * T, tx * T + T, ty * T + T))

# objetos (x, y, w, h na folha de 16 px)
OB = {
 'arv1': (144, 199, 32, 41), 'arv2': (176, 199, 32, 41), 'arv3': (208, 199, 32, 41), 'arv4': (240, 199, 32, 41), 'moita': (273, 211, 28, 30),
 'arbusto': (112, 193, 16, 16), 'flor_v': (32, 193, 16, 15), 'flor_a': (48, 193, 16, 15), 'flor_m': (64, 193, 16, 15), 'flor_b': (80, 193, 16, 15), 'flor_c': (96, 193, 16, 15),
 'florzinha': (32, 208, 16, 16), 'flores': (32, 224, 16, 16), 'pedra_alta': (48, 224, 16, 32), 'pedra_m': (0, 240, 16, 16), 'pedra': (16, 240, 16, 16),
 'pedras': (0, 264, 32, 26), 'pedras2': (32, 264, 32, 26), 'rochao': (32, 292, 32, 29), 'rochao2': (0, 294, 32, 28), 'cerca': (64, 243, 48, 14),
 'canteiro': (64, 287, 32, 17), 'placa': (128, 208, 16, 16),
}

def novo(cols, rows, sh, tx, ty):
    im = Image.new('RGBA', (cols * T, rows * T))
    t = tile(sh, tx, ty)
    for y in range(rows):
        for x in range(cols): im.alpha_composite(t, (x * T, y * T))
    return im

def faixa_terra_em_cima(im, sh, linhas):  # terra no alto, borda de grama embaixo
    cols = im.width // T; t = tile(sh, 10, 2)
    for y in range(linhas):
        for x in range(cols): im.alpha_composite(t, (x * T, y * T))
    for x in range(cols): im.alpha_composite(tile(sh, 16 + x % 3, 2), (x * T, linhas * T))

def lago(im, sh, x0, y0, w, h):
    for y in range(h):
        for x in range(w):
            tx = 11 if x == 0 else (13 if x == w - 1 else 12); ty = 0 if y == 0 else (2 if y == h - 1 else 1)
            im.alpha_composite(tile(sh, tx, ty), ((x0 + x) * T, (y0 + y) * T))

def praia(im, sh, y_areia, y_mar):
    cols = im.width // T
    for x in range(cols):
        im.alpha_composite(tile(sh, 17, 3), (x * T, y_areia * T))
        for y in range(y_areia + 1, y_mar): im.alpha_composite(tile(sh, 17, 4), (x * T, y * T))
        im.alpha_composite(tile(sh, 17, 6), (x * T, y_mar * T))
        for y in range(y_mar + 1, im.height // T): im.alpha_composite(tile(sh, 12, 1), (x * T, y * T))

def caminho(im, sh, y, n=1, x0=0, x1=None):  # estrada de terra com borda de grama em cima e embaixo
    x1 = x1 or im.width // T
    for x in range(x0, x1):
        im.alpha_composite(tile(sh, 17, 1), (x * T, y * T))
        for k in range(n): im.alpha_composite(tile(sh, 10, 2), (x * T, (y + 1 + k) * T))
        im.alpha_composite(tile(sh, 16 + x % 3, 2), (x * T, (y + 1 + n) * T))

def ondas(im, rnd, y0, y1, n):
    w = Image.open(os.path.join(os.path.dirname(SRC), 'water16.png')).convert('RGBA')
    for _ in range(n):
        f = rnd.randrange(0, w.width // T); fr = w.crop((f * T, 0, f * T + T, T))
        im.alpha_composite(fr, (rnd.randrange(0, im.width - T) // T * T, rnd.randrange(y0, y1) * T))

def torre(im, x, y):  # torre de energia em pixel art, desenhada aqui
    from PIL import ImageDraw
    d = ImageDraw.Draw(im); c = (52, 56, 72, 255); l = (96, 102, 122, 255)
    d.line([(x, y + 60), (x + 10, y)], fill=c); d.line([(x + 22, y + 60), (x + 12, y)], fill=c)
    for k, yy in enumerate(range(y + 8, y + 60, 9)):
        a = x + 10 - (yy - y) / 6; b = x + 12 + (yy - y) / 6
        d.line([(a, yy), (b, yy)], fill=l); d.line([(a, yy), (b, min(y + 60, yy + 9))], fill=l)
    d.line([(x - 4, y + 6), (x + 26, y + 6)], fill=c); d.line([(x - 1, y + 14), (x + 23, y + 14)], fill=c)
    for xx in (x - 4, x + 26, x - 1, x + 23): d.rectangle([xx - 1, y + 6 if xx in (x - 4, x + 26) else y + 14, xx, (y + 6 if xx in (x - 4, x + 26) else y + 14) + 2], fill=(230, 220, 160, 255))

def espalha(rnd, im, sh, nomes, n, y0, y1, objs=None, fundo=True):
    for _ in range(n):
        nm = rnd.choice(nomes); x, y, w, h = OB[nm]
        px = rnd.randrange(0, im.width - w); py = rnd.randrange(int(y0 * T), max(int(y0 * T) + 1, int(y1 * T) - h))
        if fundo: im.alpha_composite(FOLHAS[sh].crop((x, y, x + w, y + h)), (px, py))
        else: objs.append([sh, nm, px, py])

def linha_arvores(im, sh, nomes, rnd, y, passo=22, jit=5):
    x = -10
    while x < im.width:
        nm = rnd.choice(nomes); a, b, w, h = OB[nm]
        im.alpha_composite(FOLHAS[sh].crop((a, b, a + w, b + h)), (x, y + rnd.randrange(0, jit)))
        x += passo + rnd.randrange(0, 6)

COLS = 40
M = {}

def area(nome, rows, sh, chao, andar, montar):
    rnd = random.Random(nome)
    im = novo(COLS, rows, sh, *chao); objs = []
    montar(im, objs, rnd)
    im.save(f'img/rancho/{nome}.png', optimize=True)
    M[nome] = {'w': im.width, 'h': im.height, 'andar': andar, 'objs': [[f'img/rancho/sv-{o[0]}.png'] + list(OB[o[1]]) + o[2:] for o in objs]}

ARV = ['arv1', 'arv2', 'arv3', 'arv4']

def floresta(im, o, r):
    linha_arvores(im, 'normal', ARV, r, -14, 20); linha_arvores(im, 'normal', ARV, r, 4, 24)
    espalha(r, im, 'normal', ['florzinha', 'flores'], 18, 4, 12)
    for nm in ['arv1', 'arv3', 'arv2', 'moita', 'arv4', 'moita', 'arv2']:
        a = OB[nm]; o.append(['normal', nm, r.randrange(20, COLS * T - 50), r.randrange(70, 12 * T - a[3] - 4)])
    espalha(r, im, 'normal', ['arbusto', 'pedra_m'], 6, 5, 11.5, o, False)
area('floresta', 12, 'normal', (4, 1), [0, 3.4, 40, 11.8], floresta)

def campo(im, o, r):
    linha_arvores(im, 'normal', ['arv1', 'moita'], r, -16, 30)
    for x in range(0, COLS * T, 46): im.alpha_composite(FOLHAS['normal'].crop((64, 243, 112, 257)), (x, 30))
    caminho(im, 'normal', 5, 1)
    espalha(r, im, 'normal', ['florzinha', 'flores', 'flor_m'], 14, 3.2, 9.5)
    espalha(r, im, 'normal', ['arbusto', 'canteiro', 'placa', 'moita'], 6, 3.5, 9.6, o, False)
area('campo', 10, 'normal', (4, 1), [0, 3, 40, 9.8], campo)

def lago_(im, o, r):
    linha_arvores(im, 'normal', ARV, r, -16, 24)
    praia(im, 'normal', 3, 6); ondas(im, r, 7, 11, 26)
    espalha(r, im, 'normal', ['pedra_m', 'pedra'], 5, 3.4, 5.6, o, False)
area('lago', 11, 'normal', (4, 1), [0, 3.4, 40, 10.8], lago_)

def vulcao(im, o, r):
    faixa_terra_em_cima(im, 'lava', 2)
    lago(im, 'lava', 3, 6, 7, 4); lago(im, 'lava', 25, 3, 6, 3); lago(im, 'lava', 33, 7, 5, 3)
    for nm in ['rochao', 'rochao2', 'pedras', 'pedras2', 'rochao', 'pedras']:
        a = OB[nm]; im.alpha_composite(FOLHAS['lava'].crop((a[0], a[1], a[0] + a[2], a[1] + a[3])), (r.randrange(0, COLS * T - 32), r.randrange(-6, 10)))
    espalha(r, im, 'lava', ['pedra_alta', 'pedras', 'pedra'], 7, 3, 9.6, o, False)
area('vulcao', 10, 'lava', (10, 2), [0, 2.6, 40, 9.8], vulcao)

def montanha(im, o, r):
    for k in range(3):
        for nm in ['rochao', 'rochao2', 'pedras', 'pedras2'] * 4:
            a = OB[nm]; im.alpha_composite(FOLHAS['pedra'].crop((a[0], a[1], a[0] + a[2], a[1] + a[3])), (r.randrange(-10, COLS * T), -12 + k * 10 + r.randrange(0, 8)))
    espalha(r, im, 'pedra', ['pedra_m', 'pedra'], 10, 3, 9.6)
    espalha(r, im, 'pedra', ['pedra_alta', 'rochao', 'pedras2', 'pedras'], 7, 3.4, 9.6, o, False)
area('montanha', 10, 'pedra', (10, 2), [0, 3.2, 40, 9.8], montanha)

def dojo(im, o, r):
    linha_arvores(im, 'normal', ['arv2', 'arv3'], r, -16, 24)
    caminho(im, 'normal', 2, 6)
    for nm, x in [('placa', 70), ('placa', 560), ('pedra_alta', 24), ('pedra_alta', 604), ('canteiro', 300), ('arbusto', 200), ('arbusto', 430)]: o.append(['normal', nm, x, 3 * T + 4])
area('dojo', 10, 'normal', (4, 1), [0, 3.6, 40, 9.4], dojo)

def vale(im, o, r):
    for k in range(2):
        for nm in ['rochao', 'rochao2', 'pedras2'] * 5:
            a = OB[nm]; im.alpha_composite(FOLHAS['canion'].crop((a[0], a[1], a[0] + a[2], a[1] + a[3])), (r.randrange(-10, COLS * T), -12 + k * 12 + r.randrange(0, 8)))
    espalha(r, im, 'canion', ['pedra', 'pedra_m'], 9, 3, 9.6)
    espalha(r, im, 'canion', ['pedra_alta', 'pedra_alta', 'rochao', 'pedras'], 7, 3.4, 9.6, o, False)
area('vale', 10, 'canion', (10, 2), [0, 3.2, 40, 9.8], vale)

def jardim(im, o, r):
    linha_arvores(im, 'normal', ['moita', 'arv1'], r, -14, 26)
    caminho(im, 'normal', 6, 1)
    espalha(r, im, 'normal', ['flor_v', 'flor_a', 'flor_m', 'flor_b', 'flor_c', 'florzinha', 'flores'], 40, 3, 9.6)
    espalha(r, im, 'normal', ['canteiro', 'flor_v', 'flor_b', 'arbusto'], 7, 3.4, 9.6, o, False)
area('jardim', 10, 'normal', (4, 1), [0, 3, 40, 9.8], jardim)

def usina(im, o, r):
    for x in range(0, COLS * T, 46): im.alpha_composite(FOLHAS['pedra'].crop((64, 243, 112, 257)), (x, 2 * T))
    espalha(r, im, 'pedra', ['pedra', 'pedra_m'], 12, 4, 9.6)
    for x in range(8, COLS * T, 150): torre(im, x, -2)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for x in range(8, COLS * T - 150, 150):
        for dy in (6, 14):
            for k in range(0, 150, 2): d.point((x + 11 + k, -2 + dy + int(5 * __import__('math').sin(k / 150 * 3.1416))), fill=(40, 44, 60, 255))
    espalha(r, im, 'pedra', ['placa', 'pedra'], 5, 3.4, 9.6, o, False)
area('usina', 10, 'pedra', (10, 2), [0, 4, 40, 9.8], usina)

def neve(im, o, r):
    linha_arvores(im, 'neve', ARV, r, -14, 20); linha_arvores(im, 'neve', ARV, r, 4, 26)
    lago(im, 'neve', 26, 6, 8, 3)
    espalha(r, im, 'neve', ['arv2', 'arv4', 'moita', 'pedra_m'], 5, 4.6, 9.6, o, False)
area('neve', 10, 'neve', (4, 1), [0, 4, 40, 9.8], neve)

def escura(im, o, r):
    linha_arvores(im, 'noite', ARV, r, -14, 18); linha_arvores(im, 'noite', ARV, r, 4, 22)
    lago(im, 'noite', 6, 7, 6, 3)
    espalha(r, im, 'noite', ['florzinha', 'pedra'], 8, 4, 9.6)
    espalha(r, im, 'noite', ['arv1', 'arv3', 'moita', 'arv4', 'pedra_alta'], 6, 4.4, 9.6, o, False)
area('escura', 10, 'noite', (4, 1), [0, 4, 40, 9.8], escura)

def ceu(im, o, r):
    from PIL import ImageDraw
    a = np.zeros((im.height, im.width, 4), np.uint8)
    for y in range(im.height):
        t = y / im.height; a[y, :] = (int(96 + 110 * t), int(170 + 60 * t), 255, 255)
    im.paste(Image.fromarray(a)); d = ImageDraw.Draw(im)
    for _ in range(26):
        x = r.randrange(-20, im.width); y = r.randrange(-6, im.height - 10); w = r.randrange(30, 70)
        for k in range(4):
            cx = x + k * w // 4; rr = w // 5 + r.randrange(0, 6)
            d.ellipse([cx - rr, y - rr // 2, cx + rr, y + rr], fill=(255, 255, 255, 235))
        d.rectangle([x - w // 6, y + 4, x + w, y + w // 6 + 2], fill=(255, 255, 255, 235))
        d.line([(x - w // 6, y + w // 6 + 3), (x + w, y + w // 6 + 3)], fill=(205, 222, 245, 255))
area('ceu', 10, 'normal', (4, 1), [0, 1.6, 40, 9.6], ceu)

for k, f in FOLHAS.items():
    if any(o[0].endswith(f'sv-{k}.png') for m in M.values() for o in m['objs']): f.save(f'img/rancho/sv-{k}.png', optimize=True)
json.dump(M, open('tools/rancho_mapas.json', 'w'), indent=0)
print('ok', {k: (v['w'], v['h'], len(v['objs'])) for k, v in M.items()})
