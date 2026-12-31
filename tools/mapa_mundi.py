"""Fundo do Mapa da reserva: o mapa-múndi de onde os 13 mapas foram recortados, com as cenas de hoje coladas no lugar.
Rodar na raiz:  python3 tools/mapa_mundi.py CAMINHO/mapa-mundi.png   (o PNG de 4480x3200 fica fora do repositório)
Rodar de novo quando uma cena mudar. Escreve img/reserva/mundo-<hash>.webp e o nome dele em mapa-reserva/mapa.js."""
import json, sys, os, re, io, glob, hashlib
from PIL import Image
C = 'img/reserva/cena/'; J = 'mapa-reserva/mapa.js'; D = json.load(open('tools/reserva.json')); js = open(J, encoding='utf-8').read()
LUGAR = {k: list(map(int, v.split(','))) for k, v in re.findall(r"(\w+):\[(\d+,\d+,\d+,\d+)\]", js[js.index('LUGAR='):js.index('};', js.index('LUGAR='))])}
assert set(LUGAR) == set(D['cenas']), 'LUGAR não bate com as cenas'
M = Image.open(sys.argv[1]).convert('RGB'); assert M.size == (4480, 3200)
for k, c in D['cenas'].items():
    x, y, w, h = LUGAR[k]; assert (w, h) == (c['w'], c['h']), k
    im = Image.open(C + c['chao']).convert('RGBA'); fl = [Image.open(C + f[0]).convert('RGBA') for f in c['fl']]
    for _, o in sorted(enumerate(c['objs']), key=lambda q: (q[1][3], q[0])):
        t, p = D['tam'].get(o[0]), c['sp'].get(o[0])
        if t and p: im.alpha_composite(fl[p[0]].crop((p[1], p[2], p[1] + t[0], p[2] + t[1])), (max(0, o[1]), max(0, o[2])), (max(0, -o[1]), max(0, -o[2])))
    M.paste(im.convert('RGB'), (x, y))
b = io.BytesIO(); M.resize((1680, 1200), Image.LANCZOS).save(b, 'WEBP', quality=72, method=6); b = b.getvalue()
for f in glob.glob('img/reserva/mundo-*.webp'): os.remove(f)
n = f"img/reserva/mundo-{hashlib.md5(b).hexdigest()[:8]}.webp"; open(n, 'wb').write(b)
open(J, 'w', encoding='utf-8').write(re.sub(r"img/reserva/mundo-[0-9a-z]*\.webp", n, js)); print(n, len(b) // 1024, 'KB')
