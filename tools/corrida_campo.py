#!/usr/bin/env python3
"""Pista da corrida curta do Campo (Fase 5; conceito aprovado pelo Bruno em 31/12). Só peças prontas, nada desenhado:
- bandeiras (Poké Bola na largada, quadriculada na chegada): "Flag Designs" do Red Rescue Team (tools/fx_src/bandeiras.png, sem crédito exigido); mastro: "Machop Hut" da mesma pasta (mastro.png);
- barril: o barrel_small_empty que já está no Campo; asa do botão Correr: folha de itens do PMD (itens.png).
Gera a folha das bandeiras em img/reserva/cena, fx/corrida.png (asa 16x16 e barril 16x20) e põe em cenas.campo as bandeiras e `corrida` (largada, chegada, eixo da trilha e barris).
velocidade.json: Speed base dos jogos e peso (em décimos de kg), das 1.025 espécies pelo número da Pokédex e dos moradores com forma própria (PokeAPI), com --velocidade <pasta com pokemon.csv e pokemon_stats.csv>.
Pode rodar de novo, na raiz do repo; rodar depois de remontar o Campo."""
import json, os, sys, csv, re, hashlib
import numpy as np
from PIL import Image
F = 'tools/reserva.json'; txt = open(F, encoding='utf-8').read(); D = json.loads(txt); C = D['cenas']['campo']; P = 'img/reserva/cena/'
compacto = '": ' not in txt[:200]
LARG, CHEG = 50, 656
EIXO = [[0, 311], [30, 311], [150, 309], [290, 307], [350, 304], [420, 294], [480, 285], [560, 279], [640, 279], [704, 284]]
BARRIS = [152, 250, 348, 446, 544]
def fundo(im, cor):   # tira só a cor de fundo ligada à borda
    a = np.array(im.convert('RGBA')); h, w = a.shape[:2]; m = (a[:, :, :3] == cor).all(2); v = np.zeros((h, w), bool)
    st = [(y, x) for y in range(h) for x in range(w) if m[y, x] and (y in (0, h - 1) or x in (0, w - 1))]
    while st:
        y, x = st.pop()
        if v[y, x]: continue
        v[y, x] = True; st += [(q, r) for q, r in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)) if 0 <= q < h and 0 <= r < w and m[q, r] and not v[q, r]]
    a[v] = 0; return Image.fromarray(a)
FL = Image.open('tools/fx_src/bandeiras.png').convert('RGB'); BG = FL.getpixel((0, 0)); MASTRO = Image.open('tools/fx_src/mastro.png').convert('RGBA').crop((7, 3, 13, 66))
for x in (0, 5): MASTRO.putpixel((x, 0), (0, 0, 0, 0))   # cantinhos de grama do recorte
def quadros(y0, y1):
    r = FL.crop((215, y0, 415, y1)); col = (np.array(r) != BG).any(2).any(0); xs = []; s = None
    for i, c in enumerate(list(col) + [False]):
        if c and s is None: s = i
        if not c and s is not None: xs.append((s, i)); s = None
    xs = [x for x in xs if x[1] - x[0] > 8]; assert len(xs) == 6
    return [fundo(r.crop((max(0, a - 1), 0, b + 1, y1 - y0)), BG) for a, b in xs]
W, H = 38, 63; folha = Image.new('RGBA', (W * 6, H * 2))
for j, qs in enumerate((quadros(147, 172), quadros(199, 224))):
    for i, q in enumerate(qs): folha.alpha_composite(MASTRO, (i * W, j * H)); folha.alpha_composite(q, (i * W + 4, j * H + 3))
nome = f'corrida-{hashlib.md5(folha.tobytes()).hexdigest()[:8]}.webp'
for v in os.listdir(P):
    if v.startswith('corrida-'): os.remove(P + v)
folha.save(P + nome, lossless=True, method=6)
def barril():
    a, u, v = C['sp']['barrel_small_empty']; w, h = D['tam']['barrel_small_empty'][:2]; assert (w, h) == (16, 20)
    return Image.open(P + C['fl'][a][0]).convert('RGBA').crop((u, v, u + w, v + h))
fx = Image.new('RGBA', (32, 20)); fx.alpha_composite(fundo(Image.open('tools/fx_src/itens.png').convert('RGB').crop((127, 307, 143, 323)), (0, 128, 128)), (0, 0)); fx.alpha_composite(barril(), (16, 0)); fx.save('img/reserva/fx/corrida.png')
C['fl'] = [f for f in C['fl'] if not f[0].startswith('corrida-')] + [[nome, folha.width, folha.height]]; n = len(C['fl']) - 1
C['objs'] = [o for o in C['objs'] if not o[0].startswith('bandeira_')]
eixo = lambda x: float(np.interp(x, [p[0] for p in EIXO], [p[1] for p in EIXO]))
for k, (no, x, d) in enumerate((('bandeira_poke', LARG + 6, 22), ('bandeira_xadrez', CHEG + 4, 24))):
    y = round(eixo(x) - d); C['sp'][no] = [n, 0, k * H]; D['tam'][no] = [W, H, 6, 150]; C['objs'].append([no, x - 3, y - H, y])
C['corrida'] = {'l': LARG, 'c': CHEG, 'eixo': EIXO, 'b': BARRIS}
open(F, 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False, separators=(',', ':') if compacto else (', ', ': ')))
print(nome, [o for o in C['objs'] if o[0].startswith('bandeira_')])
if '--velocidade' in sys.argv:
    B = sys.argv[sys.argv.index('--velocidade') + 1]; L = list(csv.DictReader(open(B + '/pokemon.csv'))); ID = {r['identifier']: int(r['id']) for r in L}; KG = {int(r['id']): int(r['weight']) for r in L}
    S = {int(r['pokemon_id']): int(r['base_stat']) for r in csv.DictReader(open(B + '/pokemon_stats.csv')) if r['stat_id'] == '6'}
    ESP = {'aegislash': 'aegislash-shield', 'darmanitan': 'darmanitan-standard', 'gimmighoul-roaming': 'gimmighoul-roaming', 'meowstic-f': 'meowstic-female', 'porygonz': 'porygon-z', 'wishiwashi': 'wishiwashi-school', 'kirlia-s-quixote': 'kirlia', 'kirlia-s-elfya': 'kirlia', 'mabosstiff': 'mabosstiff'}
    h = open('rancho.html', encoding='utf-8').read(); mons = json.loads(re.search(r'id="reserva-dados"[^>]*>(.*?)</script>', h, re.S).group(1))['mons']; M = {}
    for m in mons:
        if not m.get('id'): continue
        i = re.sub(r'-s$', '', m['id']); i = ESP.get(m['id'], ESP.get(i, i)); M[m['id']] = [S[ID[i]], KG[ID[i]]]
    mx = max(k for k in S if k < 10000); open('velocidade.json', 'w').write(json.dumps({'dex': [[S.get(k, 0), KG.get(k, 0)] for k in range(mx + 1)], 'id': M}, separators=(',', ':'))); print(mx, M)
