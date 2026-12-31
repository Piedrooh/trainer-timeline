"""Gera dados.js e thumbs/ do conceito. Rodar na raiz: python3 previa/mapa-da-reserva/ferramentas/gera.py
O grafo sai de cenas[*].saidas (a mesma fonte do worldGraph) e a grade sai de andar por ele: L/R mudam de coluna, T/B de linha.
As miniaturas são as cenas publicadas, reduzidas a 144x85: em 8 das 13 áreas o arquivo citado em cenas[*].mini não existe em
img/reserva/thumbs/, e a lista do rancho mostra o mapa antigo. Aqui só se lê; nada fora desta pasta é escrito."""
import json, os
from PIL import Image
P = 'previa/mapa-da-reserva/'; C = 'img/reserva/cena/'
D = json.load(open('tools/reserva.json')); cenas = D['cenas']
PASSO = {'L': (-1, 0), 'R': (1, 0), 'T': (0, -1), 'B': (0, 1)}
pos = {'centro': (0, 0)}; fila = ['centro']
while fila:
    a = fila.pop(0)
    for lado, (b, _, _) in cenas[a]['saidas'].items():
        assert any(v[0] == a for v in cenas[b]['saidas'].values()), (a, b, 'sem volta')
        q = (pos[a][0] + PASSO[lado][0], pos[a][1] + PASSO[lado][1])
        if b in pos: assert pos[b] == q, (a, b, pos[b], q)
        else: pos[b] = q; fila.append(b)
assert len(pos) == len(cenas) == 13 and len(set(pos.values())) == 13
mx, my = min(p[0] for p in pos.values()), min(p[1] for p in pos.values())
out = {}
for k, c in cenas.items():
    pronta = 'img/reserva/thumbs/' + c['mini']; x0, w = 0, c['w']
    if os.path.exists(pronta):
        mini = pronta
        if k == 'lago': x0, w = 543, 949      # a miniatura do Lago é um recorte da ponta do píer
    else:
        im = Image.open(C + c['chao']).convert('RGBA'); fl = [Image.open(C + f[0]).convert('RGBA') for f in c['fl']]
        for _, o in sorted(enumerate(c['objs']), key=lambda q: (q[1][3], q[0])):
            t, p = D['tam'].get(o[0]), c['sp'].get(o[0])
            if t and p: im.alpha_composite(fl[p[0]].crop((p[1], p[2], p[1] + t[0], p[2] + t[1])), (max(0, o[1]), max(0, o[2])), (max(0, -o[1]), max(0, -o[2])))
        mini = P + 'thumbs/' + k + '.webp'
        im.convert('RGB').resize((144, 85), Image.BOX).save(mini, quality=90, method=6)
    out[k] = {'c': pos[k][0] - mx + 1, 'l': pos[k][1] - my + 1, 'mini': mini,
              'saidas': {l: [b, round(min(1, max(0, (x - x0) / w)), 3), round(y / c['h'], 3)] for l, (b, x, y) in c['saidas'].items()}}
open(P + 'grafo.js', 'w').write('/* Gerado por ferramentas/gera.py a partir de cenas[*].saidas. Não editar à mão. */\nwindow.GRAFO=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
print({k: (v['c'], v['l']) for k, v in out.items()}); print(sum(len(v['saidas']) for v in out.values()) // 2, 'trilhas')
