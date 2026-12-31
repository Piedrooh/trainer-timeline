"""Oficina dos mapas de expedição: terreno com encaixe automático, peças prontas do rancho e escrita em TMX (Tiled).
Nada é desenhado aqui: o terreno sai das folhas de Mystery Dungeon do projeto, e as peças saem do próprio rancho.
A única conta sobre a imagem é a troca de paleta (cor por cor), a mesma ideia das paletas do jogo original."""
import os, sys, json, math, random
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pmd import Folha, norm
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
ASSET = os.environ.get('RAWASSET', '')
T = 24
CHEIO = (1,) * 9

def paleta(mul=(1, 1, 1), soma=(0, 0, 0), sat=1.0):
    def f(im):
        a = np.array(im.convert('RGBA')).astype(float); c = a[..., :3]; g = c.mean(2, keepdims=True)
        a[..., :3] = np.clip((g + (c - g) * sat) * np.array(mul) + np.array(soma), 0, 255)
        return Image.fromarray(a.astype(np.uint8))
    return f
IGUAL = paleta()

# ---------- máscaras (em células de 24 px) ----------
class Desenho:
    def __init__(s, w, h, seed=1):
        s.w, s.h, s.r = w, h, random.Random(seed); s.chao = np.zeros((h, w), bool)
    def sala(s, cx, cy, rx, ry, onda=.16, m=None):
        m = s.chao if m is None else m; f = [s.r.random() * 6.28 for _ in range(3)]
        for y in range(s.h):
            for x in range(s.w):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry; a = math.atan2(dy, dx)
                k = 1 + onda * (math.sin(2 * a + f[0]) * .5 + math.sin(3 * a + f[1]) * .6 + math.sin(5 * a + f[2]) * .35)
                if dx * dx + dy * dy < k * k: m[y, x] = 1
    def trilha(s, pts, larg, m=None):
        m = s.chao if m is None else m
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            n = int(math.hypot(bx - ax, by - ay) * 4) + 1
            for i in range(n + 1):
                px, py = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
                for y in range(s.h):
                    if abs(y + .5 - py) > larg: continue
                    for x in range(s.w):
                        if (x + .5 - px) ** 2 + (y + .5 - py) ** 2 < (larg / 2) ** 2: m[y, x] = 1
    def firma(s, borda=2):
        """parede nunca com 1 célula de espessura, chão nunca com menos de 2, borda sempre fechada"""
        c = s.chao; c[:borda] = c[-borda:] = 0; c[:, :borda] = c[:, -borda:] = 0
        for _ in range(6):
            q = c.copy()
            for y in range(1, s.h - 1):
                for x in range(1, s.w - 1):
                    if not c[y, x] and ((c[y - 1, x] and c[y + 1, x]) or (c[y, x - 1] and c[y, x + 1])): q[y, x] = 1
                    if c[y, x] and sum((c[y - 1, x], c[y + 1, x], c[y, x - 1], c[y, x + 1])) <= 1: q[y, x] = 0
            q[:borda] = q[-borda:] = 0; q[:, :borda] = q[:, -borda:] = 0
            if (q == c).all(): break
            c[:] = q

# ---------- atlas de terreno ----------
class Terreno:
    """vários terrenos num atlas só; cada um com os 47 encaixes, as variações e um wangset para pintar no Tiled"""
    def __init__(s): s.tiles = []; s.id = {}; s.sets = {}
    def poe(s, nome, folha, k, pal=IGUAL, alts='', recorte=None, chave=None):
        f = Folha(folha); s.sets[nome] = {'folha': folha, 'tiles': {}}
        cg = {tuple(c) for l in f.t[chave].values() for q in l for c in q.reshape(-1, 3)} if chave else None
        def solta(im):   # tira o chão da folha de trás da peça (capim com as pontas soltas)
            if not cg: return im
            a = np.array(im.convert('RGBA')); a[[[tuple(p[:3]) in cg for p in l] for l in a]] = 0; a[a[..., 2].astype(int) > a[..., 1].astype(int) + 8] = 0; return Image.fromarray(a)
        for m in sorted(f.t['W']):
            q = f.cabe(k, m)
            im = Image.fromarray(q).convert('RGBA')
            if recorte:   # textura com a margem da própria água da folha
                a = np.array(im); cor = {tuple(c) for c in f.cabe('A', CHEIO).reshape(-1, 3)}
                b = f.cabe('A', m); al = np.array([[tuple(p) in cor for p in l] for l in b])
                if m == CHEIO: al[:] = 1
                from scipy import ndimage as nd
                al = nd.binary_closing(np.pad(al, 2, mode='edge'), iterations=1)[2:-2, 2:-2] | al
                a[..., :3] = f.cabe('G', CHEIO); a[..., 3] = al * 255; im = Image.fromarray(a)
            s._add(nome, m, 0, pal(solta(im)))
            n = 1
            for c in alts:
                for q in f.t.get(c, {}).get(m, []): s._add(nome, m, n, pal(solta(Image.fromarray(q)))); n += 1
        return s
    def _add(s, nome, m, n, im): s.id[(nome, m, n)] = len(s.tiles); s.sets[nome]['tiles'][len(s.tiles)] = (m, n); s.tiles.append(im)
    def pega(s, nome, m, r, p):
        alt = [n for n in range(1, 40) if (nome, m, n) in s.id]
        return s.id[(nome, m, r.choice(alt) if alt and r.random() < p else 0)]
    COL = 16
    def salva(s, pasta, nome):
        lin = -(-len(s.tiles) // s.COL); o = Image.new('RGBA', (s.COL * T, lin * T))
        for i, q in enumerate(s.tiles): o.paste(q, (i % s.COL * T, i // s.COL * T))
        o.save(f'{pasta}/{nome}.png', optimize=True)
        L = ['<?xml version="1.0" encoding="UTF-8"?>', f'<tileset version="1.10" tiledversion="1.11.0" name="{nome}" tilewidth="{T}" tileheight="{T}" tilecount="{len(s.tiles)}" columns="{s.COL}">',
             f' <image source="{nome}.png" width="{o.width}" height="{o.height}"/>', ' <wangsets>']
        cores = ['#c0392b', '#27ae60', '#2980b9', '#f1c40f', '#8e44ad', '#e67e22', '#16a085', '#d35400']
        for j, (k, v) in enumerate(s.sets.items()):
            c = next(iter(i for i, (m, n) in v['tiles'].items() if m == CHEIO))
            L += [f'  <wangset name="{k}" type="mixed" tile="{c}">', f'   <wangcolor name="{k}" color="{cores[j % 8]}" tile="{c}" probability="1"/>']
            for i, (m, n) in v['tiles'].items():
                if n == 0: L.append(f'   <wangtile tileid="{i}" wangid="{",".join(str(m[q]) for q in (1, 2, 5, 8, 7, 6, 3, 0))}"/>')
            L.append('  </wangset>')
        L += [' </wangsets>', '</tileset>']; open(f'{pasta}/{nome}.tsx', 'w').write('\n'.join(L) + '\n')

def encaixe(M, x, y):
    h, w = M.shape
    return norm([M[min(max(y + j, 0), h - 1), min(max(x + i, 0), w - 1)] for j in (-1, 0, 1) for i in (-1, 0, 1)])
def camada(ter, nome, M, r, p=.1, viz=None):
    """viz: máscara usada só para o encaixe (ex.: a corrente encosta na parede sem margem)"""
    V = M if viz is None else viz; h, w = M.shape
    return [[ter.pega(nome, encaixe(V, x, y), r, p) + 1 if M[y, x] else 0 for x in range(w)] for y in range(h)]

# ---------- peças ----------
_SP = {}
def peca(n):
    """peça pronta do próprio rancho, recortada da folha que o jogo já usa"""
    if not _SP:
        j = json.load(open(REPO + '/tools/reserva.json'))
        for C in j['cenas'].values():
            for k, (f, x, y) in C['sp'].items(): _SP.setdefault(k, (REPO + '/img/reserva/cena/' + C['fl'][f][0], (x, y, x + j['tam'][k][0], y + j['tam'][k][1])))
    q, r = _SP[n]; return Image.open(q).convert('RGBA').crop(r)
class Pecas:
    """coleção de imagens do Tiled. solido = (largura, altura) da base que bloqueia, em pixels; 0 = dá para passar"""
    def __init__(s): s.l = {}
    def poe(s, nome, im, solido=None):
        b = im.getbbox(); s.l[nome] = (im.crop(b), solido or (0, 0)); return nome
    def salva(s, pasta, arq, prim=1):
        os.makedirs(f'{pasta}/pecas', exist_ok=True); W = max(i.width for i, _ in s.l.values()); H = max(i.height for i, _ in s.l.values())
        L = ['<?xml version="1.0" encoding="UTF-8"?>', f'<tileset version="1.10" tiledversion="1.11.0" name="{arq}" tilewidth="{W}" tileheight="{H}" tilecount="{len(s.l)}" columns="0" objectalignment="bottom">', ' <grid orientation="orthogonal" width="1" height="1"/>']
        for i, (n, (im, sol)) in enumerate(s.l.items()):
            im.save(f'{pasta}/pecas/{n}.png', optimize=True)
            L += [f' <tile id="{i}" type="{n}">', f'  <image source="pecas/{n}.png" width="{im.width}" height="{im.height}"/>']
            if sol[0]: L += ['  <objectgroup draworder="index">', f'   <object id="1" x="{(im.width - sol[0]) / 2:g}" y="{im.height - sol[1]:g}" width="{sol[0]:g}" height="{sol[1]:g}"/>', '  </objectgroup>']
            L.append(' </tile>')
        L.append('</tileset>'); open(f'{pasta}/{arq}.tsx', 'w').write('\n'.join(L) + '\n')

def props(d):
    if not d: return ''
    o = '<properties>'
    for k, v in d.items():
        t = ' type="bool"' if isinstance(v, bool) else ' type="float"' if isinstance(v, float) else ' type="int"' if isinstance(v, int) else ''
        v = str(v).lower() if isinstance(v, bool) else str(v); v = v.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;'); o += f'<property name="{k}"{t} value="{v}"/>'
    return o + '</properties>'
class Mapa:
    def __init__(s, w, h, ter, pec, tn, pn): s.w, s.h, s.ter, s.pec, s.tn, s.pn = w, h, ter, pec, tn, pn; s.tl = []; s.gr = {}; s.pr = {}
    def tiles(s, nome, d): s.tl.append((nome, d))
    def ob(s, grupo, **k): s.gr.setdefault(grupo, []).append(k)
    def salva(s, arq):
        n0 = len(s.ter.tiles) + 1; ids = {k: n0 + i for i, k in enumerate(s.pec.l)}; oid = 1; lid = 1
        nob = sum(len(v) for v in s.gr.values())
        L = ['<?xml version="1.0" encoding="UTF-8"?>', f'<map version="1.10" tiledversion="1.11.0" orientation="orthogonal" renderorder="right-down" width="{s.w}" height="{s.h}" tilewidth="{T}" tileheight="{T}" infinite="0" nextlayerid="{len(s.tl) + len(s.gr) + 1}" nextobjectid="{nob + 1}">',
             ' ' + props(s.pr), f' <tileset firstgid="1" source="{s.tn}.tsx"/>', f' <tileset firstgid="{n0}" source="{s.pn}.tsx"/>']
        for nome, d in s.tl:
            L += [f' <layer id="{lid}" name="{nome}" width="{s.w}" height="{s.h}">', '  <data encoding="csv">', ',\n'.join(','.join(map(str, l)) for l in d), '</data>', ' </layer>']; lid += 1
        for g, l in s.gr.items():
            L.append(f' <objectgroup id="{lid}" name="{g}"{" draworder=" + chr(34) + "topdown" + chr(34)}>'); lid += 1
            for o in l:
                p = props(o.get('props')); nm = f' name="{o["nome"]}"' if o.get('nome') else ''; tp = f' type="{o["tipo"]}"' if o.get('tipo') else ''
                if 'peca' in o:
                    im = s.pec.l[o['peca']][0]; gid = ids[o['peca']] | (0x80000000 if o.get('esp') else 0)
                    L.append(f'  <object id="{oid}"{nm}{tp} gid="{gid}" x="{o["x"]:g}" y="{o["y"]:g}" width="{im.width}" height="{im.height}">{p}</object>')
                elif 'pts' in o:
                    x, y = o['pts'][0]; L.append(f'  <object id="{oid}"{nm}{tp} x="{x:g}" y="{y:g}">{p}<polyline points="{" ".join(f"{a - x:g},{b - y:g}" for a, b in o["pts"])}"/></object>')
                elif 'rx' in o: L.append(f'  <object id="{oid}"{nm}{tp} x="{o["x"] - o["rx"]:g}" y="{o["y"] - o["ry"]:g}" width="{2 * o["rx"]:g}" height="{2 * o["ry"]:g}">{p}<ellipse/></object>')
                elif 'lw' in o: L.append(f'  <object id="{oid}"{nm}{tp} x="{o["x"]:g}" y="{o["y"]:g}" width="{o["lw"]:g}" height="{o["lh"]:g}">{p}</object>')
                else: L.append(f'  <object id="{oid}"{nm}{tp} x="{o["x"]:g}" y="{o["y"]:g}">{p}<point/></object>')
                oid += 1
            L.append(' </objectgroup>')
        L.append('</map>'); open(arq, 'w').write('\n'.join(L) + '\n')

def espalha(D, livre, nomes, n, dmin, r, usados, junto=None, perto=1.6):
    """pontos (em px) dentro de livre, sem encostar nos usados. junto: máscara de parede, para ficar na beirada"""
    out = []; ys, xs = np.where(livre); t = 0
    while len(out) < n and t < n * 60 and len(ys):
        t += 1; i = r.randrange(len(ys)); x, y = (xs[i] + r.random()) * T, (ys[i] + r.random()) * T
        if any(not livre[min(max(int((y + b) // T), 0), livre.shape[0] - 1), min(max(int((x + a) // T), 0), livre.shape[1] - 1)] for a, b in ((-9, 0), (9, 0), (0, -9), (0, 3))): continue
        if junto is not None:
            X, Y = int(x // T), int(y // T); k = int(math.ceil(perto)); v = junto[max(0, Y - k):Y + k + 1, max(0, X - k):X + k + 1]
            if not v.any(): continue
        if any((x - a) ** 2 + (y - b) ** 2 < (dmin + d) ** 2 for a, b, d in usados): continue
        usados.append((x, y, 0)); out.append((r.choice(nomes), round(x), round(y)))
    return out
