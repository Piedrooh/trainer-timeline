"""Monta tiled/terreno-ilha.png + .tsx: o atlas de terreno da Ilha das Marés.

Só usa arte que já está no repositório. O que o código faz é recortar, trocar a textura por dentro de um
encaixe que já existe e tirar o fundo. Origem de cada conjunto em ORIGEM (sai também em tiled/origem.json).
Uso, na raiz do repositório: python3 prototypes/ilha/world/ferramentas/terreno.py"""
import json, os
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(AQUI + '/../../../..')
SAIDA = os.path.abspath(AQUI + '/../tiled')
T, COL = 24, 16
CHEIO = (1,) * 8
EXP = 'previa/expedicoes-mapas/mapas/'
CENA = 'img/reserva/cena/'
BOSQUE, FOSSEIS = EXP + 'bosque-escondido/terreno-bosque', EXP + 'galerias-dos-fosseis/terreno-fosseis'
CENTRO, CELEIRO, LAGO, MONTANHA, DOJO = (CENA + n for n in ('centro-b010f403.webp', 'celeiro-eacd4df5.webp', 'lago-ff3a8f1b.webp', 'montanha-f55c403c.webp', 'dojo-1ece0bd3.webp'))
ORIGEM = {
    'areia': FOSSEIS + '.png (areia)', 'grama': BOSQUE + '.png (grama, borda do capim)', 'capim': BOSQUE + '.png (capim)', 'mata': BOSQUE + '.png (mata)',
    'mar-raso': LAGO + ' (água rasa) no encaixe do riacho de ' + BOSQUE + '.png', 'mar-fundo': LAGO + ' (água funda) no encaixe do riacho',
    'rio': LAGO + ' (água funda) com a margem do riacho de ' + BOSQUE + '.png', 'trilha': CELEIRO + ' (terra batida) no encaixe do riacho',
    'calcada': CENTRO + ' (pedra da praça) no encaixe do riacho', 'piso': DOJO + ' (piso claro)', 'encosta': FOSSEIS + '.png (parede-barro), sem o miolo preto',
    'muro': FOSSEIS + '.png (parede-pedra)', 'escada': MONTANHA + ' (escada)', 'ponte': LAGO + ' (deque)', 'marcas': 'original, marcação de bloqueio e de nível (não aparece no jogo)'}

def abre(p): return np.array(Image.open(f'{REPO}/{p}').convert('RGBA'))
def conjunto(base, nome):
    """{máscara: [tiles]} de um wangset já publicado no repositório; a lista traz as variações depois do tile principal"""
    X = ET.parse(f'{REPO}/{base}.tsx').getroot(); A = abre(base + '.png'); C = int(X.get('columns')); ws = X.findall('wangsets/wangset')
    i0 = next(i for i, w in enumerate(ws) if w.get('name') == nome); tile = lambda i: A[i // C * T:i // C * T + T, i % C * T:i % C * T + T].copy()
    ids = [(int(t.get('tileid')), tuple(map(int, t.get('wangid').split(',')))) for t in ws[i0].findall('wangtile')]
    fim = min((int(t.get('tileid')) for w in ws[i0 + 1:] for t in w.findall('wangtile')), default=int(X.get('tilecount'))); d = {}
    for (a, m), (b, _) in zip(ids, ids[1:] + [(fim, 0)]): d[m] = [tile(i) for i in range(a, b)]
    return d
def textura(p, x, y, n=1): return abre(p)[y:y + T * n, x:x + T * n]

def grama_e_margem(q):
    """separa um tile do riacho: fora (grama), margem (barranco) e água"""
    r, g, b = (q[..., i].astype(int) for i in range(3)); fora = (g > r + 30) & (g > b + 30); margem = ~fora & (r > b + 8); return fora, margem, ~fora & ~margem
def perto(m, n=1):
    for _ in range(n): p = np.pad(m, 1, mode='edge'); m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m
def escurece(c, k): return np.clip(c[..., :3] * np.array(k), 0, 255).astype(np.uint8)

def monta():
    riacho = {m: l[0] for m, l in conjunto(BOSQUE, 'riacho').items()}; S = {}
    areia = conjunto(FOSSEIS, 'areia')[CHEIO]; S['areia'] = {CHEIO: areia[:1] + areia[1:5]}
    gr = conjunto(BOSQUE, 'grama')[CHEIO]; cap = conjunto(BOSQUE, 'capim'); tg = gr[0]
    def gramado(m, q):   # a silhueta e as pontas são do capim; por dentro, a grama do Bosque
        o = tg.copy(); vazio = q[..., 3] == 0; o[vazio] = 0
        if m != CHEIO:
            faixa = np.zeros((T, T), bool); N, NE, E, SE, S_, SO, O, NO = m
            if not N: faixa[:5] = 1
            if not S_: faixa[-9:] = 1
            if not E: faixa[:, -6:] = 1
            if not O: faixa[:, :6] = 1
            for c, ys, xs in ((NE, slice(0, 5), slice(-6, None)), (SE, slice(-8, None), slice(-6, None)), (SO, slice(-8, None), slice(0, 6)), (NO, slice(0, 5), slice(0, 6))):
                if not c: faixa[ys, xs] = 1
            f = faixa & ~vazio & (q[..., 1] < 150); o[f] = q[f]
        return o
    S['grama'] = {m: [gramado(m, l[0])] for m, l in cap.items()}; S['grama'][CHEIO] += gr[1:5]
    S['capim'] = {m: l[:3] for m, l in cap.items()}
    def solta_azul(q): q = q.copy(); q[(q[..., 2].astype(int) > q[..., 1].astype(int) + 8)] = 0; return q
    S['mata'] = {m: [solta_azul(l[0])] for m, l in conjunto(BOSQUE, 'mata').items()}
    raso, fundo = textura(LAGO, 672, 96), textura(LAGO, 624, 192)
    rasa = np.array(Image.open(f'{REPO}/{LAGO}').convert('RGBA'))
    # textura rasa: a mesma onda do fundo, com as duas cores da água rasa do Lago (o raso de lá tem vitórias-régias por cima)
    a = fundo[..., :3].astype(float); k = (a.mean(2) - a.mean(2).min()) / max(1, np.ptp(a.mean(2))); c0, c1 = np.array([58, 142, 250.]), np.array([66, 158, 252.])
    raso = fundo.copy(); raso[..., :3] = (c0 + (c1 - c0) * k[..., None]).astype(np.uint8)
    ta = areia[0]
    def mar(q):
        f, mg, ag = grama_e_margem(q); o = raso.copy(); o[mg] = ta[mg]; o[mg, :3] = escurece(ta, (.80, .76, .74))[mg]; esp = ag & perto(mg, 2); o[esp, :3] = (196, 232, 255); o[f] = 0; return o
    def fundao(q): f, mg, ag = grama_e_margem(q); o = fundo.copy(); o[f | mg] = 0; return o
    def rio(q): f, mg, ag = grama_e_margem(q); o = fundo.copy(); s = ag & perto(mg, 2); o[s, :3] = escurece(fundo, (.6, .62, .68))[s]; o[mg] = q[mg]; o[f] = 0; return o
    S['mar-raso'] = {m: [mar(q)] for m, q in riacho.items()}; S['mar-fundo'] = {m: [fundao(q)] for m, q in riacho.items()}; S['rio'] = {m: [rio(q)] for m, q in riacho.items()}
    def no_encaixe(tex, k):
        def f(q): fo, mg, _ = grama_e_margem(q); o = tex.copy(); b = mg & perto(fo, 2); o[b, :3] = escurece(tex, k)[b]; o[fo] = 0; return o
        return f
    tt = textura(CELEIRO, 318, 224); tc = textura(CENTRO, 316, 222)
    S['trilha'] = {m: [no_encaixe(tt, (.78, .74, .68))(q)] for m, q in riacho.items()}; S['calcada'] = {m: [no_encaixe(tc, (.62, .6, .6))(q)] for m, q in riacho.items()}
    S['piso'] = {CHEIO: [textura(DOJO, 312, 210)]}
    def sem(chao, preto):
        cores = {tuple(c) for l in chao for c in l[..., :3].reshape(-1, 3)}
        def f(q):
            q = q.copy(); q[[[tuple(p[:3]) in cores for p in l] for l in q]] = 0
            if preto: q[(q[..., :3].max(2) < 45)] = 0
            if preto: q[(q[..., 0] > 150) & (q[..., 2] < 90) & (q[..., 0].astype(int) - q[..., 1] > 62)] = 0   # restos do chão laranja
            return q
        return f
    barro, pedra = conjunto(FOSSEIS, 'barro')[CHEIO], conjunto(FOSSEIS, 'pedra')[CHEIO]
    S['encosta'] = {m: [sem(barro[:1], True)(l[0])] for m, l in conjunto(FOSSEIS, 'parede-barro').items()}
    S['muro'] = {m: [sem(pedra[:1], False)(l[0])] for m, l in conjunto(FOSSEIS, 'parede-pedra').items()}
    E = abre(MONTANHA)[349:397]; E = np.concatenate([E[:, 261:285], E[:, 287:311]], 1)
    L = abre(LAGO)[96:144]; seca = lambda q: np.where((q[..., 2:3].astype(int) > q[..., :1].astype(int)), 0, q).astype(np.uint8)
    cols = [seca(L[:, x:x + T]) for x in (1157, 1165, 1172)]; fixos = {}
    for j in range(2):
        for i in range(2): fixos[f'escada-{"ed"[i]}{j}'] = E[j * T:j * T + T, i * T:i * T + T]
        for i, n in enumerate('emd'): fixos[f'ponte-ns-{n}{j}'] = cols[i][j * T:j * T + T]
        for i, n in enumerate('bmt'): fixos[f'ponte-lo-{n}{j}'] = np.rot90(cols[i], 1)[:, j * T:j * T + T]
    return S, fixos

def marca(txt, cor):
    im = Image.new('RGBA', (T, T), cor + (90,)); d = ImageDraw.Draw(im); d.rectangle((0, 0, T - 1, T - 1), outline=cor + (200,))
    d.text((9, 6), txt, fill=(255, 255, 255, 255)); return np.array(im)

def main():
    S, fixos = monta(); tiles = []; ws = []; nomes = {}
    for k, d in S.items():
        ids = []
        for m in sorted(d):
            for n, q in enumerate(d[m]): ids.append((len(tiles), m, n)); tiles.append(q)
        ws.append((k, ids))
    for k, q in list(fixos.items()) + [('bloqueio', marca('X', (230, 40, 40)))] + [(f'nivel-{i}', marca(str(i), c)) for i, c in enumerate([(60, 130, 230), (70, 180, 80), (230, 170, 40), (200, 70, 200)])]: nomes[len(tiles)] = k; tiles.append(q)
    lin = -(-len(tiles) // COL); A = np.zeros((lin * T, COL * T, 4), np.uint8)
    for i, q in enumerate(tiles): A[i // COL * T:i // COL * T + T, i % COL * T:i % COL * T + T] = q
    os.makedirs(SAIDA, exist_ok=True); Image.fromarray(A).save(SAIDA + '/terreno-ilha.png', optimize=True)
    cores = ['#f1c40f', '#27ae60', '#2ecc71', '#145a32', '#5dade2', '#1f618d', '#2980b9', '#d68910', '#7f8c8d', '#bdc3c7', '#a04000', '#4d5656']
    L = ['<?xml version="1.0" encoding="UTF-8"?>', f'<tileset version="1.10" tiledversion="1.11.0" name="terreno-ilha" tilewidth="{T}" tileheight="{T}" tilecount="{len(tiles)}" columns="{COL}">', f' <image source="terreno-ilha.png" width="{COL * T}" height="{lin * T}"/>']
    L += [f' <tile id="{i}" type="{n}"/>' for i, n in nomes.items()] + [' <wangsets>']
    for (k, ids), c in zip(ws, cores):
        ch = next(i for i, m, n in ids if m == CHEIO and not n); L += [f'  <wangset name="{k}" type="mixed" tile="{ch}">', f'   <wangcolor name="{k}" color="{c}" tile="{ch}" probability="1"/>']
        L += [f'   <wangtile tileid="{i}" wangid="{",".join(map(str, m))}"/>' for i, m, n in ids if not n] + ['  </wangset>']
    open(SAIDA + '/terreno-ilha.tsx', 'w').write('\n'.join(L + [' </wangsets>', '</tileset>']) + '\n')
    json.dump(ORIGEM, open(SAIDA + '/origem.json', 'w'), ensure_ascii=False, indent=1)
    json.dump({'conjuntos': {k: [[i, list(m), n] for i, m, n in ids] for k, ids in ws}, 'fixos': {n: i for i, n in nomes.items()}}, open(SAIDA + '/terreno-ilha.ids.json', 'w'), separators=(',', ':'))
    print(len(tiles), 'tiles', {k: len(i) for k, i in ws})
if __name__ == '__main__': main()
