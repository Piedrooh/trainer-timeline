#!/usr/bin/env python3
"""Pokémon do rancho que não existem no PMD SpriteCollab e vieram de folhas avulsas mandadas pelo Bruno (tools/avulsas_src/).
    python3 tools/reserva_avulsas.py
Hoje: Zebstrika e Mabosstiff (30/12). A folha do Zebstrika tem 5 direções (frente, costas, esquerda, frente-esquerda, costas-esquerda); as da direita são o espelho.
A do Mabosstiff só tem o andar em 4 direções (4 quadros de 64 px, ampliados 2x): as diagonais usam os lados, parado é um quadro do andar,
golpe e dor são os quadros do andar deslocados, e ele não tem pose de dormir.
Só recorta e alinha os quadros da folha, sem desenhar nada. Saída: img/reserva/a/<nome>-avulsa-<anim>.png e tools/reserva_avulsas.json
(mesmo formato de reserva_formas.json)."""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUNDO = (179, 204, 204)
FW, FH, CHAO = 56, 56, 12          # quadro e quanto sobra embaixo do pé
# caixas de busca na folha (x0, x1) por coluna e (y0, y1) por linha de direção: F frente, C costas, E esquerda, FE frente-esquerda, CE costas-esquerda
ZEB = {
 'idle': ([(85, 119), (119, 158)], {'F': (22, 55), 'C': (55, 94), 'E': (94, 128), 'FE': (129, 164), 'CE': (165, 205)}),
 'walk': ([(170, 205), (205, 239), (239, 275)], {'F': (22, 60), 'C': (62, 103), 'E': (104, 138), 'FE': (139, 176), 'CE': (177, 218)}),
 'attack': ([(296, 326), (326, 361), (361, 398)], {'F': (20, 60), 'C': (62, 107), 'E': (109, 151), 'FE': (152, 189), 'CE': (190, 233)}),
 'raio': ([(413, 449), (449, 482)], {'F': (20, 60), 'C': (62, 107), 'E': (109, 150), 'FE': (151, 189), 'CE': (189, 232)}),
}
SONO = [(4, 37, 68, 97), (38, 70, 68, 97)]
folha = np.array(Image.open(os.path.join(R, 'tools/avulsas_src/zebstrika.png')).convert('RGB'))
cheio = np.any(folha != FUNDO, -1)
def corta(x0, x1, y0, y1):
    """o desenho que está dentro da caixa, com o fundo transparente e a posição na folha"""
    lab, n = nd.label(cheio[y0:y1, x0:x1], np.ones((3, 3)))
    tam = nd.sum(cheio[y0:y1, x0:x1], lab, range(1, n + 1)); m = lab == (1 + int(np.argmax(tam)))
    m = nd.binary_fill_holes(m) & (cheio[y0:y1, x0:x1] | False)
    ys, xs = np.where(m); a = np.zeros((y1 - y0, x1 - x0, 4), np.uint8); a[..., :3] = folha[y0:y1, x0:x1]; a[..., 3] = m * 255; a[~m] = 0
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def poe(a, x, y):
    c = np.zeros((FH, FW, 4), np.uint8); h, w = a.shape[:2]
    assert x >= 0 and y >= 0 and x + w <= FW and y + h <= FH, (x, y, w, h)
    c[y:y + h, x:x + w] = a; return c
def neutro(a): return poe(a, (FW - a.shape[1]) // 2, FH - CHAO - a.shape[0])
def cinza(c):   # o amarelo do raio conta como o branco das listras na hora de alinhar
    c = c.copy(); am = (c[..., 0] == 255) & (c[..., 1] == 230) & (c[..., 2] == 0); c[am] = (229, 229, 229, 255); return c.astype(int)
def alinha(a, ref, parte=1.0):
    """encaixa o quadro onde ele mais coincide com o parado: assim o corpo não pula de um quadro para o outro"""
    h, w = a.shape[:2]; r = cinza(ref); x0 = (FW - w) // 2; y0 = FH - CHAO - h; melhor = None; A = cinza(a)
    for dy in range(-3, 4):
        for dx in range(-9, 10):
            x, y = x0 + dx, y0 + dy
            if x < 0 or x + w > FW or y < 0 or y + h > FH: continue
            t = r[y:y + h, x:x + w]; ig = (np.abs(t - A).sum(-1) < 30) & (A[..., 3] > 0)
            s = ig.sum() - .6 * (abs(dy) + abs(dx) * .3)
            if melhor is None or s > melhor[0]: melhor = (s, x, y)
    return poe(a, melhor[1], melhor[2])
Q = {an: {d: [corta(x0, x1, y0, y1) for x0, x1 in cols] for d, (y0, y1) in lin.items()} for an, (cols, lin) in ZEB.items()}
N = {d: neutro(Q['walk'][d][1]) for d in Q['walk']}
def seq(an, d, i):
    a = Q[an][d][i]
    return alinha(a, N[d])
ORDEM = {'baixo': ('F', 0), 'baixo-dir': ('FE', 1), 'dir': ('E', 1), 'cima-dir': ('CE', 1), 'cima': ('C', 0), 'cima-esq': ('CE', 0), 'esq': ('E', 0), 'baixo-esq': ('FE', 0)}
OITO = list(ORDEM); QUATRO = ['baixo-dir', 'baixo-esq', 'dir', 'esq']; DUAS = ['baixo-dir', 'baixo-esq']
def tira(quadros, linhas):
    """quadros: lista de (animação, índice, deslocamento x)"""
    out = np.zeros((FH * len(linhas), FW * len(quadros), 4), np.uint8)
    for r, l in enumerate(linhas):
        d, esp = ORDEM[l]
        for c, (an, i) in enumerate(quadros):
            q = seq(an, d, i); q = q[:, ::-1] if esp else q
            out[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW] = q
    return Image.fromarray(out)
def pe(im, prim=False):
    a = np.array(im)[..., 3] > 0; r = []
    for y in range(im.height // FH):
        ys = np.where(a[y * FH:(y + 1) * FH, :FW if prim else im.width].any(1))[0]; r.append(int(FH - (ys[-1] + 1)))
    return r
# ordem e tempo dos quadros (1/60 s), no ritmo das folhas do PMD
AN = {
 'walk': ([('walk', 0), ('walk', 1), ('walk', 2), ('walk', 1)], [8, 7, 8, 7], OITO),
 'idle': ([('idle', 0), ('idle', 1)], [70, 26], QUATRO),
 'pose': ([('raio', 0), ('idle', 0), ('raio', 0), ('raio', 1), ('attack', 0), ('raio', 1), ('raio', 0), ('idle', 0)], [4, 4, 6, 14, 4, 12, 6, 6], DUAS),   # descarga elétrica
 'attack': ([('walk', 1), ('attack', 0), ('walk', 1), ('attack', 2), ('walk', 1)], [3, 8, 2, 8, 4], QUATRO),
 'hurt': ([('attack', 0), ('attack', 0)], [2, 8], QUATRO),   # a pose Hurt da folha é a mesma empinada do Attack
}
e = {}; nome = 'zebstrika'
def grava(an, im, du, prim=False):
    fn = f'img/reserva/a/{nome}-avulsa-{an}.png'; im.save(os.path.join(R, fn), optimize=True); e[an] = [fn, FW, FH, len(du), du, pe(im, prim)]
for an, (qs, du, lin) in AN.items(): grava(an, tira(qs, lin), du, an in ('attack', 'hurt', 'pose'))
s = [corta(*b) for b in SONO]; r0 = neutro(s[0]); out = np.concatenate([r0, alinha(s[1], r0)], 1); grava('sleep', Image.fromarray(out), [34, 34])
saida = {nome: e}
# ---------- Mabosstiff ----------
nome = 'mabosstiff'; e = {}; FW, FH = 56, 40
mb = np.array(Image.open(os.path.join(R, 'tools/avulsas_src/mabosstiff.png')).convert('RGBA'))[::2, ::2]   # volta ao tamanho original do desenho
LM = {'baixo': 0, 'baixo-esq': 1, 'esq': 1, 'cima-esq': 1, 'baixo-dir': 2, 'dir': 2, 'cima-dir': 2, 'cima': 3}
def mquadro(l, i, dx=0):
    r = LM[l]; c = np.zeros((FH, FW, 4), np.uint8); c[4:36, 12 + dx:44 + dx] = mb[r * 32:r * 32 + 32, i * 32:i * 32 + 32]; return c
def mtira(quadros, linhas):
    lado = lambda l: 1 if 'dir' in l else -1
    return Image.fromarray(np.concatenate([np.concatenate([mquadro(l, i, dx * lado(l)) for i, dx in quadros], 1) for l in linhas], 0))
grava('walk', mtira([(0, 0), (1, 0), (2, 0), (3, 0)], OITO), [8, 7, 8, 7])
grava('idle', mtira([(1, 0), (1, 0)], QUATRO), [60, 60])
grava('attack', mtira([(1, 0), (1, -3), (0, 4), (2, 8), (0, 4), (1, 0)], QUATRO), [3, 6, 2, 6, 3, 4], True)
grava('hurt', mtira([(1, -2), (1, -1)], QUATRO), [2, 8], True)
saida[nome] = e; print({k: (v[3], v[5]) for k, v in e.items()})
json.dump(saida, open(os.path.join(R, 'tools/reserva_avulsas.json'), 'w'), indent=1); print({k: (v[3], v[5]) for k, v in e.items()})
