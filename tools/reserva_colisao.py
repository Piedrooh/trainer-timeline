# FORMATO ANTIGO (antes dos mapas de 31/12/2026): NÃO rodar por cima do tools/reserva.json atual. Ver docs/mapas-pmd-v9.md.
"""Paredes invisíveis do PokeRanch no contorno exato de cada item (Bruno, 30/12: "tudo tem que contornar exatamente o item que está ali").
Refaz, em tools/reserva.json, a máscara fina (4 px) pelo contorno da imagem de cada objeto e libera os quadrados de 16 px
que só estavam bloqueados por baixo de objetos. Lava pelo desenho do chão (pixels vermelhos); água numa máscara própria (m.a) pela cor da água, que o site usa no lugar dos quadrados de 16 px.
Árvores, palmeiras, cactos e torres: só o pé (tronco/base) bloqueia, para dar para passar por trás da copa, como nos jogos."""
import json, base64, os, numpy as np
from PIL import Image
ALFA = 40
PE = ('arv', 'palmeira', 'torre')                 # bloqueia só a base (o pé) do contorno
PE_ALTURA = {'torre': 14}                         # px acima da base; o resto usa 20
MANTEM = ('estab', 'toca', 'cerca')               # regra própria: estábulo e toca (chão das baias livre) e cercas (contínuas, sem frestas entre os postes)
_cache = {}
def alfa(k, t, raiz):
    if k not in _cache:
        im = Image.open(os.path.join(raiz, 'img/reserva/o', k + '.png')).convert('RGBA').crop((0, 0, t[0], t[1]))
        _cache[k] = np.array(im)[..., 3] > ALFA
    return _cache[k]
def aplica(d, raiz='.'):
    T = d['t']
    for nome, C in d['cenas'].items():
        m = C['m']; g, mw, mh = m['g'], m['mw'], m['mh']
        velho = np.unpackbits(np.frombuffer(base64.b64decode(m['b']), np.uint8))[:mw * mh].reshape(mh, mw)
        novo = velho.copy(); ret = np.zeros_like(velho, bool)
        objs = [o for o in C['objs'] if o[0] in d['tam']]
        # 1) apaga o que a máscara velha tinha nos retângulos dos objetos (até 6 px abaixo da base)
        for o in objs:
            if o[0].startswith(MANTEM): continue
            t = d['tam'][o[0]]; x, y = o[1], o[2]
            ret[max(0, y // g):min(mh, (y + t[1] + 6) // g + 1), max(0, x // g):min(mw, (x + t[0]) // g + 1)] = True
        fica = np.zeros_like(velho, bool)                 # o que as regras próprias (cerca, estábulo, toca) bloqueavam continua
        for o in objs:
            if not o[0].startswith(MANTEM): continue
            t = d['tam'][o[0]]; x, y = o[1], o[2]
            fica[max(0, y // g):min(mh, (y + t[1] + 6) // g + 1), max(0, (x - 2) // g):min(mw, (x + t[0] + 2) // g + 1)] = True
        novo[ret & ~fica] = 0
        for lx, ly, lw, lh in C['lava']:   # tira a margem larga que o reserva_build punha em volta da lava
            novo[max(0, (ly - 6) // g):min(mh, -(-(ly + lh + 18) // g)), max(0, (lx - 8) // g):min(mw, -(-(lx + lw + 8) // g))] = 0
        # 2) carimba o contorno de cada objeto
        for o in objs:
            if o[0].startswith(MANTEM): continue
            t = d['tam'][o[0]]; x, y = o[1], o[2]; a = alfa(o[0], t, raiz).copy(); h, w = a.shape
            base = o[3] - y if len(o) > 3 else h
            if o[0].startswith(PE):
                lim = max(0, min(h, base) - PE_ALTURA.get(o[0].split('-')[0], 20)); a[:lim] = False
            for gy in range(max(0, y // g), min(mh, (y + h) // g + 1)):
                y0, y1 = max(0, gy * g - y), max(0, min(h, gy * g + g - y))
                if y1 <= y0: continue
                linha = a[y0:y1]
                for gx in range(max(0, x // g), min(mw, (x + w) // g + 1)):
                    x0, x1 = max(0, gx * g - x), max(0, min(w, gx * g + g - x))
                    if x1 > x0 and linha[:, x0:x1].any(): novo[gy, gx] = 1
        # 2b) lava e água pelo desenho do chão (Bruno, 30/12: contorno exato também na lava e na margem da água)
        chao = np.array(Image.open(os.path.join(raiz, 'img/reserva', nome + '.png')).convert('RGB')).astype(int)
        Hp, Wp = chao.shape[:2]
        def celulas(px):   # px: matriz bool do tamanho do chão → células de 4 px com ao menos metade marcada
            q = px[:mh * g, :mw * g].reshape(mh, g, mw, g).mean(axis=(1, 3)); return q >= .5
        if C['lava']:
            r, gg, bb = chao[..., 0], chao[..., 1], chao[..., 2]; vermelho = (r > 95) & (gg < 80) & (bb < 60) & (r > 1.8 * gg)
            perto = np.zeros((Hp, Wp), bool)
            for lx, ly, lw, lh in C['lava']: perto[max(0, ly - 12):ly + lh + 12, max(0, lx - 12):lx + lw + 12] = True
            novo[celulas(vermelho & perto)] = 1
        A0 = C['andar']; cores = {}
        for ty, row in enumerate(A0):
            for tx, ch in enumerate(row):
                if ch == '~':
                    for c in map(tuple, chao[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T].reshape(-1, 3)): cores[c] = cores.get(c, 0) + 1
        if cores:
            cor = np.array(max(cores, key=cores.get)); molhado = np.abs(chao - cor).sum(2) <= 12
            m['a'] = base64.b64encode(np.packbits(celulas(molhado).astype(np.uint8).flatten()).tobytes()).decode()
        else: m.pop('a', None)
        # 3) quadrados de 16 px: libera os '#' que estão debaixo de objetos, longe de água e de lava
        A = [list(r) for r in C['andar']]; H, W = len(A), len(A[0])
        lava = set()
        for lx, ly, lw, lh in C['lava']:
            for ty in range(ly // T - 1, (ly + lh) // T + 2):
                for tx in range(lx // T - 1, (lx + lw) // T + 2): lava.add((tx, ty))
        sob = set(q for q in lava if 0 <= q[0] < W and 0 <= q[1] < H)
        for o in objs:
            t = d['tam'][o[0]]; x, y = o[1], o[2]
            for ty in range(max(0, y // T), min(H, (y + t[1] + 6) // T + 2)):   # +1 quadrado em volta: o prédio marcava um a mais
                for tx in range(max(0, x // T - 1), min(W, (x + t[0] - 1) // T + 2)): sob.add((tx, ty))
        for tx, ty in sob:
            if A[ty][tx] != '#': continue
            if (tx, ty) in lava: A[ty][tx] = '.'; continue
            if any(0 <= ty + j < H and 0 <= tx + i < W and A[ty + j][tx + i] == '~' for j in (-1, 0, 1) for i in (-1, 0, 1)): continue
            A[ty][tx] = '.'
        C['andar'] = [''.join(r) for r in A]
        m['b'] = base64.b64encode(np.packbits(novo.flatten()).tobytes()).decode()
    return d
if __name__ == '__main__':
    P = 'tools/reserva.json'; d = json.load(open(P)); aplica(d)
    json.dump(d, open(P, 'w'), separators=(',', ':')); print('ok')
