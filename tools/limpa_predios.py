#!/usr/bin/env python3
"""Tira o verde chapado da folha original que sobrava em volta dos prédios (Bruno, 31/12: a placa do Posto aparecia cortada por ele).
Só apaga pixel verde ligado à borda transparente; nenhum pixel é pintado. Rodar uma vez, na raiz do repo: troca a folha de peças do mapa e o nome dela em tools/reserva.json."""
import json, os, hashlib
import numpy as np
from PIL import Image
from collections import deque
PREDIOS = [('centro', 'house_vermelha'), ('centro', 'house_base'), ('campo', 'house_laranja')]
def limpa(a, base):
    a = a.copy(); h, w = a.shape[:2]; r, g, b, al = [a[..., i].astype(int) for i in range(4)]
    verde = (al > 0) & (b <= 16) & (g - r >= 35) & (g - b >= 60)
    if base: verde |= (al > 0) & (b >= 55) & (b <= 80) & (g - r >= 25) & (g - b >= 55)   # degrau misturado com a grama, na diagonal da Base
    Q = deque(); vis = np.zeros((h, w), bool); tira = np.zeros((h, w), bool)
    for y in range(h):
        for x in range(w):
            if al[y, x] == 0 or y in (0, h - 1) or x in (0, w - 1): Q.append((y, x)); vis[y, x] = 1
    V = [(1, 0), (-1, 0), (0, 1), (0, -1)]
    while Q:
        y, x = Q.popleft()
        if al[y, x] and not verde[y, x]: continue
        tira[y, x] = al[y, x] > 0
        for c, d in V:
            n = (y + c, x + d)
            if 0 <= n[0] < h and 0 <= n[1] < w and not vis[n]: vis[n] = 1; Q.append(n)
    a[tira] = 0
    vis = a[..., 3] == 0                      # pontinhos soltos que sobraram
    for y in range(h):
        for x in range(w):
            if vis[y, x]: continue
            L = [(y, x)]; vis[y, x] = 1
            for p in L:
                for c, d in V:
                    n = (p[0] + c, p[1] + d)
                    if 0 <= n[0] < h and 0 <= n[1] < w and not vis[n]: vis[n] = 1; L.append(n)
            if len(L) < 12:
                for p in L: a[p] = 0
    return a, int(tira.sum())
if __name__ == '__main__':
    F = 'tools/reserva.json'; txt = open(F).read(); D = json.loads(txt); P = 'img/reserva/cena/'
    for k in dict.fromkeys(k for k, _ in PREDIOS):
        C = D['cenas'][k]; nome = C['fl'][0][0]; S = np.array(Image.open(P + nome).convert('RGBA'))
        for kk, n in PREDIOS:
            if kk != k: continue
            (w, h), (f, x, y) = D['tam'][n][:2], C['sp'][n]; assert f == 0
            S[y:y + h, x:x + w], q = limpa(S[y:y + h, x:x + w], n == 'house_base'); print(k, n, q, 'pixels')
        novo = f'{k}-p-{hashlib.md5(S.tobytes()).hexdigest()[:8]}.webp'
        Image.fromarray(S).save(P + novo, lossless=True, quality=100, method=6, exact=False)
        assert txt.count(nome) == 1, nome; txt = txt.replace(nome, novo); os.remove(P + nome); print(nome, '->', novo)
    open(F, 'w').write(txt)
