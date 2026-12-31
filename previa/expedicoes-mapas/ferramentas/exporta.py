"""TMX -> dados que o JavaScript do rancho entende: chão em webp, folha de peças, máscara de colisão de 4 px (a mesma
de tools/reserva.json, em m.b), correntes, pontos de interação e mapa de luz. Uso: python3 exporta.py mapa.tmx pasta_saida"""
import sys, os, json, base64, math, hashlib
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
G = 4
def val(p): 
    v = p.get('value'); t = p.get('type')
    return v == 'true' if t == 'bool' else int(v) if t == 'int' else float(v) if t == 'float' else v
def props(e): return {p.get('name'): val(p) for p in e.findall('properties/property')}
def le(tmx):
    d = os.path.dirname(os.path.abspath(tmx)); R = ET.parse(tmx).getroot(); W, H, T = int(R.get('width')), int(R.get('height')), int(R.get('tilewidth'))
    gid = {}
    for ts in R.findall('tileset'):
        n0 = int(ts.get('firstgid')); X = ET.parse(f"{d}/{ts.get('source')}").getroot(); img = X.find('image')
        if img is not None:
            im = Image.open(f"{d}/{img.get('source')}").convert('RGBA'); c = int(X.get('columns'))
            for i in range(int(X.get('tilecount'))): gid[n0 + i] = ('t', im.crop((i % c * T, i // c * T, i % c * T + T, i // c * T + T)))
        else:
            for t in X.findall('tile'):
                s = t.find('objectgroup/object'); q = Image.open(f"{d}/{t.find('image').get('source')}").convert('RGBA')
                gid[n0 + int(t.get('id'))] = (t.get('type'), q, [float(s.get(k)) for k in ('x', 'y', 'width', 'height')] if s is not None else None)
    return R, W, H, T, gid
def exporta(tmx, saida, verbose=True):
    R, W, H, T, gid = le(tmx); os.makedirs(saida, exist_ok=True); nome = os.path.splitext(os.path.basename(tmx))[0]; pw, ph = W * T, H * T
    chao = Image.new('RGBA', (pw, ph)); mw, mh = pw // G, ph // G; b = np.zeros((mh, mw), bool); ag = np.zeros((mh, mw), bool); co = np.zeros((mh, mw), bool); vazio = np.ones((H, W), bool); cob = []
    for l in R.findall('layer'):
        d = [[int(v) & 0x1fffffff for v in x.strip().strip(',').split(',')] for x in l.find('data').text.strip().split('\n')]; pr = props(l)
        if l.get('name').startswith('cobertura '):   # rocha que some quando se atravessa a fenda
            im = Image.new('RGBA', (pw, ph)); cs = []
            for y, lin in enumerate(d):
                for x, g in enumerate(lin):
                    if g: im.alpha_composite(gid[g][1], (x * T, y * T)); cs.append((x, y))
            bb = im.getbbox(); cob.append((l.get('name')[10:], im.crop(bb), bb, cs)); continue
        if l.get('name') == 'bloqueio':   # só colisão, não aparece
            for y, lin in enumerate(d):
                for x, g in enumerate(lin):
                    if g: b[y * T // G:(y + 1) * T // G, x * T // G:(x + 1) * T // G] = 1
            continue
        for y, lin in enumerate(d):
            for x, g in enumerate(lin):
                if not g: continue
                vazio[y, x] = 0; chao.alpha_composite(gid[g][1], (x * T, y * T))
                if l.get('name') in ('parede', 'fechado'): b[y * T // G:(y + 1) * T // G, x * T // G:(x + 1) * T // G] = 1
                if l.get('name') == 'corrente': co[y * T // G:(y + 1) * T // G, x * T // G:(x + 1) * T // G] = 1
                if l.get('name') == 'agua': ag[y * T // G:(y + 1) * T // G, x * T // G:(x + 1) * T // G] = 1
    assert not vazio.any(), f'{nome}: {vazio.sum()} células sem nenhum tile'
    objs = {'pecas': [], 'cortinas': []}; mud = []; usa = {}; cor = []; inter = []; luz = []
    for g in R.findall('objectgroup'):
        gn = g.get('name')
        for o in g.findall('object'):
            x, y = float(o.get('x')), float(o.get('y')); p = props(o); w, h = float(o.get('width') or 0), float(o.get('height') or 0)
            if o.get('gid'):
                i = int(o.get('gid')); esp = i >> 31 & 1; i &= 0x1fffffff; n, im, sol = gid[i]; usa[n] = im
                if gn == 'mudaveis':   # some ou vira outra peça quando o companheiro usa o golpe
                    q = {'id': o.get('name'), 'peca': n, 'x': round(x), 'y': round(y), 'esp': esp, **p}
                    if 'caixa' in p: q['caixa'] = [round(float(v)) for v in p['caixa'].split(',')]
                    if p.get('depois'): usa.setdefault(p['depois'], next(t[1] for t in gid.values() if t[0] == p['depois']))
                    mud.append(q); continue
                objs[gn].append([n, round(x - w / 2), round(y - h), round(y), esp] + ([p['cortina']] if 'cortina' in p else []))
                if sol:
                    sx = w - sol[0] - sol[2] if esp else sol[0]; X0, Y0 = x - w / 2 + sx, y - h + sol[1]
                    for my in range(max(0, int(Y0 // G)), min(mh, math.ceil((Y0 + sol[3]) / G))):
                        for mx in range(max(0, int(X0 // G)), min(mw, math.ceil((X0 + sol[2]) / G))):
                            u, v = ((mx + .5) * G - X0 - sol[2] / 2) / (sol[2] / 2), ((my + .5) * G - Y0 - sol[3] / 2) / (sol[3] / 2)
                            if u * u + v * v < 1.15: b[my, mx] = 1
            elif gn == 'correntes':
                cor.append({'id': o.get('name'), 'pts': [[x + float(a), y + float(c)] for a, c in (q.split(',') for q in o.find('polyline').get('points').split())], **p})
            elif gn == 'luz': luz.append((x + w / 2, y + h / 2, w / 2, h / 2, p.get('forca', 1.0)))
            elif gn == 'interacoes': inter.append({'id': o.get('name'), 'tipo': o.get('type'), 'x': round(x), 'y': round(y), **p})
    pr = props(R)
    # folha de peças em prateleiras
    A = sorted(usa.items(), key=lambda t: -t[1].height); x = y = h = 0; sp = {}; LW = max(256, max(i.width for _, i in A))
    for n, im in A:
        if x + im.width > LW: x = 0; y += h; h = 0
        sp[n] = [x, y, im.width, im.height]; x += im.width; h = max(h, im.height)
    F = Image.new('RGBA', (LW, y + h))
    for n, im in A: F.paste(im, tuple(sp[n][:2]))
    # luz: penumbra do fundo com clareiras macias, em 1/8 do tamanho
    amb = [int(pr.get('luz_ambiente', '#ffffff')[i:i + 2], 16) for i in (1, 3, 5)]; Y, X = np.mgrid[0:ph // 8, 0:pw // 8]; k = np.zeros(X.shape)
    for lx, ly, rx, ry, f in luz: k = 1 - (1 - k) * (1 - np.clip(f, 0, 1) * np.clip(1.25 - 1.25 * np.sqrt(((X * 8 + 4 - lx) / rx) ** 2 + ((Y * 8 + 4 - ly) / ry) ** 2), 0, 1) ** 1.3)
    L = np.stack([a + (255 - a) * k for a in amb], 2).astype(np.uint8)
    def grava(im, suf, **kw):
        im.save(f'{saida}/{nome}-{suf}', **kw); return f'{nome}-{suf}'
    pack = lambda m: base64.b64encode(np.packbits(m.reshape(-1)).tobytes()).decode()
    m = {'g': G, 'mw': mw, 'mh': mh, 'b': pack(b)}
    if ag.any(): b |= ag; m['b'] = pack(b); m['a'] = pack(ag)
    if co.any(): m['c'] = pack(co & ~b)
    out = {'id': nome, 'w': pw, 'h': ph, 'chao': grava(chao.convert('RGB'), 'chao.webp', lossless=True, quality=90), 'fl': [[grava(F, 'pecas.webp', lossless=True, exact=True), F.width, F.height]],
           'luz': grava(Image.fromarray(L), 'luz.png', optimize=True), 'sp': sp, 'objs': sorted(objs['pecas'], key=lambda o: o[3]), 'cortinas': objs['cortinas'], 'm': m, 'correntes': cor, 'interacoes': inter, 'mudaveis': mud, 'props': pr}
    out['coberturas'] = [{'id': k, 'img': grava(im.convert('RGBA'), f'cobertura-{k}.webp', lossless=True), 'x': bb[0], 'y': bb[1], 'w': im.width, 'h': im.height, 'cel': [[x, y] for x, y in cs if not b[y * T // G + 3, x * T // G + 3]]} for k, im, bb, cs in cob]
    json.dump(out, open(f'{saida}/{nome}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    if verbose: print(nome, (pw, ph), 'peças', len(objs['pecas']), 'correntes', len(cor), 'livre %d%%' % (100 - b.mean() * 100))
    return out, chao, F, L, b
def foto(tmx, saida, colisao=False, luz=True, coberto=False):
    from PIL import ImageDraw
    o, chao, F, L, b = exporta(tmx, saida); im = chao.copy()
    for i, (n, x, y, z, e, *c) in enumerate(o['objs'] + o['cortinas']):
        if i == len(o['objs']) and coberto:
            for q in o['coberturas']: im.alpha_composite(Image.open(f"{saida}/{q['img']}").convert('RGBA'), (q['x'], q['y']))
        sx, sy, w, h = o['sp'][n]; q = F.crop((sx, sy, sx + w, sy + h)); q = q.transpose(0) if e else q
        cx, cy = max(0, -x), max(0, -y); im.alpha_composite(q.crop((cx, cy, w, h)), (max(0, x), max(0, y))) if x < im.width and y < im.height else None
    for q in sorted(o['mudaveis'], key=lambda q: q['y']):
        sx, sy, w, h = o['sp'][q['peca']]; x, y = round(q['x'] - w / 2), q['y'] - h
        if x >= 0 and y >= 0: k = F.crop((sx, sy, sx + w, sy + h)); im.alpha_composite(k.transpose(0) if q['esp'] else k, (x, y))
    if luz: im = Image.fromarray((np.array(im.convert('RGB')).astype(float) * np.array(Image.fromarray(L).resize(im.size, 1)) / 255).astype(np.uint8)).convert('RGBA')
    if colisao:
        k = np.array(Image.fromarray(b.astype(np.uint8) * 90).resize(im.size, 0)); r = Image.new('RGBA', im.size, (255, 0, 0, 0)); r.putalpha(Image.fromarray(k)); im.alpha_composite(r); d = ImageDraw.Draw(im)
        for c in o['correntes']: d.line([tuple(p) for p in c['pts']], fill='white', width=3); d.ellipse([c['pts'][-1][0] - 6, c['pts'][-1][1] - 6, c['pts'][-1][0] + 6, c['pts'][-1][1] + 6], fill='white')
        for i in o['interacoes']: d.ellipse([i['x'] - 5, i['y'] - 5, i['x'] + 5, i['y'] + 5], fill='yellow'); d.text((i['x'] + 7, i['y'] - 6), i['id'], fill='yellow')
    return im.convert('RGB'), o
if __name__ == '__main__': exporta(sys.argv[1], sys.argv[2])
