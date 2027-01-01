"""Lê os .tmx e escreve world.json (o contrato do sprint) e preview/cena.json (só desenho, para o preview).
Rodar sempre que um mapa for salvo no Tiled. Uso: python3 prototypes/ilha/world/ferramentas/exporta.py [--pranchas]"""
import json, math, os, sys
from collections import deque
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(AQUI + '/..'); TILED = RAIZ + '/tiled'; REPO = os.path.abspath(RAIZ + '/../../..')
T, G, R = 24, 8, 6   # tile, célula de colisão e meio corpo do treinador (o mesmo r do motor das expedições)
ORDEM = ['cais-enseada', 'vila-mares', 'mata-nascente', 'observatorio-mare', 'ruinas-guardiao', 'costa-piscinas', 'farol-interior']
LIVRE, FECHADO, FUNDA, RASA = 0, 1, 2, 3
SO_MARCA = ('bloqueio', 'nivel')

def props(e): return {p.get('name'): int(p.get('value')) if p.get('type') == 'int' else p.get('value') for p in e.findall('properties/property')}
_ts = {}
def tileset(src):
    if src in _ts: return _ts[src]
    X = ET.parse(f'{TILED}/{src}').getroot(); img = X.find('image'); d = {}
    if img is not None:
        A = np.array(Image.open(f'{TILED}/{img.get("source")}').convert('RGBA')); c = int(X.get('columns')); nomes = {int(t.get('id')): t.get('type') for t in X.findall('tile')}
        for i in range(int(X.get('tilecount'))): d[i] = (nomes.get(i), A[i // c * T:i // c * T + T, i % c * T:i % c * T + T])
    else:
        for t in X.findall('tile'):
            im = t.find('image'); rec = [int(t.get(k)) for k in ('x', 'y', 'width', 'height')] if t.get('width') else None; q = Image.open(f'{TILED}/{im.get("source")}').convert('RGBA')
            s = t.find('objectgroup/object'); q = q.crop((rec[0], rec[1], rec[0] + rec[2], rec[1] + rec[3])) if rec else q
            d[int(t.get('id'))] = (t.get('type'), q, [float(s.get(k)) for k in ('x', 'y', 'width', 'height')] if s is not None else None, os.path.relpath(f'{TILED}/{im.get("source")}', REPO), rec or [0, 0, q.width, q.height])
    _ts[src] = d; return d
def le(nome):
    M = ET.parse(f'{TILED}/{nome}.tmx').getroot(); w, h = int(M.get('width')), int(M.get('height')); ts = sorted(((int(t.get('firstgid')), tileset(t.get('source'))) for t in M.findall('tileset')), reverse=True, key=lambda t: t[0])
    def gid(g): n, d = next(t for t in ts if g >= t[0]); return d[g - n]
    cam = {l.get('name'): np.array([int(v) & 0x1fffffff for v in l.find('data').text.replace('\n', '').split(',')]).reshape(h, w) for l in M.findall('layer')}; ob = {}
    for g in M.findall('objectgroup'):
        for o in g.findall('object'):
            q = {'id': o.get('name'), 'tipo': o.get('type'), 'x': round(float(o.get('x'))), 'y': round(float(o.get('y'))), 'w': round(float(o.get('width') or 0)), 'h': round(float(o.get('height') or 0)), 'p': props(o)}
            if o.get('gid'): i = int(o.get('gid')); q['esp'] = i >> 31 & 1; q['peca'] = gid(i & 0x1fffffff)
            ob.setdefault(g.get('name'), []).append(q)
    return {'nome': nome, 'w': w, 'h': h, 'cam': cam, 'ob': ob, 'gid': gid, 'p': props(M)}

def celulas(M):
    """grade de colisão de 8 px. A água segue o desenho do tile (metade da célula); encosta, mata e muro fecham o tile inteiro"""
    k = T // G; H, W = M['h'] * k, M['w'] * k; c = np.zeros((H, W), np.uint8)
    def tiles(n):
        a = M['cam'].get(n)
        if a is not None:
            for y, x in zip(*np.where(a > 0)): yield y * k, x * k, M['gid'](a[y, x])
    def cheia(t): return (t[1][..., 3] > 0).reshape(k, G, k, G).mean((1, 3)) >= .5
    for y, x, t in tiles('mar-raso'): v = c[y:y + k, x:x + k]; v[cheia(t)] = RASA
    for n in ('mar-fundo', 'rio'):
        for y, x, t in tiles(n): v = c[y:y + k, x:x + k]; v[cheia(t)] = FUNDA
    for n in ('encosta', 'queda', 'mata', 'muro', 'bloqueio'):
        for y, x, t in tiles(n): c[y:y + k, x:x + k] = FECHADO
    for n in ('escada', 'ponte'):
        for y, x, t in tiles(n): c[y:y + k, x:x + k] = LIVRE
    for o in M['ob'].get('pecas', []):
        s = o['peca'][2]
        if not s: continue
        x0, y0 = o['x'] - o['w'] / 2 + (o['w'] - s[0] - s[2] if o['esp'] else s[0]), o['y'] - o['h'] + s[1]; reto = s[2] > 60
        for j in range(max(0, int(y0 // G)), min(H, math.ceil((y0 + s[3]) / G))):
            for i in range(max(0, int(x0 // G)), min(W, math.ceil((x0 + s[2]) / G))):
                u, v = ((i + .5) * G - x0 - s[2] / 2) / (s[2] / 2), ((j + .5) * G - y0 - s[3] / 2) / (s[3] / 2)
                if (abs(u) < 1.05 and abs(v) < 1.05) if reto else u * u + v * v < 1.2: c[j, i] = FECHADO
    return c
def caixa(s): x, y, w, h = map(int, s.split(',')); return {'x': x, 'y': y, 'width': w, 'height': h}
def fecha(c, q, v): c[q['y'] // G:(q['y'] + q['height']) // G, q['x'] // G:(q['x'] + q['width']) // G] = v
def cabe(c):
    """onde o corpo cabe: o centro da célula e 6 px para cada lado, como no motor das expedições"""
    l = (c == LIVRE) | (c == RASA); p = np.pad(l, 1); return l & p[1:-1, :-2] & p[1:-1, 2:] & p[:-2, 1:-1]
def enche(l, de):
    v = np.zeros_like(l); f = deque((y // G, x // G) for x, y in de if l[y // G, x // G]); 
    for p in f: v[p] = 1
    while f:
        y, x = f.popleft()
        for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= a < l.shape[0] and 0 <= b < l.shape[1] and l[a, b] and not v[a, b]: v[a, b] = 1; f.append((a, b))
    return v

def mapa(M, todos):
    ent = {o['id']: o for o in M['ob'].get('entradas', [])}; pt = lambda o: {'x': o['x'], 'y': o['y']}; c = celulas(M); atalhos = []
    for o in M['ob'].get('atalhos', []):
        a = {'id': o['id'], 'ability': o['p']['habilidade'], 'kind': {'abre': 'clear', 'liga': 'link'}[o['tipo']], 'optional': True, 'x': o['x'], 'y': o['y'], 'from': pt(ent[o['p']['de']]), 'to': pt(ent[o['p']['ate']])}
        if o['tipo'] == 'abre': a['clears'] = caixa(o['p']['caixa']); fecha(c, a['clears'], FECHADO)
        atalhos.append(a)
    # o que sobra solto, sem ninguém conseguir chegar nem com atalho, vira bloqueio
    c2 = c.copy(); [fecha(c2, a['clears'], LIVRE) for a in atalhos if 'clears' in a]; v = enche(cabe(c2), [(e['x'], e['y']) for e in ent.values()]); p = np.pad(v, 1); perto = v | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, 1:-1] | p[2:, 1:-1]
    solto = ((c == LIVRE) | (c == RASA)) & ~perto; [fecha(solto, a['clears'], False) for a in atalhos if 'clears' in a]; c[solto] = FECHADO
    portas = []
    for o in M['ob'].get('portas', []):
        d = next(e for e in todos[o['p']['para']]['ob']['entradas'] if e['id'] == o['p']['entrada']); q = {'id': o['id'], **pt(o), 'toMapId': o['p']['para'], 'toEntry': pt(d)}
        if o['p'].get('requer'): q['requires'] = o['p']['requer'].split(',')
        portas.append(q)
    nv = [''.join(str(int(M['gid'](g)[0][-1])) for g in l) for l in M['cam']['nivel']]
    return {'id': M['nome'], 'width': M['w'] * T, 'height': M['h'] * T, 'entry': pt(ent['inicio']), 'entities': [{'id': o['id'], 'kind': o['tipo'], **pt(o)} for o in M['ob'].get('entidades', [])], 'doors': portas, 'shortcuts': atalhos,
            'collision': {'type': 'grid', 'cellSize': G, 'cols': c.shape[1], 'rows': c.shape[0], 'grid': [''.join(map(str, l)) for l in c]},
            'terrain': {'tileSize': T, 'levels': nv, 'stairs': [{'id': o['id'], 'x': o['x'], 'y': o['y'], 'width': o['w'], 'height': o['h'], 'low': o['p']['nivel_baixo'], 'high': o['p']['nivel_alto']} for o in M['ob'].get('escadas', [])]}}, int(solto.sum())

def chao(M):
    im = Image.new('RGBA', (M['w'] * T, M['h'] * T))
    for n, a in M['cam'].items():
        if n not in SO_MARCA:
            for y, x in zip(*np.where(a > 0)): im.alpha_composite(Image.fromarray(M['gid'](a[y, x])[1]), (int(x) * T, int(y) * T))
    return im
def foto(M):
    im = chao(M)
    for o in sorted(M['ob'].get('pecas', []), key=lambda o: o['y']):
        q = o['peca'][1]; q = q.transpose(0) if o['esp'] else q; x, y = round(o['x'] - o['w'] / 2), o['y'] - o['h']; cx, cy = max(0, -x), max(0, -y)
        if cx < q.width and cy < q.height and x < im.width and y < im.height: im.alpha_composite(q.crop((cx, cy, q.width, q.height)), (max(0, x), max(0, y)))
    return im
def rle(a):
    o = []; v = None
    for g in a.reshape(-1).tolist():
        if g == v: o[-1][1] += 1
        else: o.append([g, 1]); v = g
    return ','.join(f'{g}*{n}' if n > 1 else str(g) for g, n in o)

def main():
    todos = {n: le(n) for n in ORDEM}; maps = []; cena = {'maps': {}, 'pecas': {}}
    for n in ORDEM:
        M = todos[n]; d, s = mapa(M, todos); maps.append(d); g = np.array([[int(v) for v in l] for l in d['collision']['grid']]); print(f'{n:20} {d["width"]}x{d["height"]}  livre {(g % 3 == 0).mean():.0%}  portas {len(d["doors"])}  entidades {len(d["entities"])}  atalhos {len(d["shortcuts"])}  células soltas fechadas {s}')
        for o in M['ob'].get('pecas', []): cena['pecas'][o['peca'][0]] = [o['peca'][3], o['peca'][4]]
        cena['maps'][n] = {'titulo': M['p']['titulo'], 'w': M['w'], 'h': M['h'], 'cam': {k: rle(v) for k, v in M['cam'].items() if k not in SO_MARCA}, 'objs': [[o['peca'][0], round(o['x'] - o['w'] / 2), o['y'] - o['h'], o['y'], o['esp']] for o in sorted(M['ob'].get('pecas', []), key=lambda o: o['y'])],
                            'corte': [[o['id'], caixa(o['p']['caixa'])] for o in M['ob'].get('atalhos', []) if o['tipo'] == 'abre'], 'rotulos': {o['id']: {k: v for k, v in o['p'].items()} for o in M['ob'].get('entidades', [])}}
    W = {'schemaVersion': 1, 'destinationId': 'ilha-das-mares', 'maps': maps}
    linhas = json.dumps(W, ensure_ascii=False, indent=1); open(RAIZ + '/world.json', 'w').write(linhas + '\n'); json.dump(cena, open(RAIZ + '/preview/cena.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    if '--pranchas' in sys.argv:
        from pranchas import pranchas; pranchas(todos, W)
if __name__ == '__main__': sys.path.insert(0, AQUI); main()
