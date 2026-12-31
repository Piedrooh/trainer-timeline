"""Monta a cena de um habitat como o jogo monta, a partir de tools/reserva.json. Só leitura."""
import os, json
from PIL import Image
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
def habitat(nome):
    D = json.load(open(REPO + '/tools/reserva.json')); C = D['cenas'][nome]; B = REPO + '/img/reserva/cena/'; im = Image.open(B + C['chao']).convert('RGBA'); fl = [Image.open(B + f[0]).convert('RGBA') for f in C['fl']]
    for n, x, y, z in sorted(C['objs'], key=lambda o: o[3]):
        f, sx, sy = C['sp'][n]; t = D['tam'][n]; cx, cy = max(0, -x), max(0, -y)
        if x < im.width and y < im.height and x + t[0] > 0 and y + t[1] > 0: im.alpha_composite(fl[f].crop((sx + cx, sy + cy, sx + t[0], sy + t[1])), (max(0, x), max(0, y)))
    return im.convert('RGB'), C
