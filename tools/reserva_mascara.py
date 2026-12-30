"""Recorta a colisão do Posto (house_base, o prédio octogonal) pelo contorno real da imagem, em vez do retângulo inteiro.
Bruno, 30/12: "as paredes invisíveis desse prédio estão muito grandes". Mexe só no tools/reserva.json (mesmo formato que o reserva_build gera)."""
import json, base64, numpy as np
from PIL import Image
P = 'tools/reserva.json'
d = json.load(open(P))
def contorno(cena, nome, alfa=40, folga=3):
    C = d['cenas'][cena]; m = C['m']; g, mw, mh = m['g'], m['mw'], m['mh']
    mk = np.unpackbits(np.frombuffer(base64.b64decode(m['b']), np.uint8))[:mw * mh].reshape(mh, mw).copy()
    a = np.array(Image.open('img/reserva/o/' + nome + '.png').convert('RGBA'))[..., 3] > alfa
    for o in C['objs']:
        if o[0] != nome: continue
        x, y = o[1], o[2]; h, w = a.shape
        # limpa o retângulo antigo (até 5 px abaixo da base, como no reserva_build)
        mk[max(0, (y + 8) // g):min(mh, (y + h + 5) // g + 1), max(0, (x + 1) // g):min(mw, (x + w - 1) // g + 1)] = 0
        # bloqueia só onde há prédio na imagem, com uma folguinha embaixo
        for gy in range(max(0, y // g), min(mh, (y + h + folga) // g + 1)):
            for gx in range(max(0, x // g), min(mw, (x + w) // g + 1)):
                y0, y1 = gy * g - y, gy * g + g - y; x0, x1 = gx * g - x, gx * g + g - x
                ys = slice(max(0, min(h, y0 - folga)), max(0, min(h, y1))); xs = slice(max(0, min(w, x0)), max(0, min(w, x1)))
                if y1 > 8 and a[ys, xs].any(): mk[gy, gx] = 1
    m['b'] = base64.b64encode(np.packbits(mk.flatten()).tobytes()).decode()
contorno('centro', 'house_base')
json.dump(d, open(P, 'w'), separators=(',', ':'))
print('ok')
