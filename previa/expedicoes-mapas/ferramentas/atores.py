"""Junta o que o preview usa e já existe no rancho: treinador, companheiros, efeitos, balões e a ponta do deque do Lago."""
import sys, os, json, base64
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import REPO, ASSET, paleta
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/dados'; A = paleta((1.0, 1.12, 1.2), (6, 12, 18), 1.12); out = {'atores': {}, 'fx': {}}
R = REPO + '/img/reserva/'; W = {os.path.basename(w.split('|')[0])[:-4]: w.split('|') for w in json.load(open(REPO + '/img/pmd/pmd.json'))['walk']}; K = json.load(open(REPO + '/tools/reserva_tamanhos.json'))
def ator(nome, im, fw, fh, n, k, **x):
    im = im.convert('RGBA'); im.save(f'{S}/ator-{nome}.png', optimize=True); A(im).save(f'{S}/ator-{nome}-agua.png', optimize=True); out['atores'][nome] = {'fw': fw, 'fh': fh, 'n': n, 'k': k, **x}
ator('piedro', Image.open(R + 'treinador/piedro.png'), 24, 32, [q for q in json.load(open(REPO + '/tools/reserva_treinador.json'))['piedro']], 1, eu=1)
for n, rot, dive in (('greninja', 'Greninja', 1), ('empoleon', 'Empoleon', 1), ('samurott-hisui', 'Samurott de Hisui', 1), ('wyrdeer', 'Wyrdeer', 0)):
    p = W.get(n) or W.get(n + '-s'); im = Image.open(f'{REPO}/{p[0]}'); fw, fh = int(p[1]), int(p[2]); k = K.get(n, {}).get('k', 1.2)
    a = im.convert('RGBA').crop((0, 0, fw, fh)).getbbox(); ator(n, im, fw, fh, [im.width // fw] * 8, k, rotulo=rot, dive=bool(dive), pe=fh - a[3], alt=a[3] - a[1], larg=a[2] - a[0]); print(n, im.size, p[1:4], k)
P = ASSET + '/Particle/'
for n, f, fw in (('mergulho', P + 'Dive.None.png', 56), ('bolha', P + 'Bubble_Pop_Blue.None.png', 24), ('brilho', P + 'Moonlight_Sparkles_2.None.png', 40), ('perola', ASSET + '/Item/Pearl.None.png', 0), ('berco', ASSET + '/Object/Sea_Cradle.None.png', 64)):
    im = Image.open(f).convert('RGBA'); im.save(f'{S}/fx-{n}.png', optimize=True); out['fx'][n] = [fw or im.width, im.height, im.width // (fw or im.width)]
Image.open(R + 'fx/agua.png').convert('RGBA').save(f'{S}/fx-agua.png'); out['fx']['agua'] = [24, 10, 3]
im = Image.open(R + 'fx/baloes.png').convert('RGBA'); im.save(f'{S}/fx-baloes.png'); out['fx']['baloes'] = [16, 16, im.width // 16]
# Lago: a ponta do deque, com o cenário já montado e as mesmas máscaras do jogo. Entrada e retorno são os do catálogo da aba (duet/expeditions-concept)
D = json.load(open(REPO + '/tools/reserva.json')); C = D['cenas']['lago']; B = R + 'cena/'; im = Image.open(B + C['chao']).convert('RGBA'); fl = [Image.open(B + f[0]).convert('RGBA') for f in C['fl']]
for n, x, y, z in sorted(C['objs'], key=lambda o: o[3]):
    f, sx, sy = C['sp'][n]; t = D['tam'][n]; cx, cy = max(0, -x), max(0, -y)
    if x < im.width and y < im.height and x + t[0] > 0 and y + t[1] > 0: im.alpha_composite(fl[f].crop((sx + cx, sy + cy, sx + t[0], sy + t[1])), (max(0, x), max(0, y)))
im.convert('RGB').save(f'{S}/lago-chao.webp', lossless=True)
json.dump({'id': 'lago', 'w': C['w'], 'h': C['h'], 'chao': 'lago-chao.webp', 'luz': None, 'sp': {}, 'objs': [], 'cortinas': [], 'fl': [], 'm': {k: C['m'][k] for k in ('g', 'mw', 'mh', 'b', 'a', 'f')}, 'correntes': [], 'cerca': [1120, 72, 1236, 246], 'props': {'nome': 'Lago'},
    'interacoes': [{'id': 'chegada', 'tipo': 'chegada', 'x': 1176, 'y': 120}, {'id': 'entrada-gruta', 'tipo': 'entrada', 'x': 1176, 'y': 238, 'titulo': 'Mergulhar'}, {'id': 'retorno', 'tipo': 'ponto', 'x': 1176, 'y': 200}, {'id': 'bolhas-entrada', 'tipo': 'bolhas', 'x': 1176, 'y': 266, 'cada': .9}]}, open(f'{S}/lago.json', 'w'), separators=(',', ':'))
json.dump(out, open(f'{S}/atores.json', 'w'), ensure_ascii=False)
from base import Folha, CHEIO   # rede de luz: tile de água da Deep Limestone Cavern, só os traços claros
import numpy as np
q = Folha('Deep Limestone Cavern').cabe('A', CHEIO).astype(int); g = q.sum(2); a = np.zeros((24, 24, 4), np.uint8); a[..., :3] = q; a[..., 3] = (g > np.percentile(g, 72)) * 255; Image.fromarray(a).save(f'{S}/fx-luz.png', optimize=True)
