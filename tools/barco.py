#!/usr/bin/env python3
"""Lancha do Lago (Bruno, 31/12: "A lancha ficou excelente, só tira o efeito de gota de água").
- tools/pixel-boats/motorboat.png: lancha do pacote Pixel Boats do MinZinn (itch.io, CC BY 4.0), 48 ângulos de 7,5 graus, quadro 0 = norte, sentido horário.
- espuma: folha tools/ranger/lunick.gif (4 quadros por direção). Nada aqui é desenhado por código.
Gera img/reserva/barco/{lancha,sentado-piedro,sentado-solana,espuma}.webp (o treinador vai numa camada própria, para o companheiro caber na proa) e, na cena do Lago, o lugar do barco e as ilhotas livres para andar.
Rodar na raiz, depois de montar as cenas (reserva.json)."""
import base64, json, math
import numpy as np, scipy.ndimage as nd
from PIL import Image
CW, CH, SOBE = 64, 72, 8            # célula: a lancha fica 8 px abaixo do topo, para caber a cabeça do treinador
S = Image.open('tools/pixel-boats/motorboat.png').convert('RGB')
F = Image.open('tools/ranger/lunick.gif').convert('RGBA')
LIN = [4, 3, 2, 1, 0, 7, 6, 5]       # N NE E SE S SW W NW -> linha da folha do treinador

def casco(f):
    x, y = 64 * (f % 7), 64 * (f // 7); q = np.array(S.crop((x, y, x + 64, y + 64)).convert('RGBA'))
    q[np.abs(q[..., :3].astype(int) - np.array([228, 166, 114])).sum(-1) < 14] = 0
    lb, n = nd.label(q[..., 3] > 0, np.ones((3, 3))); tam = nd.sum(q[..., 3] > 0, lb, range(1, n + 1))
    q[~np.isin(lb, [i + 1 for i, s in enumerate(tam) if s > 200])] = 0
    return Image.fromarray(q)

def sentado(folha, d, corta=11):
    q = folha.crop((0, LIN[d] * 32, 24, LIN[d] * 32 + 32)); b = q.getbbox(); return q.crop((0, b[1], 24, b[3] - corta))

def folha(gen=None):
    o = Image.new('RGBA', (CW * 8, CH * 6)); fundo = []
    t = gen and Image.open(f'img/reserva/treinador/{gen}.png').convert('RGBA')
    for f in range(48):
        c = Image.new('RGBA', (CW, CH)); b = casco(f); c.alpha_composite(b, (0, SOBE)); bb = c.getbbox(); fundo.append(bb[3] - CH // 2)
        if t:
            r = math.radians(f * 7.5); q = sentado(t, round(f * 7.5 / 45) % 8); cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
            c = Image.new('RGBA', (CW, CH)); c.alpha_composite(q, (int(cx - 12 - math.sin(r) * 2), int(cy + 4 + math.cos(r) - q.height)))
        o.paste(c, (f % 8 * CW, f // 8 * CH))
    return o, fundo

def espuma():
    """4 quadros (linhas) x 8 direções (N NE E SE S SW W NW), células de 48x16"""
    a = np.array(F)[..., :3].astype(int); cy = np.array([0, 240, 248]); lb, n = nd.label(np.abs(a - np.array([255, 0, 255])).sum(-1) >= 10); C = []
    for s in nd.find_objects(lb):
        h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
        if h == 16 and w >= 30 and (np.abs(a[s] - cy).sum(-1) < 30).mean() > .3: C.append((s[0].start, s[1].start, w))
    C.sort(); o = Image.new('RGBA', (48 * 8, 64))
    for i, (ini, vira) in enumerate([(36, 0), (32, 0), (28, 0), (24, 0), (20, 0), (24, 1), (28, 1), (32, 1)]):
        for q in range(4):
            y, x, w = C[ini + q]; e = np.array(F.crop((x, y, x + w, y + 16))); e[np.abs(e[..., :3].astype(int) - cy).sum(-1) < 60] = 0
            l2, n2 = nd.label(e[..., 3] > 0, np.ones((3, 3))); t2 = nd.sum(e[..., 3] > 0, l2, range(1, n2 + 1)); e[np.isin(l2, [k + 1 for k, s in enumerate(t2) if s < 4])] = 0   # pontinhos soltos
            e = Image.fromarray(e); e = e.transpose(0) if vira else e; o.alpha_composite(e, (i * 48 + 24 - w // 2, q * 16))
    return o

def bits(m, k): return np.unpackbits(np.frombuffer(base64.b64decode(m[k]), np.uint8))[:m['mw'] * m['mh']].reshape(m['mh'], m['mw']) > 0

def ilhotas(c):
    """a grama das ilhotas fica livre; só o pé das árvores e as pedras seguram"""
    m = c['m']; g = m['g']; B, A = bits(m, 'b'), bits(m, 'a'); H, W = m['mh'] * g, m['mw'] * g; lb, n = nd.label(~A); solto = np.zeros(A.shape, bool)
    for i, s in enumerate(nd.find_objects(lb)):
        if s[0].start > 0 and s[1].start > 0 and s[0].stop < m['mh'] and s[1].stop < m['mw'] and (lb[s] == i + 1).sum() > 60: solto |= lb == i + 1
    pe = np.zeros((H, W), bool); D = json.load(open('tools/reserva.json')); fl = [Image.open('img/reserva/cena/' + f[0]).convert('RGBA') for f in c['fl']]
    for o in c['objs']:
        n = o[0]
        if not n.startswith(('arv', 'rocha', 'pedra')): continue
        f, sx, sy = c['sp'][n]; w, h = D['tam'][n][:2]; a = np.array(fl[f].crop((sx, sy, sx + w, sy + h)).getchannel('A')) > 40
        if n.startswith('arv'): a[:h - 14] = 0; a[:, :w // 2 - 13] = 0; a[:, w // 2 + 13:] = 0
        else: a[:h // 3] = 0
        x, y = o[1], o[2]
        if x < 0 or y < 0 or x + w > W or y + h > H: continue
        pe[y:y + h, x:x + w] |= a
    pc = pe.reshape(m['mh'], g, m['mw'], g).mean((1, 3)) > .25; N = B.copy(); N[solto] = pc[solto]; print('ilhotas: livres', int((B & ~N).sum()), 'presas', int((N & solto).sum()))
    m['b'] = base64.b64encode(np.packbits(N.ravel()).tobytes()).decode()

if __name__ == '__main__':
    kw = dict(lossless=True, quality=100, method=6)
    for g in (None, 'piedro', 'solana'): o, fundo = folha(g); o.save(f"img/reserva/barco/{'sentado-' + g if g else 'lancha'}.webp", 'WEBP', **kw)
    espuma().save('img/reserva/barco/espuma.webp', 'WEBP', **kw)
    d = json.load(open('tools/reserva.json')); c = d['cenas']['lago']; ilhotas(c); c['barco'] = {'x': 1218, 'y': 212, 'f': 0, 'b': fundo}
    json.dump(d, open('tools/reserva.json', 'w'), separators=(',', ':'), ensure_ascii=False)
