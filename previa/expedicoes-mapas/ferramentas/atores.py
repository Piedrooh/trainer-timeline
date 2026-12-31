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
# quem aprende o quê: PokeAPI, por forma. Os que não aprendem estão aqui para mostrar a entrada fechada
for n, rot, ap in (('greninja', 'Greninja', 'dive dig cut'), ('empoleon', 'Empoleon', 'dive dig cut'), ('samurott-hisui', 'Samurott de Hisui', 'dive dig'), ('wyrdeer', 'Wyrdeer', 'dig'),
                   ('garchomp', 'Garchomp', 'dig cut'), ('krookodile', 'Krookodile', 'dig cut'), ('roserade', 'Roserade', 'cut'), ('heracross', 'Heracross', 'dig cut'), ('chesnaught', 'Chesnaught', 'dig cut'), ('lucario', 'Lucario', 'dig')):
    p = W.get(n) or W.get(n + '-s'); im = Image.open(f'{REPO}/{p[0]}'); fw, fh = int(p[1]), int(p[2]); k = K.get(n, {}).get('k', 1.2)
    a = im.convert('RGBA').crop((0, 0, fw, fh)).getbbox(); ator(n, im, fw, fh, [im.width // fw] * 8, k, rotulo=rot, **{q: True for q in ap.split()}, pe=fh - a[3], alt=a[3] - a[1], larg=a[2] - a[0]); print(n, im.size, p[1:4], k)
P = ASSET + '/Particle/'
for n, f, fw in (('mergulho', P + 'Dive.None.png', 56), ('cava', P + 'Dig.None.png', 56), ('folhas', P + 'Grass_Clear.None.png', 48), ('bolha', P + 'Bubble_Pop_Blue.None.png', 24), ('brilho', P + 'Moonlight_Sparkles_2.None.png', 40), ('perola', ASSET + '/Item/Pearl.None.png', 0), ('berco', ASSET + '/Object/Sea_Cradle.None.png', 64)):
    im = Image.open(f).convert('RGBA'); im.save(f'{S}/fx-{n}.png', optimize=True); out['fx'][n] = [fw or im.width, im.height, im.width // (fw or im.width)]
im = Image.open(P + 'Cut.Dir8.png').convert('RGBA').crop((0, 0, 648, 72)); im.save(f'{S}/fx-corte.png', optimize=True); out['fx']['corte'] = [72, 72, 9]
Image.open(R + 'fx/agua.png').convert('RGBA').save(f'{S}/fx-agua.png'); out['fx']['agua'] = [24, 10, 3]
im = Image.open(R + 'fx/baloes.png').convert('RGBA'); im.save(f'{S}/fx-baloes.png'); out['fx']['baloes'] = [16, 16, im.width // 16]
# Onde cada expedição começa: o habitat como o jogo monta, com as mesmas máscaras. "cerca" só limita o preview
from base import peca; from habitat import habitat
MONTE = paleta((1.0, .66, .50))(peca('ped1')); MOITA = peca('cerca_viva'); Bu = Image.open(ASSET + '/Object/Trap_Pitfall_Open.None.png').convert('RGBA')
import numpy as np
q = np.array(Bu); q[q[..., :3].astype(int).sum(2) > 150] = 0; Bu = Image.fromarray(q); corta = lambda im: im.crop(im.getbbox()); pt = lambda i, t, x, y, **k: {'id': i, 'tipo': t, 'x': x, 'y': y, **k}
CASAS = {
    'lago': ([36, 60, 420, 440], {}, [], [pt('chegada', 'chegada', 168, 96), pt('entrada', 'entrada', 100, 236, titulo='Mergulhar'), pt('retorno', 'ponto', 84, 236), pt('bolhas-entrada', 'bolhas', 128, 238, cada=.9)]),
    'vale': ([90, 52, 420, 196], {'monte-barro': corta(MONTE), 'buraco': corta(Bu)}, [{'id': 'entrada', 'peca': 'monte-barro', 'x': 268, 'y': 90, 'esp': 0, 'depois': 'buraco'}], [pt('chegada', 'chegada', 214, 150), pt('entrada', 'entrada', 268, 88, titulo='Cavar'), pt('retorno', 'ponto', 268, 108)]),
    'floresta': ([130, 52, 470, 196], {'cerca_viva': corta(MOITA)}, [{'id': 'entrada', 'peca': 'cerca_viva', 'x': 312, 'y': 64, 'esp': 0, 'caixa': [290, 44, 44, 20]}], [pt('chegada', 'chegada', 404, 66), pt('entrada', 'entrada', 312, 66, titulo='Cortar'), pt('retorno', 'ponto', 312, 80)])}
for k, (cerca, pecas, mud, inter) in CASAS.items():
    im, C = habitat(k); im.save(f'{S}/{k}-chao.webp', lossless=True); sp, x, fl = {}, 0, []
    if pecas:
        F = Image.new('RGBA', (sum(i.width for i in pecas.values()), max(i.height for i in pecas.values())))
        for n, i in pecas.items(): F.paste(i, (x, 0)); sp[n] = [x, 0, i.width, i.height]; x += i.width
        F.save(f'{S}/{k}-pecas.webp', lossless=True, exact=True); fl = [[f'{k}-pecas.webp', F.width, F.height]]
    json.dump({'id': k, 'w': C['w'], 'h': C['h'], 'chao': f'{k}-chao.webp', 'luz': None, 'sp': sp, 'objs': [], 'cortinas': [], 'fl': fl, 'm': {q: C['m'][q] for q in ('g', 'mw', 'mh', 'b', 'a', 'f') if q in C['m']}, 'correntes': [], 'cerca': cerca, 'mudaveis': mud, 'props': {'nome': k.capitalize()}, 'interacoes': inter}, open(f'{S}/{k}.json', 'w'), separators=(',', ':'))
json.dump(out, open(f'{S}/atores.json', 'w'), ensure_ascii=False)
from base import Folha, CHEIO   # rede de luz: tile de água da Deep Limestone Cavern, só os traços claros
import numpy as np
q = Folha('Deep Limestone Cavern').cabe('A', CHEIO).astype(int); g = q.sum(2); a = np.zeros((24, 24, 4), np.uint8); a[..., :3] = q; a[..., 3] = (g > np.percentile(g, 72)) * 255; Image.fromarray(a).save(f'{S}/fx-luz.png', optimize=True)
