#!/usr/bin/env python3
"""Torneio do Dojo (Fase 7; conceito aprovado pelo Bruno em 31/12). Só peças prontas, nada desenhado:
- mural: o bulletinboard_1 que já está no Posto; bandeira do punho: "Flag Designs" do Red Rescue Team (tools/fx_src/bandeiras.png) no mastro da corrida (mastro.png);
- quadro da chave: a madeira de "Boards & Wanted Posters" do Explorers of Sky (tools/fx_src/quadro-avisos.png, recorte), espelhada para cobrir o painel; medalha: folha de itens do PMD (itens.png).
Gera a folha do mural e da bandeira em img/reserva/cena, fx/torneio.png (medalha 34x24), fx/chave.webp e torneio.json:
  tipos: tipos de cada morador pelo id (os que entram pelo trainer card já trazem os seus).
Pode rodar de novo, na raiz do repo; rodar depois de remontar o Dojo."""
import json, os, re, hashlib, base64
import numpy as np
from PIL import Image, ImageOps
F = 'tools/reserva.json'; txt = open(F, encoding='utf-8').read(); D = json.loads(txt); C = D['cenas']['dojo']; P = 'img/reserva/cena/'
compacto = '": ' not in txt[:200]
MX, MY = 190, 152   # pé do mural
def fundo(im, cor):   # tira só a cor de fundo ligada à borda
    a = np.array(im.convert('RGBA')); h, w = a.shape[:2]; m = (a[:, :, :3] == cor).all(2); v = np.zeros((h, w), bool)
    st = [(y, x) for y in range(h) for x in range(w) if m[y, x] and (y in (0, h - 1) or x in (0, w - 1))]
    while st:
        y, x = st.pop()
        if v[y, x]: continue
        v[y, x] = True; st += [(q, r) for q, r in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)) if 0 <= q < h and 0 <= r < w and m[q, r] and not v[q, r]]
    a[v] = 0; return Image.fromarray(a)
FL = Image.open('tools/fx_src/bandeiras.png').convert('RGB'); BG = FL.getpixel((0, 0)); MASTRO = Image.open('tools/fx_src/mastro.png').convert('RGBA').crop((7, 3, 13, 66))
for x in (0, 5): MASTRO.putpixel((x, 0), (0, 0, 0, 0))
r = FL.crop((8, 183, 212, 210)); col = (np.array(r) != BG).any(2).any(0); xs = []; s = None
for i, c in enumerate(list(col) + [False]):
    if c and s is None: s = i
    if not c and s is not None: xs.append((s, i)); s = None
xs = [x for x in xs if x[1] - x[0] > 8]; assert len(xs) == 6
QS = [fundo(r.crop((max(0, a - 1), 0, b + 1, 27)), BG) for a, b in xs]
def peca(k, n):
    c = D['cenas'][k]; a, u, v = c['sp'][n]; w, h = D['tam'][n][:2]; return Image.open(P + c['fl'][a][0]).convert('RGBA').crop((u, v, u + w, v + h))
W, H = 39, 63; mural = peca('centro', 'bulletinboard_1'); folha = Image.new('RGBA', (W * 6, H + mural.height))
for i, q in enumerate(QS): folha.alpha_composite(MASTRO, (i * W, 0)); folha.alpha_composite(q, (i * W + 4, 2))
folha.alpha_composite(mural, (0, H))
nome = f'torneio-{hashlib.md5(folha.tobytes()).hexdigest()[:8]}.webp'
for v in os.listdir(P):
    if v.startswith('torneio-'): os.remove(P + v)
folha.save(P + nome, lossless=True, method=6)
C['fl'] = [f for f in C['fl'] if not f[0].startswith('torneio-')] + [[nome, folha.width, folha.height]]; n = len(C['fl']) - 1
C['objs'] = [o for o in C['objs'] if o[0] not in ('mural_dojo', 'bandeira_punho')]
C['sp']['bandeira_punho'] = [n, 0, 0]; D['tam']['bandeira_punho'] = [W, H, 6, 150]; C['objs'].append(['bandeira_punho', MX - 19, MY - 1 - H, MY - 1])
C['sp']['mural_dojo'] = [n, 0, H]; D['tam']['mural_dojo'] = [mural.width, mural.height, 1, 0]; C['objs'].append(['mural_dojo', MX - 22, MY - mural.height, MY])
for o in C['objs']:
    if o[0] == 'crate_water_1': o[1], o[2], o[3] = 183, 253, 275   # a caixa de água dá o lugar ao mural e vai para baixo da trilha
C['torneio'] = {'mural': [MX, MY], 'eu': [360, 154], 'arena': [360, 236], 'lug': [[300, 157, 2], [222, 234, 2], [300, 322, 2], [420, 157, 6], [480, 234, 6], [420, 322, 6]]}
# chão ocupado: o mural (e o que fica escondido atrás dele) e a caixa de água no lugar novo
M = C['m']; b = bytearray(base64.b64decode(M['b']))
for x0, y0, x1, y1 in ((168, 122, 212, 150), (184, 262, 212, 274)):
    for y in range(y0 // M['g'], -(-y1 // M['g'])):
        for x in range(x0 // M['g'], -(-x1 // M['g'])): k = y * M['mw'] + x; b[k >> 3] |= 1 << (7 - (k & 7))
M['b'] = base64.b64encode(bytes(b)).decode()
open(F, 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False, separators=(',', ':') if compacto else (', ', ': ')))
Image.open('tools/fx_src/itens.png').convert('RGB'); med = fundo(Image.open('tools/fx_src/itens.png').convert('RGB').crop((229, 458, 263, 482)), (0, 128, 128)); med.save('img/reserva/fx/torneio.png')
q = Image.open('tools/fx_src/quadro-avisos.png').convert('RGB'); m = ImageOps.mirror(q); t = Image.new('RGB', (486, 363))
for i in range(3):
    for j in range(3): z = m if i % 2 else q; t.paste(ImageOps.flip(z) if j % 2 else z, (i * 162, j * 121))
t.crop((75, 55, 75 + 336, 55 + 254)).save('img/reserva/fx/chave.webp', lossless=True, method=6)
# ---- torneio.json
J = {'tipos': {}}
E = {}
for e in json.load(open('especies.json', encoding='utf-8')): E.setdefault(e[4], e[2])
FORMA = {'aegislash': ['steel', 'ghost'], 'farfetchd-galar': ['fighting'], 'floette-eternal': ['fairy'], 'goodra-hisui': ['steel', 'dragon'], 'lilligant-hisui': ['grass', 'fighting'], 'lycanroc-dusk': ['rock'],
         'ninetales-alola': ['ice', 'fairy'], 'samurott-hisui': ['water', 'dark'], 'zygarde-10': ['dragon', 'ground'], 'meowstic-f': ['psychic'], 'gimmighoul-roaming': ['ghost'], 'porygonz': ['normal'], 'silvally': ['normal']}
h = open('rancho.html', encoding='utf-8').read(); MONS = [m for m in json.loads(re.search(r'id="reserva-dados"[^>]*>(.*?)</script>', h, re.S).group(1))['mons'] if m.get('id')]; J['tipos'] = {}
for m in MONS:
    i = m['id']; k = re.sub(r'-s(-quixote|-elfya)?$', '', i); J['tipos'][i] = FORMA.get(k) or E.get(k); assert J['tipos'][i], i
json.dump(J, open('torneio.json', 'w'), separators=(',', ':')); print(nome, len(J['tipos']))
