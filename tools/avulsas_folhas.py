#!/usr/bin/env python3
"""Biblioteca de sprites avulsas: Pokémon sem folha no PMD SpriteCollab, das folhas de PowerCristal que o Bruno mandou (tools/avulsas_src/).
    python3 tools/reserva_avulsas.py && python3 tools/avulsas_folhas.py
Só separa, limpa o ruído do JPG e alinha os quadros; nada é desenhado. Saída:
  img/avulsas/<nome>.png (todas as animações numa imagem, no formato dos moradores do rancho), img/avulsas/ret-<nome>.png (retratos das formas extras)
  e avulsas.json, lido por tt.js: chave = número da Pokédex, ou número/forma.
Quem mora no rancho (RANCHO) entra também em tools/reserva_avulsas.json."""
import json, os
import numpy as np
from collections import Counter
from PIL import Image
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
SRC = 'tools/avulsas_src/'
D5 = ['F', 'C', 'E', 'FE', 'CE']; D8 = ['F', 'C', 'E', 'D', 'FE', 'FD', 'CE', 'CD']
PASSO = ([0, 1, 2, 1], [8, 7, 8, 7]); A2 = lambda g: ([(g, 0), (g, 1), (g, 0)], [10, 26, 8])
# grupos: (x0, x1, colunas) em pixels da folha; y: faixa da folha usada; a sequência de quadros de cada animação e o tempo (1/60 s)
FOLHAS = {
 'tranquill': dict(arq='tranquill.png', chave='520', h=.6, idle=(85, 135, 2), walk=(163, 242, 3), attack=(258, 358, 3), an={
   'walk': PASSO, 'idle': ([0, 1], [70, 26]), 'attack': ([0, 1, 2], [6, 8, 12]), 'pose': ([('attack', 0), ('attack', 1), ('attack', 0), ('attack', 1), ('idle', 0)], [7, 7, 7, 7, 6]), 'voo': ([('attack', 0), ('attack', 1)], [9, 9])}),
 'bouffalant': dict(arq='bouffalant.jpg', chave='626', h=1.6, idle=(90, 165, 2), walk=(183, 296, 3), attack=(311, 423, 3), esp=(437, 512, 2), an={
   'walk': ([0, 1, 2], [8, 8, 8]), 'idle': ([0, 1], [70, 26]), 'attack': ([0, 1, 2], [5, 6, 12]), 'pose': A2('esp')}),
 'stunfisk': dict(arq='stunfisk.png', chave='618', h=.7, walk=(86, 178, 3), esp=(208, 268, 2), an={
   'walk': ([0, 1, 0, 2], [9, 9, 9, 9]), 'idle': ([('walk', 0), ('walk', 1), ('walk', 0), ('walk', 2)], [60, 14, 50, 14]), 'attack': ([('walk', 0), ('walk', 1), ('walk', 2)], [4, 6, 10]), 'pose': A2('esp')}),
 'amoonguss': dict(arq='amoonguss.jpg', chave='591', h=.6, dirs=D8, walk=(92, 202, 3), attack=(217, 292, 2), an={
   'walk': PASSO, 'idle': ([('walk', 1), ('walk', 0), ('walk', 1), ('walk', 2)], [40, 12, 40, 12]), 'attack': ([0, 1, 0], [5, 12, 5]), 'pose': ([('walk', 0), ('walk', 1), ('walk', 2), ('walk', 1)] * 2, [6] * 8)}),
 'carracosta': dict(arq='carracosta.jpg', chave='565', h=1.2, idle=(90, 128, 1), walk=(142, 252, 3), attack=(265, 337, 2), esp=(352, 430, 2), an={
   'walk': PASSO, 'idle': ([0, 0], [60, 60]), 'attack': ([0, 1, 0], [5, 12, 5]), 'pose': A2('esp')}),
 'crustle': dict(arq='crustle.png', chave='558', h=1.4, idle=(82, 158, 2), walk=(174, 288, 3), attack=(302, 422, 3), esp=(436, 508, 2), an={
   'walk': PASSO, 'idle': ([0, 1], [70, 26]), 'attack': ([0, 1, 2, 0], [4, 8, 10, 4]), 'pose': A2('esp')}),
 'throh': dict(arq='throh.jpg', chave='538', h=1.3, idle=(85, 130, 1), walk=(138, 272, 3), attack=(274, 375, 3), esp=(384, 475, 2), an={
   'walk': PASSO, 'idle': ([0, 0], [60, 60]), 'attack': ([0, 1, 2], [6, 10, 10]), 'pose': A2('esp')}),
 'frillish-f': dict(arq='frillish.jpg', chave='592/femea', nome='Frillish (fêmea)', sid='frillish-f', y=(0, 237), h=1.2, walk=(78, 130, 2), attack=(160, 208, 2), esp=(240, 290, 2), ret=(6, 6), an={
   'walk': ([0, 1], [14, 14]), 'idle': ([('walk', 0), ('walk', 1)], [30, 30]), 'attack': ([0, 1], [6, 12]), 'pose': A2('esp')}),
 'frillish': dict(arq='frillish.jpg', chave='592', y=(239, 476), h=1.2, walk=(78, 130, 2), attack=(160, 208, 2), esp=(240, 290, 2), an={
   'walk': ([0, 1], [14, 14]), 'idle': ([('walk', 0), ('walk', 1)], [30, 30]), 'attack': ([0, 1], [6, 12]), 'pose': A2('esp')}),
 'mewtwo-armored': dict(arq='mewtwo.jpg', chave='150/armored', nome='Armored Mewtwo', sid='mewtwo', y=(0, 253), h=2, idle=(72, 137, 2), walk=(145, 212, 2), attack=(220, 326, 4), ret=(5, 4), an={
   'walk': ([0, 1], [12, 12]), 'idle': ([0, 1], [50, 30]), 'attack': ([0, 1, 2, 3], [5, 5, 5, 14]), 'pose': ([('idle', 0), ('idle', 1), ('idle', 0)], [8, 30, 8])}),
 'mewtwo-cloaked': dict(arq='mewtwo.jpg', chave='150/cloaked', nome='Cloaked Mewtwo', sid='mewtwo', y=(255, 508), h=2, capa=1, corta=328, idle=(72, 137, 2), walk=(145, 212, 2), attack=(220, 326, 4), ret=(5, 4), an={
   'walk': ([0, 1], [12, 12]), 'idle': ([0, 1], [50, 30]), 'attack': ([0, 1, 2, 3], [5, 5, 5, 14]), 'pose': ([('idle', 0), ('idle', 1), ('idle', 0)], [8, 30, 8])}),
}
RANCHO = ['carracosta']; FRENTE = {}
OITO = ['F', 'FD', 'D', 'CD', 'C', 'CE', 'E', 'FE']; QUATRO = ['FD', 'FE', 'D', 'E']; DUAS = ['FD', 'FE']
def tam_k(h, ch):   # a mesma régua do rancho (ttTamK)
    T = [(0, 22), (.4, 23.2), (.6, 25.7), (.8, 28.4), (1, 31), (1.5, 37.5), (2, 44), (2.5, 47), (3.5, 53), (4.5, 59.2), (9, 80)]
    px = next(a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]) for a, b in zip(T, T[1:]) if h <= b[0]); return max(.85, min(1.8, round(px / ch, 2)))
def recorta(cfg):
    a = np.array(Image.open(SRC + cfg['arq']).convert('RGB')); y0, y1 = cfg.get('y', (0, a.shape[0])); a = a[y0:y1]; jpg = cfg['arq'].endswith('jpg')
    bg = np.array(Counter(map(tuple, a.reshape(-1, 3).tolist())).most_common(1)[0][0]); d = np.abs(a.astype(int) - bg).max(-1); perto = d < (70 if jpg else 8)
    lab, _ = nd.label(perto); fora = np.isin(lab, list(set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0})); m = ~fora
    l2, n2 = nd.label(perto & ~fora); escuro = a.max(-1) < 95
    for i, s in enumerate(nd.find_objects(l2)):   # vão fechado (entre as pernas, por exemplo): só é fundo se o contorno em volta for preto
        s = tuple(slice(max(0, q.start - 1), q.stop + 1) for q in s); r = l2[s] == i + 1; borda = nd.binary_dilation(r) & ~r
        if r.sum() >= 2 and np.median(d[s][r]) < 12 and escuro[s][borda].mean() > .8 and not (cfg.get('capa') and r.sum() > 40): m[s] &= ~r
    if jpg:   # tira o ruído do JPG: poucas cores, como na folha original
        px = a[m].astype(np.float32); rs = np.random.RandomState(3); c = px[rs.choice(len(px), 1)]
        for _ in range(21): dist = ((px[:, None] - c[None]) ** 2).sum(-1).min(1); c = np.concatenate([c, px[[np.argmax(dist * rs.rand(len(px)) ** .3)]]])
        for _ in range(25):
            w = ((px[:, None] - c[None]) ** 2).sum(-1).argmin(1); c = np.array([np.median(px[w == j], 0) if (w == j).any() else c[j] for j in range(len(c))])
        c[c.max(-1) < 48] = 0; a = a.copy(); a[m] = c[((px[:, None] - c[None]) ** 2).sum(-1).argmin(1)].astype(np.uint8)
    lab, _ = nd.label(m, np.ones((3, 3))); B = []
    for i, s in enumerate(nd.find_objects(lab)):
        q = lab[s] == i + 1; h, w = q.shape
        if q.sum() < 110 or h < 12 or w < 12 or (s[1].start < 45 and s[0].start < 46): continue
        rgba = np.zeros((h, w, 4), np.uint8); rgba[..., :3] = a[s]; rgba[..., 3] = q * 255; rgba[~q] = 0; partes = [(0, h)]
        if h > 48: k = h // 3 + int(np.argmin(q.sum(1)[h // 3:2 * h // 3])); partes = [(0, k), (k, h)]   # dois desenhos encostados, um em cima do outro
        for p0, p1 in partes:
            c = rgba[p0:p1]; xs = np.where(c[..., 3].any(0))[0]; B.append((s[1].start + xs[0], s[0].start + p0, s[1].start + xs[-1] + 1, s[0].start + p1, c[:, xs[0]:xs[-1] + 1]))
    if 'corta' in cfg:   # desenho encostado no clarão do golpe: fica só o que está à esquerda desta coluna
        k = cfg['corta']; B = [b if not b[0] < k - 14 < k + 4 < b[2] else (b[0], b[1], k, b[3], b[4][:, :k - b[0]]) for b in B]
    return B
def grade(B, x0, x1, n, dirs):
    l = sorted([b for b in B if b[0] >= x0 - 1 and b[2] <= x1 + 2 and b[1] > 12], key=lambda b: b[3]); assert len(l) == n * len(dirs), (len(l), n, [b[:4] for b in l])
    return {d: [b[4] for b in sorted(l[i * n:i * n + n], key=lambda b: b[0])] for i, d in enumerate(dirs)}
def monta(nome, cfg):
    B = recorta(cfg); dirs = cfg.get('dirs', D5); G = {g: grade(B, *cfg[g], dirs) for g in ('idle', 'walk', 'attack', 'esp') if g in cfg}
    lim = min(cfg[g][0] for g in G); esq = sorted([b for b in B if b[2] <= lim + 1 and b[1] > 45], key=lambda b: b[3])
    if len(esq) == len(dirs) + 1:   # os dois quadros de dormir grudados
        b = esq.pop(0)[4]; c = b.shape[1] // 2; k = c - 4 + int(np.argmin((b[:, c - 4:c + 5, 3] > 0).sum(0))); esq = [(0, 0, k, 0, b[:, :k]), (k, 0, 0, 0, b[:, k:])] + esq
    sono = [b[4] for b in sorted(esq[:2], key=lambda b: b[0])]; dor = esq[2:]; assert len(dor) == len(dirs), len(dor)
    if dirs is D5: dor = sorted(dor[:2], key=lambda b: b[0]) + dor[2:]
    else: dor = [x for i in range(0, 8, 2) for x in sorted(dor[i:i + 2], key=lambda b: b[0])]
    G['dor'] = {d: [b[4]] for d, b in zip(dirs, dor)}
    todos = [q for g in G.values() for l in g.values() for q in l] + sono
    FW = (max(q.shape[1] for q in todos) + 14 + 7) // 8 * 8; FH = (max(q.shape[0] for q in todos) + 14 + 7) // 8 * 8; CH = 7
    def poe(q, x, y): c = np.zeros((FH, FW, 4), np.uint8); c[y:y + q.shape[0], x:x + q.shape[1]] = q; return c
    def neutro(q): return poe(q, (FW - q.shape[1]) // 2, FH - CH - q.shape[0])
    def alinha(q, ref):   # encaixa onde mais coincide com o quadro parado
        h, w = q.shape[:2]; x0, y0 = (FW - w) // 2, FH - CH - h; best = None; A = q.astype(int); r = ref.astype(int)
        for dy in range(-4, 5):
            for dx in range(-10, 11):
                x, y = x0 + dx, y0 + dy
                if x < 0 or y < 0 or x + w > FW or y + h > FH: continue
                s = ((np.abs(r[y:y + h, x:x + w, :3] - A[..., :3]).sum(-1) < 70) & (A[..., 3] > 0) & (r[y:y + h, x:x + w, 3] > 0)).sum() - 1.2 * abs(dy) - .5 * abs(dx)
                if best is None or s > best[0]: best = (s, x, y)
        return poe(q, best[1], best[2])
    meio = 1 if cfg['walk'][2] == 3 and nome not in ('bouffalant', 'stunfisk') else 0
    REF = {d: neutro((G['idle'] if nome in ('bouffalant',) else G['walk'])[d][meio]) for d in dirs}
    def quadro(g, i, l):
        if l in dirs: return alinha(G[g][l][i], REF[l])
        e = l.replace('D', 'E'); return alinha(G[g][e][i], REF[e])[:, ::-1]
    def pe(im, prim):
        r = []
        for y in range(im.shape[0] // FH):
            ys = np.where((im[y * FH:(y + 1) * FH, :FW if prim else im.shape[1], 3] > 0).any(1))[0]; r.append(int(FH - ys[-1] - 1))
        return r
    if cfg.get('sid') == 'mewtwo': FRENTE[nome] = [quadro('idle', i, 'F') for i in (0, 1)]
    e = {}
    def grava(an, qs, du, lin, prim=False):
        im = np.concatenate([np.concatenate([quadro(g, i, l) for g, i in qs], 1) for l in lin], 0); e[an] = (im, du, pe(im, prim))
    for an, (qs, du) in {**cfg['an'], 'hurt': ([('dor', 0), ('dor', 0)], [2, 8])}.items():
        qs = [q if isinstance(q, tuple) else (an, q) for q in qs]; grava(an, qs, du, OITO if an in ('walk', 'voo') else DUAS if an == 'pose' else QUATRO, an in ('attack', 'hurt'))
    s0 = neutro(sono[0]); s1 = alinha(sono[1], s0); im = np.concatenate([s0, s1], 1); e['sleep'] = (im, [34, 34], pe(im, False))
    return e, FW, FH
def atlas(e, FW, FH, h):
    """mesmo formato do morador montado em paginas.page_reserva"""
    m = {'x': []}; y = 0; ims = []
    for k, k2 in (('walk', 'w'), ('idle', 'i'), ('sleep', 'z'), ('eat', 'x'), ('pose', 'x'), ('hop', 'x'), ('attack', 'ba'), ('hurt', 'hu'), ('voo', 'f')):
        if k not in e: continue
        im, du, p = e[k]; q = [FW, FH, len(du), du, p, y]; y += im.shape[0]; ims.append(im)
        if k2 == 'x': m['x'].append(q)
        else: m[k2] = q
    at = np.zeros((y, max(i.shape[1] for i in ims), 4), np.uint8); y = 0
    for i in ims: at[y:y + i.shape[0], :i.shape[1]] = i; y += i.shape[0]
    b = e['idle'][0][:FH, :FW, 3] > 0; ys, xs = np.where(b); m['ch'] = int(ys.max() - ys.min() + 1); m['lw'] = int(xs.max() - xs.min() + 1); m['k'] = tam_k(h, m['ch']); return Image.fromarray(at), m
if __name__ == '__main__':
    import hashlib
    os.makedirs('img/avulsas', exist_ok=True); L = {}; RES = json.load(open('tools/reserva_avulsas.json'))
    def salva(nome, chave, at, m, extra={}):
        fn = f'img/avulsas/{nome}.png'; at.save(fn, optimize=True); v = hashlib.md5(at.tobytes()).hexdigest()[:6]; L[chave] = {**extra, 'at': [f'{fn}?v={v}', at.width, at.height], **m}
    for nome, cfg in FOLHAS.items():
        e, FW, FH = monta(nome, cfg); at, m = atlas(e, FW, FH, cfg['h']); ex = {}
        if 'nome' in cfg:
            ex = {'nome': cfg['nome'], 'sid': cfg['sid'], 'ret': 'img/avulsas/ret-' + cfg['chave'].replace('/', '-') + '.png'}; x, y = cfg['ret']; y += cfg['y'][0]
            if cfg['sid'] == 'mewtwo':   # parado de frente, para o Hall of Fame e a seção Pokémon (não existe no Showdown)
                G = FRENTE[nome]; bb = Image.fromarray(np.maximum(*G)).getbbox(); fr = [Image.fromarray(q).crop(bb) for q in G]
                fr = [q.resize((q.width * 3, q.height * 3), 0) for q in fr]; fr[0].save('img/avulsas/parado-' + cfg['chave'].replace('/', '-') + '.gif', save_all=True, append_images=fr[1:], duration=[830, 500], loop=0, disposal=2)
            Image.open(SRC + cfg['arq']).convert('RGB').crop((x, y, x + 40, y + 40)).save(ex['ret'], optimize=True)
        salva(nome, cfg['chave'], at, m, ex); print(nome, FW, FH, 'ch', m['ch'], 'k', m['k'])
        if nome in RANCHO:
            r = {}
            for an, (im, du, p) in e.items(): fn = f'img/reserva/a/{nome}-avulsa-{an}.png'; Image.fromarray(im).save(fn, optimize=True); r[an] = [fn, FW, FH, len(du), du, p]
            RES[nome] = r
    for nome, chave, h in (('zebstrika', '523', 1.6), ('mabosstiff', '943', 1.1)):   # as duas primeiras folhas, recortadas em reserva_avulsas.py
        e = {an: (np.array(Image.open(v[0]).convert('RGBA')), v[4], v[5]) for an, v in RES[nome].items()}; v = RES[nome]['walk']; at, m = atlas(e, v[1], v[2], h); salva(nome, chave, at, m)
    json.dump(RES, open('tools/reserva_avulsas.json', 'w'), indent=1)
    # lista de espécies do editor: quem tem folha avulsa passa a ter sprite no rancho (1), e as formas extras entram na lista
    E = json.load(open('especies.json')); K = lambda x: str(x[0]) + ('/' + x[6] if len(x) > 6 and x[6] else '')
    for x in E:
        if K(x) in L: x[5] |= 1
    for c, v in L.items():
        if '/' in c and not any(K(x) == c for x in E):
            d, f = c.split('/'); i = max(j for j, x in enumerate(E) if x[0] == int(d)); b = next(x for x in E if x[0] == int(d)); E.insert(i + 1, [b[0], v['nome'], b[2], b[3], v['sid'], 3, f])
    open('especies.json', 'w').write(json.dumps(E, ensure_ascii=False, separators=(',', ':')))
    json.dump(L, open('avulsas.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(L))
