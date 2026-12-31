#!/usr/bin/env python3
"""Jeitos de andar próprios: Empoleon e Floatzel nadando, Torkoal andando na lava (Bruno, 31/12).
    python3 tools/nado.py && python3 tools/pwa.py       (na raiz; pode rodar de novo)
Fonte: tools/nado_src/kellyn-ranger2.png, a folha do Kellyn de Pokémon Ranger: Shadows of Almia que o Bruno mandou (ripada por Pikachu Trainer).
Nada é desenhado: só recorta, encaixa as partes que a folha traz separadas (cabeça, cauda, metade espelhada) e alinha os quadros.
Saída: img/reserva/nado/<nome>-<hash>.webp (8 linhas na ordem do PMD) tools/nado.json (entra na página do rancho) e a máscara da lava em tools/reserva.json (cenas.vulcao.m.l)."""
import base64, glob, hashlib, io, json, os, re
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
F = np.array(Image.open('tools/nado_src/kellyn-ranger2.png').convert('RGB'))
A = np.dstack([F, np.where((F == [111, 159, 191]).all(-1), 0, 255)]).astype(np.uint8); A[A[..., 3] == 0] = 0
def corta(x0, y0, x1, y1): return A[y0:y1, x0:x1].copy()
def junta(*partes):   # (imagem, x, y), na ordem de baixo para cima, em coordenadas livres
    x0 = min(p[1] for p in partes); y0 = min(p[2] for p in partes)
    x1 = max(p[1] + p[0].shape[1] for p in partes); y1 = max(p[2] + p[0].shape[0] for p in partes)
    o = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    for im, x, y in partes:
        v = o[y - y0:y - y0 + im.shape[0], x - x0:x - x0 + im.shape[1]]; m = im[..., 3] > 0; v[m] = im[m]
    return o
def espuma(im): return (im[..., 3] > 0) & (im[..., :3].min(-1) >= 150) & (im[..., 2] >= 240)
def corpo(im): return (im[..., 3] > 0) & ~espuma(im)
def lava(im):   # brilho da lava em volta das patas: amarelo, laranja claro e branco
    r, g, b = [im[..., i].astype(int) for i in range(3)]; return (im[..., 3] > 0) & ((r > 230) & (g > 140) | (r > 230) & (g > 225))
def encaixa(alvo, peca):   # onde a peça mais se repete dentro do alvo (deslocamento x, y)
    best = None; H, W = alvo.shape[:2]; h, w = peca.shape[:2]; P = np.pad(alvo, ((h, h), (w, w), (0, 0))); m = corpo(peca)
    for dy in range(H + h):
        for dx in range(W + w):
            v = P[dy:dy + h, dx:dx + w]; n = int(((v == peca).all(-1) & m).sum())
            if best is None or n > best[0]: best = (n, dx - w, dy - h)
    return best
def boia(corpos, x0, ys, desce):   # parado na água: o corpo e as quatro ondinhas da folha, com o meio da onda no meio do corpo
    o = {}
    for d, y in ys.items():
        b = corpos[d]; h = b.shape[0]; w = b.shape[1]; ondas = [corta(x0 + 32 * i, y[0], x0 + 32 * i + 32, y[1]) for i in range(4)]
        am, bm = np.where((ondas[1][..., 3] > 0).any(0))[0][[0, -1]]; base = np.where((ondas[1][..., 3] > 0).sum(1) >= 4)[0][-1] + 1   # a segunda onda é a cheia: ela dá a posição das outras
        o[d] = [junta((b, 0, 0), (q, w // 2 - (am + bm + 1) // 2, h - base + desce)) for q in ondas]
    return o
def empoleon():
    pe_so = corta(556, 282, 584, 311); cab = corta(718, 418, 731, 432); cn = corta(686, 441, 701, 456)
    n, hx, hy = encaixa(pe_so, cab); print('cabeça NO', n, 'de', int(corpo(cab).sum()), hx, hy)
    SO = [corta(x, 386, x + 48, 413) for x in (559, 607, 655, 703)]
    O = [corta(x, 489, x + 56, 513) for x in (559, 615, 671, 727)]
    NO = []
    for x in (558, 598, 638, 678):
        b = corta(x, 416, x + 40, 440); n, bx, by = encaixa(pe_so, b); print('corpo NO', n, bx, by); NO.append(junta((b, 0, 0), (cab, hx - bx, hy - by)))
    N = []
    for x, x1 in ((558, 589), (590, 621), (622, 653), (655, 686)):
        b = corta(x, 440, x1, 473); am = [(j, i) for j in range(2) for i in range(b.shape[1]) if tuple(b[j, i, :3]) == (248, 224, 128)]
        l = am[0][0]; am = [i for j, i in am if j == l]; assert am[-1] - am[0] == 8, am   # as duas marcas amarelas das costas dizem onde a cabeça encaixa
        N.append(junta((b, 0, 0), (cn, am[0] + 4 - 7, l - 15)))
    S = []
    for x in (701, 717, 733, 749):
        h = corta(x, 441, x + 15, 472); S.append(junta((h[:, ::-1], -14, 0), (h, 0, 0)))
    b = boia(dict(SO=corta(588, 281, 618, 303), NO=pe_so, O=corta(555, 315, 588, 335), S=corta(589, 315, 611, 344), N=corta(613, 313, 635, 345)), 683,
             dict(SO=(280, 297), NO=(297, 311), S=(314, 335), N=(337, 357), O=(361, 378)), 2)
    return dict(S=S, SO=SO, O=O, NO=NO, N=N), [7, 7, 7, 7], [14, 14, 14, 14], b
def floatzel():
    SO = []; NO = []
    for i in range(4):
        bx = 306 + 24 * i; tx = 378 + 24 * i; x0 = [282, 307, 331, 356][i]
        SO.append(junta((corta(x0, 296, bx, 321), x0 - bx, 0), (corta(tx, 296, tx + (24 if i < 3 else 22), 326), 0, -8)))
        x0 = [282, 307, 331, 355][i]
        NO.append(junta((corta(x0, 321, bx, 345), x0 - bx, 0), (corta(tx, 327, tx + 24, 345), 0, 6)))
    O = [corta(286, 344, 336, 367), corta(342, 344, 392, 367), corta(286, 368, 336, 391), corta(341, 368, 393, 392)]
    S = [corta(x, 344, x + 23, 384) for x in (395, 420, 444, 468)]
    N = []
    for i, x in enumerate((395, 420, 444, 468)):
        b = corta(x, 388, x + 23, 415); q = corta([282, 309, 330, 353][i], 396, [309, 330, 352, 377][i], 417)
        cb = np.where(corpo(b).any(0))[0]; cq = np.where(corpo(q)[:9].any(0))[0]; yb = np.where(corpo(b).any(1))[0][-1]; yq = np.where(corpo(q).any(1))[0][0]
        N.append(junta((b, 0, 0), (q, (cb[0] + cb[-1]) // 2 - (cq[0] + cq[-1]) // 2, yb + 1 - yq)))
    b = boia(dict(SO=corta(284, 200, 310, 219), NO=corta(284, 220, 310, 239), O=corta(284, 240, 312, 258), S=corta(346, 227, 363, 247), N=corta(346, 201, 363, 225)), 411,
             dict(SO=(200, 217), NO=(217, 232), S=(236, 256), N=(260, 280), O=(281, 296)), 2)
    return dict(S=S, SO=SO, O=O, NO=NO, N=N), [6, 6, 6, 6], [14, 14, 14, 14], b
def torkoal():
    P = [0, 1, 0, 2]
    W = [corta(277, 164, 316, 191), corta(317, 164, 358, 191), corta(358, 164, 397, 191)]
    SO = [corta(276, 100, 308, 126), corta(308, 100, 340, 126), corta(340, 100, 372, 126)]
    NE = [corta(374, 97, 404, 128), corta(405, 97, 437, 128), corta(438, 97, 469, 128)]
    S = [corta(406, 38, 435, 62), corta(438, 38, 467, 62), corta(469, 38, 500, 62)]
    N = [corta(501, 32, 531, 65), corta(277, 34, 306, 67), corta(309, 35, 340, 67)]
    g = lambda l: [l[i] for i in P]
    return dict(S=g(S), SO=g(SO), O=g(W), NE=g(NE), N=g(N)), [11, 11, 11, 11], [52, 14, 40, 14], None
def alinha(fs, brilho):   # corpo parado de um quadro para o outro; âncora no meio do corpo e na linha d'água
    nu = (lambda im: (im[..., 3] > 0) & ~lava(im)) if brilho else corpo
    b = nu(fs[0]); ys, xs = np.where(b); cx = (xs.min() + xs.max()) / 2; by = ys.max() + 1; o = [(int(round(cx)), int(by))]
    for f in fs[1:]:
        m = nu(f); best = None
        for dy in range(-9, 10):
            for dx in range(-12, 13):
                Y, X = np.where(m); y2 = Y + dy; x2 = X + dx; k = (y2 >= 0) & (y2 < fs[0].shape[0]) & (x2 >= 0) & (x2 < fs[0].shape[1])
                n = int((f[Y[k], X[k], :3] == fs[0][y2[k], x2[k], :3]).all(-1).sum()) - .01 * (abs(dx) + abs(dy))
                if best is None or n > best[0]: best = (n, dx, dy)
        o.append((o[0][0] - best[1], o[0][1] - best[2]))
    return o
LINHAS = [('S', 0), ('SO', 1), ('O', 1), ('NO', 1), ('N', 0), ('NO', 0), ('O', 0), ('SO', 0)]   # ordem do PMD: S, SE, L, NE, N, NO, O, SO; 1 = espelhado
# dex: nome, ids dos moradores antigos, onde vale, escala (a régua da altura: o corpo deitado mede o mesmo que ele em pé)
QUEM = {395: ('empoleon', ['empoleon'], 'agua', 1.1), 419: ('floatzel', [], 'agua', 1.0), 324: ('torkoal', [], 'lava', 1.0)}
os.makedirs('img/reserva/nado', exist_ok=True); saida = {'dex': {}, 'id': {}}
for dex, (nome, ids, onde, k) in QUEM.items():
    dirs, du, parado, quieto = globals()[nome]()
    grupos = [dirs] + ([quieto] if quieto else [])
    for g in grupos:
        if 'NE' in g: g['NO'] = [f[:, ::-1] for f in g.pop('NE')]
    ancs = [{d: alinha(fs, onde == 'lava') for d, fs in g.items()} for g in grupos]
    L = T = B = 0
    for g, anc in zip(grupos, ancs):
        for d, fs in g.items():
            for f, (cx, by) in zip(fs, anc[d]):
                L = max(L, cx, f.shape[1] - cx); T = max(T, by); B = max(B, f.shape[0] - by)
    fw = 2 * L + 2; fh = T + B; n = len(du); at = np.zeros((fh * 8 * len(grupos), fw * n, 4), np.uint8)
    for gi, (g, anc) in enumerate(zip(grupos, ancs)):
        for li, (d, esp) in enumerate(LINHAS):
            for i, (f, (cx, by)) in enumerate(zip(g[d], anc[d])):
                q = np.zeros((fh, fw, 4), np.uint8); x = L + 1 - cx; q[T - by:T - by + f.shape[0], x:x + f.shape[1]] = f
                if esp: q = q[:, ::-1]
                l0 = (gi * 8 + li) * fh; at[l0:l0 + fh, i * fw:(i + 1) * fw] = q
    b = io.BytesIO(); Image.fromarray(at).save(b, 'WEBP', lossless=True, quality=100, method=6); h = hashlib.sha256(b.getvalue()).hexdigest()[:8]
    for v in glob.glob(f'img/reserva/nado/{nome}-*.webp'): os.remove(v)
    arq = f'img/reserva/nado/{nome}-{h}.webp'; open(arq, 'wb').write(b.getvalue())
    e = {'at': [arq, fw * n, at.shape[0]], 'k': k, 'onde': onde, 'w': [fw, fh, n, du, [B] * 8, 0]}
    e['i'] = [fw, fh, n, parado, [B] * 8, fh * 8 if quieto else 0]   # parado: folha com as ondinhas, ou o primeiro passo quase sem mexer
    saida['dex'][str(dex)] = e
    for i in ids: saida['id'][i] = dex
    print(nome, fw, fh, n, len(b.getvalue()), arq)
# efeito de surfe (SurfEffect, da mesma folha; Bruno, 31/12): a ondinha dos outros Pokémon de Água, que nadam com a folha do PMD.
# Quarta linha da folha: a onda abraça o corpo pelos lados e fica aberta atrás (Bruno, 31/12: com o anel fechado "parece que ele tá num portal").
# Uma versão por largura de corpo, no tamanho de pixel original: só o miolo da curva estica, então a espuma não engrossa nos grandes.
# Folha: 4 quadros de 88x28 por linha, meio em x=44 e base em y=22; por largura, uma linha com a frente (na frente do corpo) e outra com os braços (atrás dele).
E = np.array(Image.open('tools/nado_src/surf-ranger2.png').convert('RGBA')); E[(E[..., :3] == [111, 159, 191]).all(-1)] = 0
VAOS = [(0, 32), (32, 63), (63, 95), (95, 128)]; y0, y1 = 60, 80; CW, CH, CX, CY = 88, 28, 44, 22; LARG = list(range(10, 65, 2)); FR = 7
def eixo(n, m, a, b):   # destino -> origem: a pixels de um lado e b do outro ficam iguais, o miolo estica ou encolhe
    a, b = min(a, n // 2), min(b, n - n // 2 - 1)
    return [t if t < a else m - (n - t) if t >= n - b else a + int((t - a + .5) * (m - a - b) / (n - a - b)) for t in range(n)]
linhas = []
for w in LARG:
    alt = max(8, min(14, round(w * .2 + 5))); fr, tr = [], []
    for x0, x1 in VAOS:
        f = E[y0:y1, x0:x1]; m = f[..., 3] > 0; vis = np.zeros_like(m); pil = [(int(np.where(m[:, 15])[0][0]), 15)]   # o traço principal; o resto são as gotas
        while pil:
            y, x = pil.pop()
            if 0 <= y < m.shape[0] and 0 <= x < m.shape[1] and m[y, x] and not vis[y, x]: vis[y, x] = 1; pil += [(y + a, x + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]
        ys, xs = np.where(vis); a0, a1, c0, c1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; lw = w + 4
        cx = eixo(lw, c1 - c0, 4, 4); cy = eixo(alt, a1 - a0, 2, 6); q = np.zeros((CH, CW, 4), np.uint8); X = CX - lw // 2; Y = CY - alt
        for ty, sy in enumerate(cy):
            for tx, sx in enumerate(cx):
                if vis[a0 + sy, c0 + sx]: q[Y + ty, X + tx] = (248, 248, 248, 255)
        for y, x in zip(*np.where(m & ~vis)):   # gotas: guardam a distância até a borda do traço
            tx = X + (x - c0 if x < c0 else lw + x - c1 if x >= c1 else round((x - c0) * (lw - 1) / (c1 - c0 - 1))); ty = CY + y - a1 if y - a0 > 8 else Y + round((y - a0) * alt / (a1 - a0))
            if 0 <= tx < CW and 0 <= ty < CH: q[ty, tx] = (248, 248, 248, 255)
        t = q.copy(); q[:CY - FR] = 0; t[CY - FR:] = 0; fr.append(q); tr.append(t)
    linhas += [np.concatenate(fr, 1), np.concatenate(tr, 1)]
b = io.BytesIO(); Image.fromarray(np.concatenate(linhas, 0)).save(b, 'WEBP', lossless=True, quality=100, method=6); h = hashlib.sha256(b.getvalue()).hexdigest()[:8]
for v in glob.glob('img/reserva/nado/surfe-*.webp'): os.remove(v)
arq = f'img/reserva/nado/surfe-{h}.webp'; open(arq, 'wb').write(b.getvalue())
saida['surfe'] = {'at': arq, 'l0': LARG[0], 'l1': LARG[-1]}
saida['agua'] = {i: 1 for i, t in json.load(open('torneio.json', encoding='utf-8'))['tipos'].items() if 'water' in t}   # moradores antigos; os dos cards dizem o tipo
print('surfe', saida['surfe'], list(saida['agua']))
json.dump(saida, open('tools/nado.json', 'w'), separators=(',', ':'))   # entra em D.nado (tools/paginas.py)

# máscara da lava (m.l), pela cor do chão: só o que já está fechado em m.b e não fica debaixo de pedra. Rodar de novo se o Vulcão for remontado.
d = json.load(open('tools/reserva.json', encoding='utf-8'))
def abre(t, m): return np.unpackbits(np.frombuffer(base64.b64decode(t), np.uint8))[:m['mw'] * m['mh']].reshape(m['mh'], m['mw'])
for nome, c in d['cenas'].items():
    if not c.get('lava'): continue
    m = c['m']; g = m['g']; b = abre(m['b'], m); ch = np.array(Image.open('img/reserva/cena/' + c['chao']).convert('RGB')).astype(int)
    quente = (ch[..., 0] > 190) & (ch[..., 1] > 95) & (ch[..., 2] < 170); H, W = b.shape
    q = quente[:H * g, :W * g].reshape(H, g, W, g).mean((1, 3)) >= .5; q &= b == 1
    dentro = np.zeros((H, W), bool)
    for x, y, w, h in c['lava']: dentro[max(0, y // g - 1):(y + h) // g + 2, max(0, x // g - 1):(x + w) // g + 2] = 1
    q &= dentro; v = np.pad(q, 1); viz = sum(np.roll(np.roll(v, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))[1:-1, 1:-1] > 0
    l = q | viz & (b == 1) & dentro   # a beirada também é dele, senão a lava vira uma ilha
    for o in c['objs']:   # chama pode; pedra, tronco e árvore não
        if o[0].startswith('fogo'): continue
        t = d['tam'][o[0]]; l[max(0, (o[2] + t[1] // 2) // g):max(0, (o[2] + t[1]) // g + 1), max(0, o[1] // g):max(0, (o[1] + t[0]) // g + 1)] = 0
    m['l'] = base64.b64encode(np.packbits(l.astype(np.uint8)).tobytes()).decode(); print('lava', nome, int(l.sum()), 'casas de', int(b.sum()), 'fechadas')
json.dump(d, open('tools/reserva.json', 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)

# página publicada: troca só os dados do rancho. Não rodar redesign.py para isto: rancho.html tem partes postas à mão (Expedições, créditos) que ele apagaria. Depois: python3 tools/pwa.py
h = open('rancho.html', encoding='utf-8').read(); q = re.search(r'(<script[^>]*id="reserva-dados"[^>]*>)(.*?)(</script>)', h, re.S)
D = json.loads(q[2].replace('<\\/', '</')); sai = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
assert sai(D) == q[2].strip(), 'dados do rancho em outro formato'
D['nado'] = saida
for nome in D['cenas']:
    if 'l' in d['cenas'][nome]['m']: D['cenas'][nome]['m']['l'] = d['cenas'][nome]['m']['l']
open('rancho.html', 'w', encoding='utf-8').write(h[:q.start(2)] + sai(D) + h[q.end(2):])
