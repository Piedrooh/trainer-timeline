"""Primeira versão dos mapas da Ilha das Marés, em TMX (Tiled).

A ilha é desenhada inteira numa grade de 144 x 72 tiles (a mesma grade e os mesmos setores de 48 x 36 do blockout do CON-07) e
depois fatiada em seis mapas; por isso chão, rio, costa e encostas continuam de um mapa para o outro. O farol por dentro é um mapa à parte.
ATENÇÃO: rodar de novo recria os .tmx do zero e apaga o que foi editado à mão no Tiled. Depois do Tiled, rode só o exporta.py.
Uso: python3 prototypes/ilha/world/ferramentas/gera_ilha.py"""
import json, math, os, random
import xml.etree.ElementTree as ET
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); TILED = os.path.abspath(AQUI + '/../tiled')
T, GW, GH, SW, SH = 24, 144, 72, 48, 36
IDS = json.load(open(TILED + '/terreno-ilha.ids.json')); CHEIO = (1,) * 8
CONJ = {k: {} for k in IDS['conjuntos']}
for k, l in IDS['conjuntos'].items():
    for i, m, n in l: CONJ[k].setdefault(tuple(m), []).append(i)
FIXO = IDS['fixos']
PECAS = {}
for t in ET.parse(TILED + '/pecas-ilha.tsx').getroot().findall('tile'):
    im = t.find('image'); PECAS[t.get('type')] = (int(t.get('id')), int(t.get('width') or im.get('width')), int(t.get('height') or im.get('height')))
N_TERRENO = 1 + max(max(i for i, _, _ in l) for l in IDS['conjuntos'].values()); N_TERRENO = max(N_TERRENO, 1 + max(FIXO.values()))

# ---------- utilidades de máscara ----------
def zero(w=GW, h=GH): return np.zeros((h, w), bool)
def elipse(cx, cy, rx, ry, onda=0., s=0, w=GW, h=GH):
    Y, X = np.mgrid[0:h, 0:w]; dx, dy = (X + .5 - cx) / rx, (Y + .5 - cy) / ry; a = np.arctan2(dy, dx); f = random.Random(s); p = [f.random() * 6.28 for _ in range(3)]
    k = 1 + onda * (np.sin(2 * a + p[0]) * .5 + np.sin(3 * a + p[1]) * .6 + np.sin(5 * a + p[2]) * .35); return dx * dx + dy * dy < k * k
def caixa(x0, y0, x1, y1, w=GW, h=GH): m = zero(w, h); m[y0:y1 + 1, x0:x1 + 1] = 1; return m
def incha(m, n=1, diag=True):
    for _ in range(n):
        p = np.pad(m, 1); q = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        m = q | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:] if diag else q
    return m
def murcha(m, n=1): return ~incha(~m, n)
def firma(m):
    """tira pontas e frestas de 1 tile, que não têm encaixe bonito"""
    for _ in range(8):
        p = np.pad(m, 1, mode='edge'); n, s, o, l = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
        q = (m | (n & s) | (o & l)) & ~(m & ((~n & ~s) | (~o & ~l)))
        if (q == m).all(): break
        m = q
    return m
def risca(pts, m=None, larg=2):
    """caminho de `larg` tiles; o ponto é o canto de cima à esquerda"""
    m = zero() if m is None else m
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(abs(bx - ax), abs(by - ay), 1)
        for i in range(n + 1): x, y = round(ax + (bx - ax) * i / n), round(ay + (by - ay) * i / n); m[y:y + larg, x:x + larg] = 1
    return m
def encaixe(M):
    """máscara de 8 vizinhos de cada célula (a borda do mundo repete), com canto só quando os dois lados existem"""
    p = np.pad(M, 1, mode='edge'); v = [p[:-2, 1:-1], p[:-2, 2:], p[1:-1, 2:], p[2:, 2:], p[2:, 1:-1], p[2:, :-2], p[1:-1, :-2], p[:-2, :-2]]
    for c, a, b in ((1, 0, 2), (3, 2, 4), (5, 4, 6), (7, 6, 0)): v[c] = v[c] & v[a] & v[b]
    return v
def pinta(nome, M, r, varia=0.):
    v = encaixe(M); o = np.zeros(M.shape, int)
    for y, x in zip(*np.where(M)):
        l = CONJ[nome].get(tuple(int(q[y, x]) for q in v)) or CONJ[nome][CHEIO]; o[y, x] = 1 + (r.choice(l[1:]) if len(l) > 1 and r.random() < varia else l[0])
    return o
def ponha(C, nome, x, y): C[y, x] = FIXO[nome] + 1

# ---------- a ilha ----------
R = random.Random(20270101)
X = np.arange(GW)
def crista(x):   # última linha do planalto (nível 1); reta nas escadas e nas divisas
    return 40 if x < 42 else round(40 - (x - 42) * 8 / 12) if x < 54 else 32 if x < 92 else round(32 + (x - 92) * 9 / 12) if x < 104 else 41
terra = elipse(71.5, 36, 67.5, 33.2, .0); Y_, X_ = np.mgrid[0:GH, 0:GW]
ang = np.arctan2((Y_ - 36) / 33., (X_ - 71.5) / 67.); k = 1 + .07 * np.sin(5 * ang + 1) + .06 * np.sin(9 * ang + 2.4) + .05 * np.sin(16 * ang)
terra = (np.abs((X_ + .5 - 71.5) / 67.) ** 2.7 + np.abs((Y_ + .5 - 36) / 33.) ** 2.7) < k - .02; terra |= elipse(126.5, 51, 11.5, 11.2, .05, 2) | elipse(20, 20, 14, 12, .05, 3) | elipse(117, 59, 8, 6.4, .05, 9)   # cabo do farol e encosta da vila
terra &= ~elipse(22.5, 72, 12, 9.5, .06, 3)                       # enseada do cais
terra &= ~elipse(104.5, 70, 10, 9, .05, 5)                        # baía do mergulho
ilhota = elipse(104.5, 67, 2.6, 1.9); terra = firma(terra) | firma(ilhota); mar = ~terra
nv1 = murcha(terra, 1) & np.array([[y <= crista(x) for x in range(GW)] for y in range(GH)]); nv1 = firma(nv1)
cabo1 = firma(elipse(127.5, 50, 7.4, 6.2) & (Y_ <= 55) | caixa(122, 47, 133, 55)) & murcha(terra, 1); cabo2 = caixa(123, 45, 132, 51)
nv2 = firma((elipse(72.5, 13, 17.5, 9.5, .05, 8) & (Y_ >= 5) & (Y_ <= 20) | caixa(60, 12, 85, 20)) & murcha(nv1, 1))
obs2 = firma((elipse(119, 12, 14, 9, .04, 2) & (Y_ <= 18) | caixa(108, 11, 129, 18)) & murcha(nv1, 1))
nv3 = firma(caixa(62, 8, 82, 13) & murcha(nv2, 1))
NIVEIS = [nv1 | cabo1, nv2 | obs2 | cabo2, nv3]; nivel = sum(m.astype(int) for m in NIVEIS)
borda = lambda M: M & ~np.minimum.reduce([q for q in [np.pad(M, 1, mode='edge')[1 + j:GH + 1 + j, 1 + i:GW + 1 + i] for j in (-1, 0, 1) for i in (-1, 0, 1)]])
encosta = borda(NIVEIS[0]) | borda(NIVEIS[1]) | borda(NIVEIS[2])
# escadas: (id, x, última linha do patamar de cima, nível de baixo, nível de cima); 2 x 2 tiles
ESCADAS = [('escada-da-vila', 22, 40, 0, 1), ('escada-da-mata', 73, 32, 0, 1), ('escada-da-costa', 120, 41, 0, 1), ('escada-do-patio', 71, 20, 1, 2), ('escada-do-templo', 71, 13, 2, 3), ('escada-do-observatorio', 118, 18, 1, 2), ('escada-do-cabo', 127, 55, 0, 1), ('escada-do-farol', 127, 51, 1, 2)]
escada = zero()
for n, x, y, a, b in ESCADAS:
    assert nivel[y, x] == b and nivel[y, x + 1] == b and nivel[y + 1, x] == a and nivel[y + 2, x] == a and encosta[y, x], (n, nivel[y - 1:y + 3, x:x + 2]); escada[y:y + 2, x:x + 2] = 1

CAMINHOS = {
    'principal': [[(22, 58), (22, 24)], [(22, 48), (54, 48), (72, 48)], [(22, 23), (36, 24), (47, 23), (60, 23), (71, 23), (95, 22), (118, 22)], [(73, 23), (73, 50)], [(72, 48), (78, 51), (90, 53), (118, 53)], [(118, 22), (120, 26), (120, 44), (117, 49), (116, 53)]],
    'locais': [[(15, 19), (15, 23), (22, 23)], [(23, 15), (23, 23)], [(33, 19), (33, 23)], [(29, 31), (29, 27), (24, 24)], [(33, 55), (33, 58), (22, 57)], [(13, 56), (22, 56)], [(71, 23), (71, 12)], [(118, 22), (118, 16), (111, 16)], [(120, 28), (128, 28)], [(118, 22), (127, 22)],
               [(116, 53), (119, 58), (127, 58), (127, 50)]],
    'sul': [[(24, 57), (34, 59), (47, 60), (60, 60), (66, 58), (73, 51)]],
    'corte': [[(54, 48), (54, 40), (58, 38), (72, 38)]]}
trilha = zero()
for g in CAMINHOS.values():
    for p in g: risca(p, trilha)
# rio: nasce no planalto das ruínas, cai pela encosta e corta a mata até o mar
rio = elipse(84, 28, 3.4, 1.9) | risca([(83, 28), (83, 35)]) | elipse(84, 37, 3.6, 2.0); risca([(82, 37), (80, 41), (62, 41), (62, 57), (57, 62), (56, 71)], rio); queda = zero(); queda[32:34, 83:85] = 1
rio = firma(rio) & terra | queda
PONTES = [('ponte-da-nascente', 'lo', 60, 48, 6), ('ponte-do-sul', 'lo', 56, 60, 6), ('ponte-do-norte', 'ns', 73, 39, 6)]
praca = elipse(23, 24, 5.6, 3.6); patio = elipse(72, 17, 7, 1.9) | caixa(67, 9, 76, 12) | caixa(68, 14, 75, 17); largo = elipse(111, 16.6, 5, 1.6) | caixa(125, 49, 130, 50); calcada = firma((praca | patio | largo) & ~encosta) & ~escada
trilha = (trilha & terra & ~encosta & ~escada & ~calcada)
# piscinas naturais: rasas, dá para entrar a pé; a do meio tem um fundo
pocas = elipse(101, 58.5, 2.6, 1.6, .08, 1) | elipse(111, 58, 3.4, 2.1, .06, 2) | elipse(117, 62.4, 3, 1.7, .05, 4); pocas = firma(pocas & murcha(terra, 1) & ~incha(trilha, 1))
dist = np.full((GH, GW), 99); q = mar.copy()
for i in range(1, 12): n = incha(q, 1, i % 2 == 0); dist[n & ~q] = i; q = n
areia = terra & (nivel == 0) & ((dist <= 3) | elipse(22, 58, 15, 5) | elipse(109, 59, 16, 6.5, .06, 6) | elipse(127, 59, 9, 4)); areia |= terra & ~murcha(terra, 1)
grama = firma(terra & ~areia)
fundo = mar & ~incha(terra, 1); fundo |= mar & (Y_ < 43)
raso = mar & ~fundo

# ---------- mata fechada: miolo da mata, bosques e divisas entre setores ----------
passa = incha(trilha | escada | calcada, 1)
aberto = incha(trilha, 1) | elipse(73, 52, 8, 4.6, .1, 1) | elipse(89, 42, 5.5, 3.4, .12, 2) | elipse(54, 55, 3.6, 2.4, .1, 3) | elipse(70, 64, 6.5, 3.2, .1, 4) | elipse(86, 62, 6.5, 3.4, .12, 5) | incha(rio, 1) | risca([(86, 53), (86, 60)], larg=3) | risca([(70, 60), (72, 55)], larg=3) | risca([(85, 51), (88, 44)], larg=3) | risca([(54, 50), (53, 54)], larg=3)
setor_mata = caixa(48, 34, 95, 71)
mata = setor_mata & (nivel == 0) & ~aberto
bosques = elipse(6, 30, 6, 5, .15, 1) | elipse(40, 12, 5, 4, .15, 2) | elipse(8, 48, 6, 4, .15, 3) | elipse(38, 44, 7, 2.6, .1, 4) | elipse(54, 13, 4, 5, .12, 5) | elipse(93, 12, 4, 5, .12, 6) | elipse(57, 29, 6, 2.2, .1, 7) | elipse(96, 30, 8, 3.4, .1, 8) | elipse(138, 32, 3, 5, .1, 9) | elipse(104, 47, 6, 2.6, .1, 10) | elipse(8, 20, 4, 4, .1, 11)
mata |= bosques
divisa = zero(); divisa[:, 46:50] = 1; divisa[:, 94:98] = 1; divisa[34:38] = 1
GUIAS = [('v', 48, 23), ('v', 96, 22), ('v', 48, 48), ('v', 96, 53), ('v', 48, 60), ('h', 36, 22), ('h', 36, 73), ('h', 36, 120)]
mata |= divisa
mata &= terra & ~passa & ~encosta & ~incha(escada, 2) & ~rio & ~calcada
# a moita do atalho: o trecho do Cut fica entre paredes de mata, com uma passagem de 2 tiles
CORTE = (54, 42); cx, cy = CORTE; lado = setor_mata & (nivel == 0) & (Y_ >= cy - 2) & (Y_ <= cy + 1) & (X_ < 62) & ~rio; mata |= lado & ~caixa(cx, cy - 2, cx + 1, cy + 1); mata &= ~risca([(54, 48), (54, 40)])
mata = firma(mata) & ~trilha & ~encosta & ~rio & ~escada; mata &= ~elipse(104.5, 67, 4, 3)
capim = firma((elipse(12, 32, 5, 3, .1, 1) | elipse(41, 30, 4, 2.4, .1, 2) | elipse(66, 28, 4, 2, .1, 3) | elipse(90, 42, 3, 1.8, .1, 4) | elipse(70, 64, 4, 1.8, .1, 5) | elipse(86, 62, 4, 2, .1, 6) | elipse(104, 27, 4, 2.6, .1, 7) | elipse(38, 52, 4, 1.8, .1, 8) | elipse(77, 54, 2.6, 1.6, .1, 9) | elipse(108, 46, 3, 1.6, .1, 3) | elipse(63, 16, 2.4, 1.6)) & murcha(grama, 1) & ~passa & ~encosta & ~mata & ~rio & ~incha(rio, 1))
# ruínas: o templo é um recinto sem teto, aberto para o sul
muro = caixa(66, 9, 77, 12) & ~caixa(68, 10, 75, 12); muro = muro & (nivel == 3) & ~encosta

# ---------- camadas ----------
C = {}
def camadas():
    r = random.Random(7)
    C['areia'] = pinta('areia', np.ones_like(terra), r, 0); C['mar-raso'] = pinta('mar-raso', mar | pocas, r); C['mar-fundo'] = pinta('mar-fundo', fundo, r)
    C['grama'] = pinta('grama', grama, r, .0); C['rio'] = np.where(rio, pinta('rio', rio | mar, r), 0); C['trilha'] = pinta('trilha', trilha, r); C['calcada'] = pinta('calcada', calcada, r); C['capim'] = pinta('capim', capim, r, .15)
    e = np.zeros_like(C['areia'])
    for M in NIVEIS: p = pinta('encosta', M, r); b = borda(M); e[b] = p[b]
    e[queda] = 0; C['encosta'] = e; C['queda'] = np.where(queda, CONJ['mar-raso'][CHEIO][0] + 1, 0)
    s = np.zeros_like(e)
    for _, x, y, _, _ in ESCADAS:
        for j in range(2):
            for i in range(2): ponha(s, f'escada-{"ed"[i]}{j}', x + i, y + j)
    C['escada'] = s; C['mata'] = pinta('mata', mata, r); C['muro'] = pinta('muro', muro, r); p = np.zeros_like(e)
    for _, d, x, y, n in PONTES:
        for i in range(n):
            for j in range(2): ponha(p, f'ponte-lo-{"tb"[j]}{i % 2}' if d == 'lo' else f'ponte-ns-{"ed"[j]}{i % 2}', *((x + i, y + j) if d == 'lo' else (x + j, y + i)))
    for y in range(61, 69):
        for i in range(3): ponha(p, f'ponte-ns-{"emd"[i]}{y % 2}', 21 + i, y)
    C['ponte'] = p
camadas()
ponte = C['ponte'] > 0

# ---------- peças, entidades, portas (coordenadas globais em tiles; x,y = base) ----------
OB = {k: [] for k in ('pecas', 'entidades', 'portas', 'entradas', 'atalhos', 'escadas')}; usados = []
def peca(n, x, y, raio=1.2, esp=0): OB['pecas'].append({'peca': n, 'x': x, 'y': y, 'esp': esp}); usados.append((x, y, raio))
def ent(i, k, x, y, **p): OB['entidades'].append({'nome': i, 'tipo': k, 'x': x, 'y': y, 'props': p}); usados.append((x, y, 1.1))
for n, x, y in (('casa-vermelha', 16, 19), ('casa-laranja', 24, 15), ('casa-azul', 34, 19), ('casa-laranja', 30, 31), ('casa-azul', 34, 55), ('casa-vermelha', 14, 56), ('laboratorio', 112, 15.8), ('torre', 119.6, 14.4), ('farol', 128, 48.6)): peca(n, x, y, 4.2)
for n, x, y in (('poco', 23.2, 24.6), ('mural', 28.2, 21.6), ('mesa', 18, 27.6), ('cesta', 18.2, 28.6), ('caixa', 16.8, 27.8), ('mesa', 20.6, 28.4), ('saco', 21.9, 28.5), ('barril', 26.4, 28.2), ('banco', 27.6, 26), ('canteiro', 12.4, 20.4), ('canteiro', 37.8, 19.6), ('cerca', 9, 25), ('cerca', 11, 25),
                ('caixote', 18.6, 56.6), ('caixa', 19.4, 57.6), ('barril', 9.8, 57.2), ('caixote', 25.6, 60.4), ('barril', 26.6, 60.8), ('caixa', 19.5, 60.8), ('palmeira', 12, 59), ('palmeira', 29.6, 61.4), ('palmeira', 38, 62.6), ('palmeira', 42, 57.6), ('palmeira', 15, 60.2),
                ('pilar', 67.4, 16), ('pilar', 76.6, 16), ('pilar', 67.4, 19), ('pilar', 76.6, 19), ('pilar-p', 64, 19.4), ('pilar', 62.6, 14.2), ('pilar-p', 80.6, 18.6), ('pedra-alta', 82, 16), ('pedra', 84, 19), ('pedra-alta', 60.6, 18), ('rocha-p', 78.8, 18.4), ('tocha', 68.7, 14.0), ('tocha', 75.3, 14.0), ('pedra-alta', 69.4, 11.2), ('pedra-alta', 74.6, 11.2), ('pilar', 69, 24.9), ('pilar', 75.4, 25.2), ('pilar-p', 56, 25.8), ('pedra', 88, 25.6),
                ('canteiro', 127, 30.6), ('canteiro', 128.6, 30.6), ('canteiro', 130.2, 30.6), ('canteiro', 127, 31.9), ('canteiro', 128.6, 31.9), ('canteiro', 130.2, 31.9), ('cerca', 126.5, 33.2), ('cerca', 128.5, 33.2), ('cerca', 130.5, 33.2), ('barril', 125.4, 30.4), ('banco', 128.9, 21.9), ('caixa', 107.6, 16.2), ('caixote', 108.6, 15.9),
                ('pedra', 98, 61), ('pedra-escura', 108.6, 60.4), ('rocha', 113.6, 61), ('pedra', 119.4, 63.6), ('palmeira', 97.8, 56.6), ('palmeira', 121.8, 57), ('palmeira', 108, 55.8), ('palmeira', 123, 61.4), ('palmeira', 131.4, 58.6), ('rocha-p', 103.2, 56.8), ('pedra-alta', 124.4, 54.6), ('pedra-alta', 131.4, 54.4)): peca(n, x, y, 1.3)
peca('barco', 26, 67.2, 2)
ent('barco-retorno', 'exit', 23.2, 67.4, titulo='Barco de volta', nota='o host decide para onde volta'); ent('poi-armazem-cais', 'poi', 14, 56.7, titulo='Armazém do cais'); ent('poi-casa-barqueiro', 'poi', 34, 55.7, titulo='Casa do barqueiro'); ent('poi-praia-enseada', 'poi', 32, 62, titulo='Praia da Enseada')
ent('npc-pescador', 'npc', 20.6, 26.4, titulo='Pescador', papel='aceite, pista'); ent('poi-loja', 'poi', 16, 19.7, titulo='Loja da vila'); ent('poi-casa-vila', 'poi', 24, 15.7, titulo='Casa'); ent('poi-posto', 'poi', 34, 19.7, titulo='Posto de atendimento'); ent('poi-armazem-vila', 'poi', 30, 31.7, titulo='Armazém da vila'); ent('poi-mural', 'poi', 28.2, 22.4, titulo='Mural'); ent('poi-praca', 'poi', 23.4, 25.8, titulo='Praça e fonte'); ent('poi-feira', 'poi', 19.2, 29.4, titulo='Feira')
ent('poi-clareira', 'poi', 75, 53, titulo='Clareira'); ent('poi-nascente', 'poi', 88.4, 40.6, titulo='Nascente e cachoeira'); ent('poi-clareira-sul', 'poi', 70, 65, titulo='Clareira do sul'); ent('poi-bosque-leste', 'poi', 86, 63.4, titulo='Bosque do leste')
ent('npc-pesquisador', 'npc', 115.2, 17.4, titulo='Pesquisador', papel='relato, entrega'); ent('poi-laboratorio', 'poi', 112, 16.6, titulo='Laboratório'); ent('poi-torre', 'poi', 119.6, 15.2, titulo='Torre de comunicação'); ent('poi-estufa', 'poi', 128.6, 29.4, titulo='Estufa'); ent('poi-mirante', 'poi', 127.6, 23.2, titulo='Mirante costeiro')
ent('poi-templo', 'poi', 72, 11.4, titulo='Templo do Guardião'); ent('poi-patio', 'poi', 72, 17.6, titulo='Pátio das ruínas'); ent('poi-marco', 'poi', 71.6, 25.6, titulo='Marco da encruzilhada')
ent('caixa-praia', 'inspect', 105.4, 57.6, titulo='Caixa na praia', passo='peca-a'); peca('caixote', 105.4, 57.2, 1)
ent('componente-litoral', 'collect', 117, 62.6, titulo='Componente na piscina', passo='peca-b'); ent('componente-dive', 'collect', 104.5, 67.3, titulo='Componente na ilhota', passo='peca-b', rota='dive'); ent('poi-piscinas', 'poi', 111, 60.7, titulo='Piscinas naturais'); ent('poi-farol', 'poi', 125.6, 50.3, titulo='Farol'); ent('poi-gruta-costeira', 'poi', 113, 44.4, titulo='Gruta costeira (fechada)')
peca('pedra-escura', 111.6, 44.0, 1.6); peca('pedra', 114.4, 44.0, 1.6)
# atalhos por habilidade: sempre opcionais. "abre" tira a moita; "liga" leva de um ponto ao outro e volta
OB['atalhos'] += [{'nome': 'atalho-cut-mata', 'tipo': 'abre', 'x': 55, 'y': 44.6, 'props': {'habilidade': 'cut', 'caixa_tiles': f'{cx},{cy - 1},2,2', 'de': 'atalho-cut-sul', 'ate': 'atalho-cut-norte'}},
                  {'nome': 'atalho-dive-ilhota', 'tipo': 'liga', 'x': 110.5, 'y': 61.9, 'props': {'habilidade': 'dive', 'de': 'atalho-dive-margem', 'ate': 'atalho-dive-ilhota-chegada'}},
                  {'nome': 'atalho-dig-ruinas', 'tipo': 'liga', 'x': 61.5, 'y': 24.9, 'props': {'habilidade': 'dig', 'de': 'atalho-dig-baixo', 'ate': 'atalho-dig-alto'}}]
for n, x, y in (('atalho-cut-sul', 55, 44.6), ('atalho-cut-norte', 55, 40.6), ('atalho-dive-margem', 110.5, 61.9), ('atalho-dive-ilhota-chegada', 105.4, 67.6), ('atalho-dig-baixo', 61.5, 26), ('atalho-dig-alto', 62.5, 17.4)): OB['entradas'].append({'nome': n, 'tipo': 'atalho', 'x': x, 'y': y, 'props': {}}); usados.append((x, y, 1.4))
for i in range(2): peca('moita-cortavel', cx + .5 + i * 1.0, cy + .9, .5)
MAPAS = {'vila-mares': (0, 0), 'ruinas-guardiao': (1, 0), 'observatorio-mare': (2, 0), 'cais-enseada': (0, 1), 'mata-nascente': (1, 1), 'costa-piscinas': (2, 1)}; NOME = {v: k for k, v in MAPAS.items()}
TIT = {'vila-mares': 'Vila das Marés', 'ruinas-guardiao': 'Ruínas do Guardião', 'observatorio-mare': 'Observatório de Maré', 'cais-enseada': 'Cais da Enseada', 'mata-nascente': 'Mata da Nascente', 'costa-piscinas': 'Costa das Piscinas', 'farol-interior': 'Farol por dentro'}
CURTO = {'vila-mares': 'vila', 'ruinas-guardiao': 'ruinas', 'observatorio-mare': 'observatorio', 'cais-enseada': 'cais', 'mata-nascente': 'mata', 'costa-piscinas': 'costa', 'farol-interior': 'farol'}
INICIO = {'cais-enseada': (22.5, 60.2), 'vila-mares': (23, 33), 'mata-nascente': (51, 49), 'ruinas-guardiao': (51, 24), 'observatorio-mare': (99, 23), 'costa-piscinas': (121, 39)}
for k, (x, y) in INICIO.items(): OB['entradas'].append({'nome': 'inicio', 'tipo': 'inicio', 'x': x, 'y': y, 'props': {}})
def porta(a, b, x, y, dx, dy, suf=''):
    """porta na divisa e o ponto de chegada, 3 tiles para dentro, para quem volta por ela"""
    OB['portas'].append({'nome': f'porta-{CURTO[a]}-{CURTO[b]}{suf}', 'tipo': 'porta', 'x': x - dx * .5, 'y': y - dy * .5, 'props': {'para': b, 'entrada': f'de-{CURTO[a]}{suf}'}})
    OB['entradas'].append({'nome': f'de-{CURTO[b]}{suf}', 'tipo': 'chegada', 'x': x - dx * 3, 'y': y - dy * 3, 'props': {}}); usados.extend([(x - dx * .5, y - dy * .5, 1.5), (x - dx * 3, y - dy * 3, 1.5)])
def tile_da_trilha(d, n, aprox):   # meio da passagem de 2 tiles na divisa
    l = trilha[:, n] & trilha[:, n - 1] if d == 'v' else trilha[n] & trilha[n - 1]; i = [q for q in np.where(l)[0] if abs(q - aprox) < 4]; return (min(i) + max(i) + 1) / 2
for d, n, ap in GUIAS:
    c = tile_da_trilha(d, n, ap); suf = '-sul' if (d, n, ap) == ('v', 48, 60) else ''
    if d == 'v': a, b = NOME[(n // SW - 1, int(c) // SH)], NOME[(n // SW, int(c) // SH)]; porta(a, b, n, c, 1, 0, suf); porta(b, a, n, c, -1, 0, suf)
    else: a, b = NOME[(int(c) // SW, 0)], NOME[(int(c) // SW, 1)]; porta(a, b, c, n, 0, 1); porta(b, a, c, n, 0, -1)
OB['portas'].append({'nome': 'porta-costa-farol', 'tipo': 'porta', 'x': 128, 'y': 49.0, 'props': {'para': 'farol-interior', 'entrada': 'de-costa', 'requer': 'peca-a,peca-b'}}); OB['entradas'].append({'nome': 'de-farol', 'tipo': 'chegada', 'x': 128, 'y': 50.7, 'props': {}}); usados += [(128, 49, 2), (128, 50.7, 1.5)]
for n, x, y, a, b in ESCADAS: OB['escadas'].append({'nome': n, 'tipo': 'escada', 'x': x, 'y': y, 'lw': 2, 'lh': 2, 'props': {'nivel_baixo': a, 'nivel_alto': b}}); usados.append((x + 1, y + 1, 2.2))

# árvores só onde a copa não tampa quem passa; enfeites por cima do chão livre
seguro = lambda m, x, y: 0 <= y < GH and 0 <= x < GW and m[y, x]
def espalha(M, nomes, n, d, r, teste=None, base=.9):
    ys, xs = np.where(M); t = k = 0
    while k < n and t < n * 40 and len(ys):
        t += 1; i = r.randrange(len(ys)); x, y = xs[i] + r.random(), ys[i] + base
        if teste and not teste(int(x), int(y)) or any((x - a) ** 2 + (y - b) ** 2 < (d + c) ** 2 for a, b, c in usados): continue
        usados.append((x, y, 0)); OB['pecas'].append({'peca': r.choice(nomes), 'x': x, 'y': y, 'esp': r.randint(0, 1)}); k += 1
r = random.Random(11); copa = lambda x, y: all(seguro(mata | mar, x + i, y - j) for i in (-1, 0, 1) for j in (0, 1, 2, 3)) and all(seguro(mata, x + i, y) for i in (-1, 0, 1))
espalha(mata, ['arvore-1', 'arvore-2', 'arvore-3'], 420, 1.75, r, copa)
espalha(mata, ['moita', 'moita-p'], 150, 1.3, r, lambda x, y: seguro(mata, x, y - 1) and seguro(mata, x, y + 1))
livre = grama & ~trilha & ~calcada & ~encosta & ~escada & ~mata & ~rio & ~ponte & ~capim & ~muro; rente = incha(mata | encosta, 1)
espalha(livre & ~incha(trilha, 1), ['flor-1', 'flor-2', 'flor-3', 'flor-4'], 170, 1.5, r); espalha(livre & rente, ['samambaia', 'folhagem-1', 'folhagem-2', 'folhagem-3'], 150, 1.2, r)
espalha(livre & ~incha(passa, 2) & ~rente, ['arvore-1', 'arvore-2', 'arvore-3'], 26, 3.0, r, lambda x, y: not any(seguro(trilha | escada, x + i, y - j) for i in (-2, -1, 0, 1, 2) for j in range(5)))
espalha(areia & (nivel == 0) & murcha(terra, 1) & ~incha(trilha, 1) & ~incha(pocas, 1) & (Y_ > 44) & ~elipse(104.5, 67, 4, 3), ['rocha-p', 'folhagem-3', 'rocha-p', 'palmeira'], 34, 2.2, r)

# ---------- farol por dentro: andar de baixo e galeria do mecanismo ----------
FW, FH = 24, 20
def farol():
    w, h = FW, FH; r = random.Random(3); dentro = elipse(12, 10, 10.2, 8.4, 0, 0, w, h); dentro = firma(dentro); entrada = caixa(11, 17, 12, 19, w, h); ch = dentro | entrada; mu = ~ch
    alto = firma(incha(dentro & (np.mgrid[0:h, 0:w][0] <= 8), 0)); c = {}; c['piso'] = np.full((h, w), CONJ['piso'][CHEIO][0] + 1); c['calcada'] = pinta('calcada', entrada | caixa(11, 9, 12, 17, w, h), r)
    e = np.zeros((h, w), int); q = pinta('encosta', alto | mu, r); b = zero(w, h); b[8] = alto[8]; e[b] = q[b]; c['encosta'] = e; s = np.zeros((h, w), int)
    for j in range(2):
        for i in range(2): ponha(s, f'escada-{"ed"[i]}{j}', 11 + i, 8 + j)
    c['escada'] = s; c['muro'] = pinta('muro', mu, r); n = np.zeros((h, w), int); n[:9] = 1
    o = {k: [] for k in OB}; P = lambda nome, x, y, esp=0: o['pecas'].append({'peca': nome, 'x': x, 'y': y, 'esp': esp}); E = lambda i, k, x, y, **p: o['entidades'].append({'nome': i, 'tipo': k, 'x': x, 'y': y, 'props': p})
    for a in (('mecanismo', 12, 5.4), ('tocha', 8.4, 5.4), ('tocha', 15.6, 5.4), ('caixote', 5.4, 12.6), ('caixa', 6.6, 12.9), ('barril', 5.8, 13.8), ('mesa', 18, 12.8), ('banco', 16.2, 13), ('saco', 17.4, 15), ('barril', 7.4, 15.4)): P(*a)
    E('mecanismo-farol', 'interact', 12, 6.1, titulo='Mecanismo do farol', passo='restaurar'); E('poi-deposito', 'poi', 7.2, 14, titulo='Depósito')
    o['portas'].append({'nome': 'porta-farol-costa', 'tipo': 'porta', 'x': 12, 'y': 19.5, 'props': {'para': 'costa-piscinas', 'entrada': 'de-farol'}}); o['entradas'] += [{'nome': 'de-costa', 'tipo': 'chegada', 'x': 12, 'y': 16.8, 'props': {}}, {'nome': 'inicio', 'tipo': 'inicio', 'x': 12, 'y': 16.8, 'props': {}}]
    o['escadas'].append({'nome': 'escada-da-galeria', 'tipo': 'escada', 'x': 11, 'y': 8, 'lw': 2, 'lh': 2, 'props': {'nivel_baixo': 0, 'nivel_alto': 1}}); return w, h, c, o, n

# ---------- TMX ----------
def prop(d):
    if not d: return ''
    return '<properties>' + ''.join(f'<property name="{k}"{" type=" + chr(34) + "int" + chr(34) if isinstance(v, int) else ""} value="{str(v).replace("&", "&amp;").replace(chr(34), "&quot;").replace("<", "&lt;")}"/>' for k, v in d.items()) + '</properties>'
ORDEM = ['areia', 'piso', 'mar-raso', 'mar-fundo', 'grama', 'rio', 'queda', 'trilha', 'calcada', 'capim', 'encosta', 'escada', 'ponte', 'mata', 'muro', 'bloqueio', 'nivel']
def salva(nome, w, h, cam, ob, pr):
    ob = {k: sorted(v, key=lambda o: o['y']) if k == 'pecas' else v for k, v in ob.items()}; n1 = N_TERRENO + 1; oid = 1; cs = [c for c in ORDEM if c in cam]
    L = ['<?xml version="1.0" encoding="UTF-8"?>', f'<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="{w}" height="{h}" tilewidth="{T}" tileheight="{T}" infinite="0" nextlayerid="{len(cs) + len(ob) + 1}" nextobjectid="{sum(map(len, ob.values())) + 1}">', ' ' + prop(pr), ' <tileset firstgid="1" source="terreno-ilha.tsx"/>', f' <tileset firstgid="{n1}" source="pecas-ilha.tsx"/>']
    for i, c in enumerate(cs): L += [f' <layer id="{i + 1}" name="{c}" width="{w}" height="{h}"{" visible=" + chr(34) + "0" + chr(34) if c in ("bloqueio", "nivel") else ""}>', '  <data encoding="csv">', ',\n'.join(','.join(map(str, l)) for l in cam[c]), '</data>', ' </layer>']
    for j, (g, l) in enumerate(ob.items()):
        L.append(f' <objectgroup id="{len(cs) + j + 1}" name="{g}" draworder="topdown">')
        for o in l:
            x, y = round(o['x'] * T), round(o['y'] * T)
            if 'peca' in o: i, pw, ph = PECAS[o['peca']]; L.append(f'  <object id="{oid}" gid="{n1 + i | (0x80000000 if o["esp"] else 0)}" x="{x}" y="{y}" width="{pw}" height="{ph}"/>')
            elif 'lw' in o: L.append(f'  <object id="{oid}" name="{o["nome"]}" type="{o["tipo"]}" x="{x}" y="{y}" width="{o["lw"] * T}" height="{o["lh"] * T}">{prop(o["props"])}</object>')
            else: L.append(f'  <object id="{oid}" name="{o["nome"]}" type="{o["tipo"]}" x="{x}" y="{y}">{prop(o["props"])}<point/></object>')
            oid += 1
        L.append(' </objectgroup>')
    open(f'{TILED}/{nome}.tmx', 'w').write('\n'.join(L + ['</map>']) + '\n')

def main():
    zeros = np.zeros((GH, GW), int); C['bloqueio'] = zeros
    for nome, (i, j) in MAPAS.items():
        x0, y0 = i * SW, j * SH; f = lambda M: M[y0:y0 + SH, x0:x0 + SW]; cam = {k: f(v) for k, v in C.items()}; cam['nivel'] = f(nivel) + FIXO['nivel-0'] + 1; cam = {k: v for k, v in cam.items() if v.any() or k == 'bloqueio'}; ob = {}
        for g, l in OB.items():
            # peça que passa da divisa aparece nos dois mapas; o resto pertence a um só
            marg = (2, 4) if g == 'pecas' else (0, 0); ob[g] = []
            for o in l:
                dentro = x0 - marg[0] <= o['x'] < x0 + SW + marg[0] and y0 - 0 <= o['y'] < y0 + SH + marg[1]
                if not dentro: continue
                q = dict(o, x=o['x'] - x0, y=o['y'] - y0)
                if 'caixa_tiles' in o.get('props', {}): a, b, c, d = map(int, o['props']['caixa_tiles'].split(',')); q['props'] = {k: v for k, v in o['props'].items() if k != 'caixa_tiles'} | {'caixa': f'{(a - x0) * T},{(b - y0) * T},{c * T},{d * T}'}
                ob[g].append(q)
        salva(nome, SW, SH, cam, ob, {'titulo': TIT[nome], 'setor_x': x0 * T, 'setor_y': y0 * T})
    w, h, cam, ob, n = farol(); cam['bloqueio'] = np.zeros((h, w), int); cam['nivel'] = n + FIXO['nivel-0'] + 1; salva('farol-interior', w, h, cam, ob, {'titulo': TIT['farol-interior']})
    json.dump({'type': 'world', 'maps': [{'fileName': f'{k}.tmx', 'x': i * SW * T, 'y': j * SH * T, 'width': SW * T, 'height': SH * T} for k, (i, j) in MAPAS.items()], 'onlyShowAdjacentMaps': False}, open(TILED + '/ilha-das-mares.world', 'w'), indent=1)
    print('portas', len(OB['portas']) + 1, 'entidades', len(OB['entidades']) + 2, 'peças', len(OB['pecas']))
if __name__ == '__main__': main()
