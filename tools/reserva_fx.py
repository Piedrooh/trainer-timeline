"""Efeitos do PokeRanch a partir das peças que o Bruno subiu no Drive (29/12): PMD Red Rescue Team
(Effects, Status Effects, Rain, Sunny, Fog, Miscellaneous Weather Effects, Hail, Embers), em tools/fx_src/.
Gera img/reserva/fx/*.png: balões de interação, chuva, neve, nevasca, granizo, areia, sombra de nuvens, neblina, sol e brasas."""
import os, glob, numpy as np
from PIL import Image
S = 'tools/fx_src/'; O = 'img/reserva/fx/'; os.makedirs(O, exist_ok=True)
def rgba(f): return np.array(Image.open(S + f).convert('RGBA'))
def tira(a, bgs, tol=12):
    a = a.copy()
    for bg in bgs:
        a[(np.abs(a[..., :3].astype(int) - bg).sum(2) <= tol), 3] = 0
    return a
def img(a): return Image.fromarray(a.astype('uint8'))
TEAL = (0, 120, 144)

# balões: célula 16x16, uma linha por tipo; frames da esquerda para a direita
st = tira(rgba('status.png'), [TEAL]); ef = tira(rgba('effects.png'), [TEAL])
def cel(a, x, y, w=16, h=16):
    c = np.zeros((16, 16, 4), 'uint8'); p = a[y:y + h, x:x + w]
    oy = 16 - p.shape[0]; ox = (16 - p.shape[1]) // 2; c[oy:oy + p.shape[0], ox:ox + p.shape[1]] = p; return c
L = {
 'emocao': [cel(st, 104 + 16 * k, 32) for k in range(9)],      # "!"
 'duvida': [cel(st, 104 + 16 * k, 48) for k in range(10)],     # "?"
 'raiva':  [cel(st, 104 + 16 * k, 176) for k in range(8)],     # punho que brilha
 'batalha':[cel(st, 104 + 16 * k, 216) for k in range(13)],    # espada que brilha
 'sono':   [cel(st, 104 + 16 * k, 232) for k in range(10)],    # Z subindo
 'alegria':[cel(ef, 8, 79), cel(ef, 27, 79)],                  # estrelinhas brancas
 'amor':   [cel(ef, 23, 31)],                                  # brilho amarelo
 'suor':   [cel(ef, 189, 36, 14, 14)],                         # gotas de suor
}
ORD = ['alegria', 'amor', 'emocao', 'duvida', 'raiva', 'batalha', 'sono', 'suor']
mx = max(len(L[k]) for k in ORD); sh = np.zeros((16 * len(ORD), 16 * mx, 4), 'uint8')
for i, k in enumerate(ORD):
    for j, c in enumerate(L[k]): sh[16 * i:16 * i + 16, 16 * j:16 * j + 16] = c
img(sh).save(O + 'baloes.png', optimize=True)
print('balões', {k: len(L[k]) for k in ORD})

# chuva: gota (5x15) e respingo (4 quadros) numa tira de células 12x16
r = rgba('rain.png'); r[r[..., :3].astype(int).sum(2) <= 420, 3] = 0
gt = np.zeros((16, 12 * 5, 4), 'uint8')
for i, (x0, y0, x1, y1) in enumerate([(256, 2144, 261, 2159), (336, 2168, 343, 2183), (353, 2174, 360, 2183), (368, 2176, 377, 2184), (399, 2176, 410, 2184)]):
    p = r[y0:y1, x0:x1]; w = min(12, p.shape[1]); ox = (12 - w) // 2
    gt[16 - p.shape[0]:16, 12 * i + ox:12 * i + ox + w] = p[:, :w]
img(gt).save(O + 'chuva.png', optimize=True)

# neve (16 quadros 64x32), nevasca (16 de 32x32): só os flocos
mw = rgba('miscweather.png')
def quadros(xs, ys, w, h):
    out = []
    for y in ys:
        for x in xs:
            q = mw[y:y + h, x:x + w].copy(); q[q[..., :3].astype(int).sum(2) <= 380, 3] = 0; out.append(q)
    return np.concatenate(out, 1)
img(quadros([8, 80, 152, 224], [440, 480, 520, 560], 64, 32)).save(O + 'neve.png', optimize=True)
img(quadros([304, 344, 384, 424], [440, 480, 520, 560], 32, 32)).save(O + 'nevasca.png', optimize=True)
# sombra das nuvens: o desenho das nuvens vira máscara escura
nv = mw[16:416, 8:728].astype(int); a = ((np.abs(nv[..., :3] - (90, 90, 120)).sum(2) > 20)).astype('uint8') * 255
sn = np.zeros(nv.shape, 'uint8'); sn[..., 3] = a; img(sn).save(O + 'nuvens.png', optimize=True)
# areia: as duas faixas da tempestade de areia
ys = np.where((np.abs(mw[598:648, 10:120, :3].astype(int) - (60, 60, 90)).sum(2) > 10).all(1))[0]
y0 = 598 + ys[0]; y1 = 598 + ys[-1] + 1
img(np.concatenate([mw[y0:y1, 8:128], mw[y0:y1, 136:256]], 1)).save(O + 'areia.png', optimize=True)

# granizo: 4 pedras girando + 2 quadros da pedra quebrando (células 20x20)
hz = tira(rgba('hail/Tiles/Hail Tiles.png'), [(149, 56, 56), (226, 81, 81)], 4)
img(hz).save(O + 'granizo.png', optimize=True)
# granizo em tela cheia: os 65 quadros (240x160) do jogo
fr = sorted(glob.glob(S + 'hail/Hail/Hail*.png'))
img(np.concatenate([np.array(Image.open(f).convert('RGBA')) for f in fr], 1)).save(O + 'granizo-tela.png', optimize=True)

# neblina: a versão crua do jogo (fundo preto) vira transparência
fg = np.array(Image.open(S + 'fog.png').convert('RGB')).astype(int)[16:136, 8:344]
nb = np.zeros(fg.shape[:2] + (4,), 'uint8'); nb[..., :3] = 235; nb[..., 3] = np.clip(fg.mean(2) * 1.6, 0, 255)
img(nb).save(O + 'neblina.png', optimize=True)

# sol: os 13 quadros do brilho (240x112)
su = tira(rgba('sunny.png'), [(90, 90, 120)], 3); q = []
for k in range(13):
    x = 8 + (k % 3) * 248; y = 8 + (k // 3) * 120; q.append(su[y:y + 112, x:x + 240])
img(np.concatenate(q, 1)).save(O + 'sol.png', optimize=True)

# brasas: 14 quadros do jogo (488x328), já transparentes
fr = sorted(glob.glob(S + 'embers/*.png'), key=lambda f: int(f.split()[-1][:-4]))
img(np.concatenate([np.array(Image.open(f).convert('RGBA')) for f in fr], 1)).save(O + 'brasas.png', optimize=True)
for f in sorted(os.listdir(O)): print(f, Image.open(O + f).size, os.path.getsize(O + f))

# água: as 3 ondinhas do Effects (24x10 cada), para os lagos e rios
ag = np.concatenate([ef[9:19, x:x + 24] for x in (6, 32, 58)], 1)
img(ag).save(O + 'agua.png', optimize=True); print('agua', ag.shape)

# golpe acertando: o brilho amarelo do Effects (2 quadros, células 24x24)
im_ = np.zeros((24, 48, 4), 'uint8')
for i, (x0, y0, x1, y1) in enumerate([(23, 31, 39, 47), (41, 24, 64, 47)]):
    p = ef[y0:y1, x0:x1]; oy = (24 - p.shape[0]) // 2; ox = (24 - p.shape[1]) // 2
    im_[oy:oy + p.shape[0], 24 * i + ox:24 * i + ox + p.shape[1]] = p
img(im_).save(O + 'impacto.png', optimize=True); print('impacto ok')
