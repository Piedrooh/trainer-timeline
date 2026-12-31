#!/usr/bin/env python3
"""Canto do treino jogável do Dojo (Bruno, 31/12): o caixote sobe para um ponto aberto e a pedra redonda ao lado sai, com a sombra e a colisão dela.
A sombra é coberta com a própria grama do mapa, de logo abaixo; nada é desenhado. Rodar uma vez, na raiz do repo."""
import json, os, base64, hashlib
import numpy as np
from PIL import Image
F = 'tools/reserva.json'; txt = open(F).read(); D = json.loads(txt); C = D['cenas']['dojo']; P = 'img/reserva/cena/'
red = [o for o in C['objs'] if o[0] == 'rocha_red']; assert len(red) == 1
def troca(a, b):
    global txt; a, b = [json.dumps(x, ensure_ascii=False, separators=s) for x in (a, b) for s in [SEP]]; assert txt.count(a) == 1, (txt.count(a), a[:80]); txt = txt.replace(a, b)
SEP = (', ', ': ') if '"cenas": ' in txt else (',', ':')
troca(C['objs'], [o for o in C['objs'] if o[0] != 'rocha_red'])
troca(C['alvos'], [[['caixote'], 516, 246]])
m = C['m']; B = bytearray(base64.b64decode(m['b'])); n = 0
for gy in range(200 // 4, 232 // 4):
    for gx in range(520 // 4, 560 // 4):
        i = gy * m['mw'] + gx
        if B[i >> 3] >> (7 - (i & 7)) & 1: B[i >> 3] &= ~(1 << (7 - (i & 7))); n += 1
novo = base64.b64encode(bytes(B)).decode(); assert txt.count(m['b']) == 1; txt = txt.replace(m['b'], novo)
im = Image.open(P + C['chao']).convert('RGB'); a = np.array(im); a[224:237, 528:556] = a[239:252, 528:556]
nome = f'dojo-{hashlib.md5(a.tobytes()).hexdigest()[:8]}.webp'; Image.fromarray(a).save(P + nome, quality=90, method=6); assert txt.count(C['chao']) == 1
txt = txt.replace(C['chao'], nome); os.remove(P + C['chao']); open(F, 'w').write(txt); print('células de colisão soltas:', n, '|', C['chao'], '->', nome, os.path.getsize(P + nome))
