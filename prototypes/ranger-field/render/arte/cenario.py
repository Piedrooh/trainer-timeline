"""Cenário original do campo de prova, pintado por plano. Nenhum pixel vem de jogo, pacote ou acervo."""
import numpy as np

def cor(h): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
def vazio(w, h): return np.zeros((h, w, 4), np.uint8)
def poe(im, x, y, c):
    if 0 <= y < im.shape[0] and 0 <= x < im.shape[1]: im[y, x] = cor(c) if isinstance(c, str) else c
def ret(im, x, y, w, h, c): im[max(0, y):y + h, max(0, x):x + w] = cor(c)
def cola(im, p, x, y):
    for j in range(p.shape[0]):
        for i in range(p.shape[1]):
            if p[j, i, 3] and 0 <= y + j < im.shape[0] and 0 <= x + i < im.shape[1]: im[y + j, x + i] = p[j, i]

def ruido(w, h, passo, semente):
    """Ruído de valor suave, 0 a 1."""
    r = np.random.default_rng(semente)
    gw, gh = w // passo + 3, h // passo + 3
    g = r.random((gh, gw))
    y, x = np.mgrid[0:h, 0:w] / passo
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx
    b = g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy

def vizinho(m, dx, dy, fora=False):
    o = np.full_like(m, fora)
    h, w = m.shape
    o[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)] = m[max(0, dy):h - max(0, -dy), max(0, dx):w - max(0, -dx)]
    return o

def distancia(m, ate=16):
    """Distância (em px, vizinhança alternada) de cada ponto de m até sair de m."""
    d = np.zeros(m.shape, int); v = m.copy()
    for k in range(1, ate + 1):
        d[v] = k
        n = v & vizinho(v, 1, 0, True) & vizinho(v, -1, 0, True) & vizinho(v, 0, 1, True) & vizinho(v, 0, -1, True)
        if k % 2 == 0: n &= vizinho(v, 1, 1, True) & vizinho(v, -1, -1, True) & vizinho(v, 1, -1, True) & vizinho(v, -1, 1, True)
        v = n
    return d

# ---------- grama e chão ----------
G = dict(base='#7cc35f', claro='#8bcf69', escuro='#68b052', fundo='#55994a', ponta='#a6de7e')
TUFOS = [[(0, 1, 'e'), (1, 2, 'e'), (2, 1, 'e'), (3, 0, 'e')], [(0, 0, 'e'), (1, 1, 'e'), (2, 2, 'e'), (3, 1, 'e'), (4, 0, 'e')],
         [(0, 1, 'e'), (1, 2, 'e'), (2, 0, 'p'), (2, 1, 'e'), (3, 2, 'e'), (4, 1, 'e')], [(0, 0, 'p'), (1, 1, 'p'), (2, 0, 'p')]]
def grama(w, h, semente, base=G):
    im = vazio(w, h); im[:] = cor(base['base'])
    n = ruido(w, h, 40, semente) * .7 + ruido(w, h, 14, semente + 1) * .3
    im[n > .56] = cor(base['claro'])
    r = np.random.default_rng(semente + 2)
    for gy in range(0, h, 11):
        for gx in range(0, w, 13):
            if r.random() < .3: continue
            x, y = gx + int(r.integers(0, 9)) + (gy // 11 % 2) * 5, gy + int(r.integers(0, 7))
            for i, j, c in TUFOS[int(r.integers(0, 4))]:
                poe(im, x + i, y + j, base['escuro'] if c == 'e' else base['ponta'])
    return im

def flores(im, pontos):
    for x, y, c, m in pontos:
        for i, j in ((1, 0), (0, 1), (2, 1), (1, 2)): poe(im, x + i, y + j, c)
        poe(im, x + 1, y + 1, m); poe(im, x + 1, y + 3, G['fundo']); poe(im, x + 2, y + 3, G['escuro'])

def caminho(im, m, semente):
    """m: máscara do caminho de terra."""
    w, h = im.shape[1], im.shape[0]
    d = distancia(m, 6)
    n = ruido(w, h, 9, semente)
    im[m] = cor('#e6cd95')
    im[m & (n > .62)] = cor('#dcc086')
    im[m & (d == 1)] = cor('#b9975f')
    im[m & (d == 2)] = cor('#d2b276')
    cima = m & ~vizinho(m, 0, -1)                     # o gramado é um dedinho mais alto: a borda de cima faz sombra
    im[cima] = cor('#a37f4e'); im[vizinho(cima, 0, -1) & m] = cor('#c4a268')
    r = np.random.default_rng(semente + 3)
    ys, xs = np.nonzero(d >= 5)
    for k in r.choice(len(ys), min(len(ys), 46), replace=False):
        x, y = xs[k], ys[k]
        for i, j, c in ((0, 0, '#f3e2b6'), (1, 0, '#f3e2b6'), (0, 1, '#b9975f'), (1, 1, '#b9975f')): poe(im, x + i, y + j, c)
    # fiapos de grama por cima da borda
    bx = np.nonzero(m & (d == 1))
    for k in r.choice(len(bx[0]), len(bx[0]) // 6, replace=False):
        y, x = bx[0][k], bx[1][k]
        poe(im, x, y, G['escuro']); poe(im, x, y - 1, G['base'])

# ---------- água ----------
def agua(w, h, raso, fundo, quadro, semente):
    """Plano da água (só os pixels de água e areia). quadro 0..3."""
    im = vazio(w, h)
    d = distancia(raso, 14)
    onda = [0, 1, 2, 1][quadro]
    im[raso] = cor('#86d9dd')
    n = ruido(w, h, 7, semente)
    im[raso & (n > .6)] = cor('#79cfd8')
    im[raso & (d <= 3)] = cor('#e0c890')
    im[raso & (d == 1)] = cor('#a98a58')
    im[raso & (d == 2)] = cor('#cfb27a')
    im[raso & (d == 4 + onda)] = cor('#f4ffff')
    im[raso & (d > 3) & (d < 4 + onda)] = cor('#c9eef0')
    im[raso & (d == 5 + onda)] = cor('#a8e6e6')
    borda = distancia(fundo, 6)
    f = fundo & raso
    im[f] = cor('#4fa9cf'); im[f & (borda <= 3)] = cor('#67bdd6'); im[f & (borda == 1)] = cor('#74c9d9')
    im[f & (borda > 3) & (n > .55)] = cor('#479fc8')
    r = np.random.default_rng(semente + 9)
    for gy in range(0, h, 12):
        for gx in range(0, w, 18):
            x, y, fase, t = gx + int(r.integers(0, 12)), gy + int(r.integers(0, 8)), int(r.integers(0, 4)), int(r.integers(5, 9))
            k = (quadro + fase) % 4
            if k == 3: continue
            x += k
            if not (0 <= y < h and x + t < w and raso[y, x] and d[y, x] > 9 and d[y, min(w - 1, x + t)] > 9): continue
            c = '#8ed3e6' if f[y, x] else '#c4f2ee'
            for i in range(t - (k == 2) * 2): poe(im, x + i, y + (1 if i in (0, t - 1) else 0), c)
    return im

def anel(quadro):
    """Anéis de água em volta das pernas: devolve (metade de trás, metade da frente)."""
    W, H = 24, 11
    tras, frente = vazio(W, H), vazio(W, H)
    for rx, ry, c, falha in ((7 + quadro * .6, 2.6 + quadro * .3, '#f4ffff', 0), (10.2 + quadro * .6, 4 + quadro * .3, '#bdeeee', 1)):
        for k in range(400):
            a = k / 400 * 2 * np.pi
            x, y = int(np.floor(W / 2 + np.cos(a) * rx)), int(np.floor(H / 2 + np.sin(a) * ry))
            if falha and (k // 25 + quadro) % 4 == 0: continue
            poe(frente if np.sin(a) > 0 else tras, x, y, c)
    return tras, frente

# ---------- grama alta ----------
MOITAS = ["""
....P.....
.P..C..P..
.C..CP.C..
.CP.CP.CP.
.MCMCCMCM.
.MMCMCCMM.
.EMMMCMEE.
.EEMEMMEE.
..EMEMEE..
..EEEEEO..
...OEEO...
...OOOO...
""", """
...P......
P..C...P..
C..C...C..
C..CP.PC..
MCMCCMCMP.
.MCMCCMCM.
.EMMMCMME.
.EEMMMMEE.
..EMEMEE..
..EEEEEO..
...OEEO...
...OOOO...
"""]
CAPIM = dict(O='#2c7042', E='#3b8947', M='#52a54e', C='#77c55b', P='#b6e884')
CAPIM_FUNDO = dict(O='#245f3b', E='#2c7042', M='#3b8947', C='#4a9c4b', P='#62b352')      # as ímpares são mais escuras e soltam a moita da frente
def faixa_grama(variante, impar, balanco, ponta=0):
    """Uma faixa de 16x14 com a raiz na última linha. As faixas ímpares andam meia moita para o lado, e uma tapa o vão da outra.
    ponta -1/1 tira a meia moita que sobraria na beirada do campo."""
    im = vazio(16, 14)
    for n, cx in enumerate((0, 8, 16) if impar else (4, 12)):
        if (ponta < 0 and cx == 0) or (ponta > 0 and cx == 16): continue
        m = [l for l in MOITAS[(variante + (0 if cx in (0, 16) else n)) % 2].strip('\n').split('\n')]
        if impar: m = m[:5] + m[4:]                                    # a de trás é um px mais alta
        desv = ([0, 1, 0, -1] if cx in (4, 8) else [1, 0, -1, 0])[balanco]
        for y, l in enumerate(m):
            for x, q in enumerate(l):
                if q != '.' and 0 <= cx - 5 + x + (desv if y < 4 else 0) < 16:
                    poe(im, cx - 5 + x + (desv if y < 4 else 0), y + 14 - len(m), (CAPIM_FUNDO if impar else CAPIM)[q])
    return im

# ---------- copas e árvores ----------
VERDES = ['#1d4f38', '#2b6c40', '#3c8a47', '#57aa50', '#82cb61', '#b2e583']
def copa(w, h, bolas, semente, tons=VERDES):
    """Copa feita de tufos de folhas; cada tufo tem a própria luz, vinda de cima e da esquerda."""
    im = vazio(w, h); dono = np.full((h, w), -1); luz = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.random.default_rng(semente)
    den = r.random((h, w))
    for k, (cx, cy, rx, ry) in enumerate(bolas):
        ang = np.arctan2((yy - cy) / ry, (xx - cx) / rx)
        rec = 1 + .075 * np.sign(np.sin(ang * (7 + k % 3) + k))        # recorte de folha na borda
        q = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        m = q <= rec ** 2
        l = (-(xx - cx) / rx * .55 - (yy - cy) / ry * .85)
        dono[m] = k; luz[m] = l[m]
    m = dono >= 0
    nivel = np.digitize(luz, [-.62, -.22, .25, .66, .95]).clip(0, 5)
    # folhas soltas: pontinhos em pares perto da troca de tom
    pares = (den > .86) & m
    nivel = np.where(pares, (nivel + 1).clip(0, 5), nivel); pb = vizinho(pares, -1, 0)
    nivel = np.where(pb & m & ~pares, (nivel + 1).clip(0, 4), nivel)
    for t in range(6): im[m & (nivel == t)] = cor(tons[t])
    for dx, dy in ((1, 0), (0, 1)):                                    # risco escuro entre tufos
        v = vizinho(dono, dx, dy, -1); im[m & (v >= 0) & (v != dono) & (v > dono)] = cor(tons[1])
    borda = m & ~(vizinho(m, 1, 0) & vizinho(m, -1, 0) & vizinho(m, 0, 1) & vizinho(m, 0, -1))
    im[borda] = cor('#163f33')
    return im

def arvore(grande=True):
    if grande:
        W, H = 72, 84; tx, tw, th = 36, 14, 24
        bolas = [(20, 42, 17, 14), (53, 42, 17, 14), (36, 47, 20, 14), (16, 29, 14, 13), (57, 29, 14, 13), (27, 17, 16, 14), (47, 17, 15, 14), (36, 30, 20, 16)]
    else:
        W, H = 46, 56; tx, tw, th = 23, 10, 16
        bolas = [(13, 28, 11, 10), (33, 28, 11, 10), (23, 32, 14, 9), (23, 13, 14, 11), (23, 22, 14, 11)]
    tronco, folhas = vazio(W, H), vazio(W, H)
    base = H - 3
    for j in range(th + 6):
        y = base - j; abre = max(0, 3 - j)
        x0, x1 = tx - tw // 2 - abre, tx + tw // 2 + abre
        for x in range(x0, x1):
            t = (x - x0) / (x1 - x0 - 1)
            c = '#3d2822' if x in (x0, x1 - 1) else '#b27c4a' if t < .32 else '#8f5d38' if t < .68 else '#6a432c'
            if c != '#3d2822' and (x * 5 + y * 2) % 11 == 0: c = '#6a432c'
            poe(tronco, x, y, c)
    for x in range(tx - tw // 2 - 2, tx + tw // 2 + 2): poe(tronco, x, base + 1, '#3d2822')
    for x in range(tx - 2, tx + 2): poe(tronco, x, base + 1, '#6a432c')
    for j in range(th - 3, th + 6):                                     # a copa escurece o alto do tronco
        for x in range(tx - tw // 2 + 1, tx + tw // 2 - 1): poe(tronco, x, base - j, '#553627')
    f = copa(W, H, bolas, 7 if grande else 11)
    return tronco, f, (tx, base + 2)

SOMBRA = '#aebbdc'                                            # multiplicada sobre o chão
def sombra(w, h):
    im = vazio(w, h); yy, xx = np.mgrid[0:h, 0:w]
    m = ((xx + .5 - w / 2) / (w / 2)) ** 2 + ((yy + .5 - h / 2) / (h / 2)) ** 2 <= 1
    im[m] = cor(SOMBRA)
    return im

# ---------- platô ----------
def plato(w, h, x0, x1, topo, borda, pe, escada, semente):
    """Platô em três planos separados: (tampo de grama, paredão, escada). Coordenadas de mapa."""
    im, face, esc = vazio(w, h), vazio(w, h), vazio(w, h)
    g = grama(w, h, semente, dict(G, base='#8ccd68', claro='#9ad873', escuro='#74ba58', ponta='#bbe98d'))
    n = (ruido(w, 1, 9, semente + 4)[0] * 5 - 2).round().astype(int)
    cantos = lambda x: max(0, 6 - (x - x0)) // 2 + max(0, 6 - (x1 - 1 - x)) // 2
    for x in range(x0, x1):
        t0 = topo + cantos(x); b = borda + (n[x] if x0 + 3 < x < x1 - 3 else -cantos(x)); p = pe - cantos(x)
        im[t0:b, x] = g[t0:b, x]
        poe(im, x, t0, '#4a8a45'); poe(im, x, t0 + 1, '#c9f09a')
        # paredão: colunas de pedra
        col = (x - x0 + 3) // 11; dentro = (x - x0 + 3) % 11
        for y in range(b, p):
            k = (y - b) / max(1, p - b)
            des = (col * 7) % 9
            junta = (y + des) % 15
            c = '#c79a66' if dentro in (1, 2, 3) else '#ad7f52' if dentro < 9 else '#8a6142'
            if dentro == 10: c = '#5f4132'
            elif junta == 0: c = '#6f4d38'
            elif junta == 1 and dentro < 8: c = '#dcb37c'
            if k > .72 and c not in ('#5f4132', '#6f4d38'): c = {'#c79a66': '#a87a50', '#ad7f52': '#8f6544', '#8a6142': '#704c37', '#dcb37c': '#b98a5a'}[c]
            if y == p - 1: c = '#4a3329'
            poe(face, x, y, c)
        for k, c in enumerate(('#c9f09a', '#6fb455', '#4a8a45', '#33653b')): poe(im, x, b - 2 + k, c)   # beiço de grama
        if x % 5 in (0, 1): poe(im, x, b + 2, '#4a8a45'); poe(im, x, b + 3, '#33653b')
        if x in (x0, x1 - 1):
            for y in range(t0, p): poe(im if y < b else face, x, y, '#4a3329' if y >= b else '#33653b')
        if x in (x0 + 1, x1 - 2):
            for y in range(t0 + 2, b - 2): poe(im, x, y, '#5f9f4c')
    ex0, ex1, ey0, ey1 = escada
    for y in range(ey0, ey1):
        k = (ey1 - 1 - y) % 6
        for x in range(ex0, ex1):
            c = ['#7d6a5c', '#b9a68f', '#d8c8ab', '#d8c8ab', '#eadfc4', '#f7efd9'][k]
            if (x * 3 + (y // 6) * 11) % 23 == 0 and k in (2, 3): c = '#b9a68f'
            poe(esc, x, y, c)
        for a, b in ((ex0 - 4, '#'), (ex1, '#')):
            for i in range(4):
                c = ['#5c4b43', '#cdbb9d', '#a8967e', '#5c4b43'][i]
                if (ey1 - 1 - y) % 12 == 0: c = '#5c4b43'
                if (ey1 - 1 - y) % 12 == 11 and i in (1, 2): c = '#efe4ca'
                poe(esc, a + i, y, c)
    # nenhum px em dois planos: o beiço de grama fica por cima da pedra, e a escada abre o vão dela nos dois
    face[im[..., 3] > 0] = 0
    im[esc[..., 3] > 0] = 0; face[esc[..., 3] > 0] = 0
    return im, face, esc

# ---------- casa, muro e miudezas ----------
def casa():
    """Casa de 80 x 68. Devolve (fachada com o vão da porta aberto, interior, porta fechada), todas no mesmo quadro."""
    W, H = 88, 70
    f, dentro, porta = vazio(W, H), vazio(W, H), vazio(W, H)
    o = '#4a2c2a'
    px0, px1, pt = 35, 53, 46                                  # vão da porta (18 x 24)
    ret(f, 6, 38, 76, 31, o); ret(f, 7, 38, 74, 30, '#f5e6c4')
    for y in range(44, 66, 5):                                 # reboco com fiadas
        for x in range(7, 81):
            if (x + (y // 5 % 2) * 7) % 14 < 9: poe(f, x, y, '#e6d1a6')
    ret(f, 7, 38, 74, 4, '#c8ab82'); ret(f, 7, 42, 74, 1, '#dcc39a')
    ret(f, 7, 64, 74, 4, '#9b8a80'); ret(f, 7, 64, 74, 1, '#bcaba0'); ret(f, 7, 68, 74, 1, o)
    for x in range(12, 80, 9): ret(f, x, 65, 1, 3, '#75665f')
    for x in (7, 78): ret(f, x, 38, 3, 27, '#9a6540'); ret(f, x + (2 if x == 7 else 0), 38, 1, 27, '#6f452f')
    for x in (15, 60):                                         # janelas
        ret(f, x - 1, 46, 15, 14, o); ret(f, x, 47, 13, 12, '#9a6540'); ret(f, x + 1, 48, 11, 9, '#7cc8dc')
        ret(f, x + 1, 48, 11, 2, '#4d97b8'); ret(f, x + 6, 48, 1, 9, '#9a6540'); poe(f, x + 3, 52, '#e4fbff'); poe(f, x + 2, 53, '#e4fbff'); poe(f, x + 9, 52, '#e4fbff'); poe(f, x + 8, 53, '#e4fbff')
        ret(f, x - 2, 59, 17, 3, o); ret(f, x - 1, 59, 15, 2, '#c58a54')
        for i in range(0, 15, 3): poe(f, x - 1 + i, 58, '#ef6f86'); poe(f, x + i, 58, '#6bb256'); poe(f, x + i, 57, '#ef6f86' if i % 2 else '#ffd76b')
    # moldura e vão
    ret(f, px0 - 3, pt - 4, px1 - px0 + 6, 27, o); ret(f, px0 - 2, pt - 3, px1 - px0 + 4, 26, '#9a6540'); ret(f, px0 - 2, pt - 3, px1 - px0 + 4, 1, '#c58a54')
    f[pt:H, px0:px1] = 0
    # telhado com beiral
    for y in range(0, 41):
        ab = min(6, y // 3) if y < 18 else 6
        x0, x1 = 7 - ab, W - 7 + ab
        fila = (y + 1) // 6
        for x in range(x0, x1):
            k = (y + 1) % 6; t = (x + (fila % 2) * 5) % 10
            c = '#ee8a5f' if k in (1, 2) else '#dc6f4c' if k in (3, 4) else '#bf5540'
            if t == 0: c = '#a84639'
            elif k == 0: c = '#8f3934'
            elif k == 1 and t in (2, 3, 4): c = '#ffab7c'
            if y < 3: c = ['#8f3934', '#ffb98c', '#dc6f4c'][y]
            if x in (x0, x1 - 1): c = '#5e2a2c'
            poe(f, x, y, c)
        if y == 0:
            for x in range(x0, x1): poe(f, x, y, '#5e2a2c')
    ret(f, 1, 40, W - 2, 1, '#5e2a2c')
    for x in range(1, W - 1):
        if (x + 3) % 10 in (0, 1): poe(f, x, 40, '#bf5540')
    # interior
    ret(dentro, px0, pt, px1 - px0, H - pt - 1, '#2c2130'); ret(dentro, px0, H - 9, px1 - px0, 8, '#6b4a3b')
    for x in range(px0, px1, 6): ret(dentro, x, H - 9, 1, 8, '#4d342e')
    ret(dentro, px0 + 2, H - 7, px1 - px0 - 4, 5, '#a8504f'); ret(dentro, px0 + 3, H - 6, px1 - px0 - 6, 3, '#d47a63')
    # porta
    ret(porta, px0, pt, px1 - px0, H - pt - 1, o); ret(porta, px0 + 1, pt + 1, px1 - px0 - 2, H - pt - 3, '#a9683e')
    for x in range(px0 + 5, px1 - 2, 4): ret(porta, x, pt + 1, 1, H - pt - 3, '#7d4a30')
    ret(porta, px0 + 1, pt + 1, px1 - px0 - 2, 1, '#cf8f58'); ret(porta, px1 - 5, pt + 12, 2, 2, '#ffd76b')
    return f, dentro, porta, (W // 2, H)

def muro(n=3):
    """Muro de pedra baixo: n células de frente, 22 de altura."""
    W, H = 16 * n, 23
    im = vazio(W, H); o = '#4b4450'
    ret(im, 0, 0, W, H, o)
    ret(im, 1, 1, W - 2, 7, '#cfc8bd'); ret(im, 1, 1, W - 2, 1, '#efeae0'); ret(im, 1, 7, W - 2, 1, '#8f8791')
    for x in range(11, W - 3, 14): ret(im, x, 1, 1, 7, '#a29a9c')
    for k, y in enumerate((8, 13, 18)):
        alt = 5 if k < 2 else 4
        x = -((k % 2) * 6) + 1
        while x < W - 1:
            a, b = max(1, x), min(W - 1, x + 11)
            if b > a:
                ret(im, a, y, b - a, alt - 1, '#a59ca0'); ret(im, a, y, b - a, 1, '#bdb5b5'); ret(im, a, y + alt - 2, b - a, 1, '#837b86')
            x += 12
    for x, y in ((3, 7), (4, 8), (5, 8), (22, 7), (23, 8), (24, 7), (40, 7), (41, 8)): poe(im, x, y, '#6bb256') if x < W - 1 else None
    im[0, 0] = im[0, -1] = 0
    return im, (W // 2, H)

def pedra():
    im = copa(22, 17, [(11, 9, 9.5, 7)], 5, ['#5d5667', '#77707e', '#958d97', '#b3abae', '#cfc8c4', '#ebe6dc'])
    for y in range(17):
        for x in range(22):
            if tuple(im[y, x][:3]) == cor('#163f33')[:3]: im[y, x] = cor('#3f3949')
    return im, (11, 16)

def placa():
    im = vazio(18, 20); o = '#4a2c2a'
    ret(im, 7, 10, 4, 9, o); ret(im, 8, 10, 2, 8, '#9a6540')
    ret(im, 0, 1, 18, 11, o); ret(im, 1, 2, 16, 9, '#c58a54'); ret(im, 1, 2, 16, 1, '#e6b27a'); ret(im, 1, 10, 16, 1, '#9a6540')
    for a, b, c in ((3, 5, 9), (3, 7, 6), (11, 7, 4)): ret(im, a, b, c, 1, '#6f452f')
    im[1, 0] = im[1, 17] = im[11, 0] = im[11, 17] = 0
    return im, (9, 19)

def mata_da_frente(w, semente):
    """Copas da beirada sul: ficam sempre por cima de quem passa."""
    H = 40; im = vazio(w, H); r = np.random.default_rng(semente)
    bolas = []
    x = -6
    while x < w - 14:
        bolas.append((x, 24 + int(r.integers(0, 5)), 15, 13)); x += 19
    x = 4
    while x < w - 16:
        bolas.append((x, 37 + int(r.integers(0, 4)), 17, 13)); x += 22
    return copa(w, H, bolas, semente)
