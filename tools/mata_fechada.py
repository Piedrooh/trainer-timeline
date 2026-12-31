#!/usr/bin/env python3
"""Ninguém some atrás das árvores (Bruno, 31/12: "Sim, impede"): fecha na máscara `m.b` as células em que mais de 60% de um Pokémon médio (24x26 px acima do pé) ficaria coberto por árvore, palmeira ou prédio na frente.
Trilhas de saída e camas ficam livres; bolsões que perderem a ligação com o resto do mapa também fecham. Pode rodar de novo depois de mexer em `objs`. Uso, na raiz do repo: python3 tools/mata_fechada.py [--ver pasta]"""
import json, base64, sys
import numpy as np
from collections import deque
from PIL import Image
F = 'tools/reserva.json'; txt = open(F).read(); D = json.loads(txt); IM = {}; ver = sys.argv[2] if '--ver' in sys.argv else None
def folha(f):
    if f not in IM: IM[f] = np.array(Image.open('img/reserva/cena/' + f).convert('RGBA'))[..., 3] > 128
    return IM[f]
def abre(m, b64):
    r = np.unpackbits(np.frombuffer(base64.b64decode(b64), np.uint8)); return r, r[:m['mw'] * m['mh']].reshape(m['mh'], m['mw']).astype(bool)
def grupos(livre):
    h, w = livre.shape; g = np.zeros((h, w), int); n = 0; tam = {}
    for y in range(h):
        for x in range(w):
            if not livre[y, x] or g[y, x]: continue
            n += 1; g[y, x] = n; Q = deque([(y, x)]); q = 0
            while Q:
                a, b = Q.popleft(); q += 1
                for c, d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    i, j = a + c, b + d
                    if 0 <= i < h and 0 <= j < w and livre[i, j] and not g[i, j]: g[i, j] = n; Q.append((i, j))
            tam[n] = q
    return g, tam
for k, C in D['cenas'].items():
    M = C['m']; g = M['g']; raw, b = abre(M, M['b']); H, W = C['h'], C['w']; z = np.full((H, W), -1, int)
    for o in C['objs']:
        t = D['tam'][o[0]]; p = C['sp'].get(o[0])
        if not p or not o[0].startswith(('arv', 'palmeira', 'house')): continue   # samambaia, pedra e arbusto continuam deixando passar por trás
        a = folha(C['fl'][p[0]][0])[p[2]:p[2] + t[1], p[1]:p[1] + t[0]]; x0, y0 = o[1], o[2]
        xs, ys, xe, ye = max(0, x0), max(0, y0), min(W, x0 + a.shape[1]), min(H, y0 + a.shape[0])
        if xe <= xs or ye <= ys: continue
        s = z[ys:ye, xs:xe]; q = a[ys - y0:ye - y0, xs - x0:xe - x0]; s[q & (s < o[3])] = o[3]
    prot = np.zeros_like(b)
    for l, s in C['saidas'].items():
        x, y = s[1] // g, s[2] // g; dx, dy = (4, 7) if l in 'LR' else (7, 4); prot[max(0, y - dy):y + dy + 1, max(0, x - dx * (1 if l in 'TB' else 2)):x + dx * (1 if l in 'TB' else 2) + 1] = 1
    for c in C.get('baias') or []:
        if c[3] == 'chao': prot[max(0, c[2] // g - 3):c[2] // g + 3, max(0, c[1] // g - 4):c[1] // g + 5] = 1
    novo = b.copy()
    for j in range(M['mh']):
        for i in range(M['mw']):
            if b[j, i] or prot[j, i]: continue
            x, y = i * g + g // 2, j * g + g // 2; q = z[max(0, y - 26):y, max(0, x - 12):x + 12]
            if q.size and (q > y).mean() > .6: novo[j, i] = 1
    antes, ta = grupos(~b); g2, t2 = grupos(~novo); maior = max(t2, key=t2.get); ilhas = []
    for n, q in t2.items():
        if n == maior: continue
        cel = g2 == n; veio = antes[cel][0]
        if ta[veio] > q * 1.5 and q < 220 and not (cel & prot).any(): novo[cel] = 1
        elif ta[veio] > q: ilhas.append((q, [int(v) * g for v in np.argwhere(cel)[0][::-1]]))
    print(k, 'fechou', int((novo & ~b).sum()), 'de', int((~b).sum()), 'livres; partes soltas grandes', ilhas)
    if ver: np.save(f'{ver}/{k}.npy', np.stack([b, novo]))
    raw[:b.size] = novo.ravel(); n64 = base64.b64encode(np.packbits(raw).tobytes()).decode(); assert txt.count(M['b']) == 1; txt = txt.replace(M['b'], n64)
if '--ver' not in sys.argv or '--grava' in sys.argv: open(F, 'w').write(txt)
