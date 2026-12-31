#!/usr/bin/env python3
"""Gomas do encontro de equipes (Fase 7; conceito aprovado pelo Bruno em 31/12). Só peças prontas da folha de itens do PMD (tools/fx_src/itens.png), nada desenhado nem recolorido.
Gera img/reserva/fx/gomas.png: 18 células de 16x16, uma por tipo, na ordem de TT_GOMA (tools/tt.js).
As cores seguem a tabela de Explorers of Sky (Red = Fogo, Blue = Água, Grass = Planta...). A folha tem 17 gomas e o jogo não tinha Fada, então:
Fada fica com a goma magenta, a única sem dono, e Gelo, cuja goma "Clear" não veio na folha, usa a frutinha azul-clara da fileira de Berries.
Rodar na raiz do repo."""
from collections import deque
from PIL import Image
S = Image.open('tools/fx_src/itens.png').convert('RGB'); FUNDO = (0, 128, 128)
def linha(y0, y1, x0, x1):   # recorta cada peça da fileira pela coluna vazia entre elas
    r = []; a = None
    for x in range(x0, x1 + 1):
        cheia = x < x1 and any(S.getpixel((x, y)) != FUNDO for y in range(y0, y1))
        if cheia and a is None: a = x
        if not cheia and a is not None: r.append((a, y0, x, y1)); a = None
    return r
def recorta(b):
    im = S.crop(b).convert('RGBA'); w, h = im.size; v = set(); q = deque((x, y) for x in range(w) for y in range(h) if x in (0, w - 1) or y in (0, h - 1))
    while q:   # só o fundo ligado à borda
        x, y = q.popleft()
        if (x, y) in v or not (0 <= x < w and 0 <= y < h) or im.getpixel((x, y))[:3] != FUNDO: continue
        v.add((x, y)); q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    for p in v: im.putpixel(p, (0, 0, 0, 0))
    return im.crop(im.getbbox())
A = linha(113, 127, 6, 130); B = linha(127, 141, 6, 116); F = linha(61, 76, 160, 262)
if __name__ == '__main__':
    print(len(A), len(B), len(F), F)
    assert len(A) == 9 and len(B) == 8
    G = dict(fire=A[0], fighting=A[1], electric=A[2], bug=A[3], grass=A[4], flying=A[5], water=A[6], dragon=A[7], ghost=A[8],
             poison=B[0], dark=B[1], ground=B[2], normal=B[3], steel=B[4], rock=B[5], fairy=B[6], psychic=B[7], ice=F[4])
    ORDEM = 'normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split()
    im = Image.new('RGBA', (16 * 18, 16))
    for i, t in enumerate(ORDEM):
        p = recorta(G[t]); im.alpha_composite(p, (i * 16 + (16 - p.width) // 2, (16 - p.height) // 2))
    im.save('img/reserva/fx/gomas.png', optimize=True)
