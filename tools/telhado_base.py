#!/usr/bin/env python3
"""Devolve a mureta creme do telhado da Base do Posto (Bruno, 31/12: "essa construção tá quebrada").
O creme dela é uma das cores do chão de Ringtown, e o recorte de reserva_build.py apagou junto; a grama aparecia entre o telhado e as paredes.
Só copia de volta os pixels originais de tools/ranger/ringtown.png; nenhum pixel é pintado e a peça não muda de lugar nem de tamanho.
Já rodado; rodar de novo não muda nada. Na raiz do repo: troca a folha do Posto e o nome dela em tools/reserva.json e rancho.html."""
import json, hashlib
import numpy as np
from PIL import Image
X, Y, ALTO = 214, 327, 82      # canto da Base na folha original; a mureta fica acima da linha 82
if __name__ == '__main__':
    F = 'tools/reserva.json'; P = 'img/reserva/cena/'; D = json.load(open(F)); C = D['cenas']['centro']; nome = C['fl'][0][0]
    S = np.array(Image.open(P + nome).convert('RGBA')); (w, h), (f, x, y) = D['tam']['house_base'][:2], C['sp']['house_base']; assert f == 0
    O = np.array(Image.open('tools/ranger/ringtown.png').convert('RGB'))[Y:Y + h, X:X + w]; B = S[y:y + h, x:x + w]; tem = B[..., 3] > 0
    assert (O[tem] == B[tem][:, :3]).all(), 'a Base não bate com a folha original'
    creme = (O.min(2) >= 195) & ~tem; creme[ALTO:] = False
    fica = np.zeros_like(tem); novo = True     # só o creme ligado ao prédio
    while novo:
        t = tem | fica; v = np.zeros_like(t); v[1:] |= t[:-1]; v[:-1] |= t[1:]; v[:, 1:] |= t[:, :-1]; v[:, :-1] |= t[:, 1:]
        n = v & creme & ~fica; novo = n.any(); fica |= n
    B[fica, :3] = O[fica]; B[fica, 3] = 255; print(int(fica.sum()), 'pixels devolvidos')
    if fica.any():
        folha = f'centro-p-{hashlib.md5(S.tobytes()).hexdigest()[:8]}.webp'
        Image.fromarray(S).save(P + folha, lossless=True, quality=100, method=6, exact=False)
        for a in (F, 'rancho.html'):
            t = open(a, encoding='utf-8').read(); assert t.count(nome) == 1, (a, t.count(nome)); open(a, 'w', encoding='utf-8').write(t.replace(nome, folha))
        print(nome, '->', folha)
