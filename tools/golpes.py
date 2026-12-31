#!/usr/bin/env python3
"""Golpes dos Pokémon do rancho (conceito aprovado pelo Bruno em 31/12): um golpe por tipo, só com efeitos prontos, nada desenhado.
Fontes em tools/fx_src/golpes: ranger-N.png = folha N do zip "Pokemon Ranger Guardian Signs, Attack Effects" (Drive do Bruno; os traços magenta são guias de centro);
os com nome = partículas de Explorers of Sky separadas pelo PMDCollab (RawAsset/Particle), quadros quadrados.
Gera img/reserva/fx/golpe-<tipo>-<hash>.webp (uma folha por tipo, baixada só quando alguém daquele tipo vai lutar), golpe-faisca-<hash>.webp
(a faísca do golpe comum: 18 linhas na ordem de TT_GOMA, 8 quadros de 48x48) e golpes.json: {f: folhas, s: {tipo: {peça: [[x, y, larg, alt, centro x, centro y], ...]}}}.
A coreografia de cada golpe está em GOLPE_ (tools/tt.js). Pode rodar de novo, na raiz do repo."""
import hashlib, io, json, os
import numpy as np
from PIL import Image
S = 'tools/fx_src/golpes/'; O = 'img/reserva/fx/'
TIPOS = 'normal fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split()
def R(n):
    """quadros de uma folha do Ranger, sem as guias, com o centro que elas marcam"""
    a = np.array(Image.open(f'{S}ranger-{n}.png').convert('RGBA')); m = (a[..., 0] == 255) & (a[..., 1] == 0) & (a[..., 2] == 255) & (a[..., 3] > 0); H = len(m)
    oys = [y for y in range(H) if m[y].sum() >= 5]; seg = []; col = {}
    for y, x in np.argwhere(m):
        if y not in oys: col.setdefault(int(x), []).append(int(y))
    for x, l in col.items():
        s = p = l[0]
        for v in l[1:] + [10 ** 9]:
            if v != p + 1 or v - s >= 3: seg.append((s, p, x)); s = v
            p = v
    a[m] = 0; o = []
    for oy in oys:
        up = [s for s in seg if s[1] <= oy]; dn = [s for s in seg if s[0] >= oy]; t = max(up)[0] if up else 0; b = min(dn)[1] + 1 if dn else H
        o.append((Image.fromarray(a[t:b]), min(dn)[2] if dn else max(up)[2], oy - t))
    return o
def P(n):
    im = Image.open(f'{S}{n}.png').convert('RGBA'); h = im.height; return [(im.crop((x, 0, x + h, h)), h // 2, h // 2) for x in range(0, im.width - h + 1, h)]
def limpa(fr, m):   # sobra das guias acima e abaixo do anel
    o = []
    for q, ox, oy in fr:
        a = np.array(q); a[:max(0, oy - m), max(0, ox - 2):ox + 3] = 0; a[oy + m:, max(0, ox - 2):ox + 3] = 0; o.append((Image.fromarray(a), ox, oy))
    return o
def deita(q): im = q[0].crop(q[0].getbbox()).rotate(90, 0, expand=True); return im, im.width // 2, im.height   # o raio do Ranger é deitado; aqui ele cai do céu
def vira(q): im = q[0].rotate(90, 0); return im, q[1], q[2]
anel = limpa(R(190), 13); trilha = P('Flash_Cannon_Sparkle_Gather')
PECAS = {
    'fire': {'raio': R(104), 'bate': P('Flamethrower')[2:]}, 'water': {'raio': R(109), 'bate': P('Dive')},
    'grass': {'junta': P('Leaf_Storm_Shoot')[:14], 'folha': R(199), 'bate': P('Leaf_Storm_Hit')},
    'electric': {'junta': R(90)[:4], 'raio': [deita(q) for q in R(111)], 'bate': R(90)[2:], 'solta': P('Spark')},
    'ice': {'junta': trilha, 'cai': R(198), 'chao': R(66)[2:], 'bate': R(73)}, 'fighting': {'bate': P('Close_Combat')},
    'poison': {'bola': R(158), 'poca': R(235), 'bate': P('Smoke_Purple')[2:]}, 'ground': {'racha': R(244)[:3], 'sobe': P('Earth_Power_Eruption'), 'bate': P('Dig')[3:]},
    'flying': {'vento': R(200), 'bate': P('Gust_Wind')}, 'psychic': {'junta': anel, 'anel': [vira(q) for q in anel], 'bate': limpa(R(42), 17)},
    'bug': {'bate': P('X_Scissor')}, 'rock': {'pedra': R(244)}, 'ghost': {'junta': R(37), 'bola': R(186), 'puf': P('Puff_Purple'), 'bate': P('Shadow_Claw_Hit')},
    'dragon': {'cai': R(191), 'bate': R(211)[1:]}, 'dark': {'junta': R(241), 'raio': R(113)},
    'steel': {'junta': trilha, 'bola': R(193), 'rastro': P('Flash_Cannon_Release')[:1], 'bate': P('Iron_Head')},
    'fairy': {'lua': P('Moonlight_Moon'), 'bola': R(172), 'puf': P('Puff_Pink'), 'bate': P('Captivate_Sparkles')},
    'normal': {'junta': P('Circle_Small_Yellow_In'), 'raio': R(112), 'bate': R(148), 'fim': R(1)}}
FAISCA = {   # golpe comum: tira, quadros e tamanho
    'normal': ('Hit_Neutral', [0, 1, 2, 3], .6), 'fire': ('Ember', range(1, 9), 1.5), 'water': ('Water_Spout_Splash', [0, 1, 2, 3], 1.3), 'grass': ('Needle_Arm_Hit', [0, 1, 2, 3], .75),
    'electric': ('Spark', [1, 2, 3], .62), 'ice': ('Ice_Shard_Hit', [0, 2, 4, 5, 7, 9, 11], .62), 'fighting': ('Force_Palm_Hit', [0, 1, 2, 3], .6), 'poison': ('Sucker_Punch_Hit', range(6), .62),
    'ground': ('Dig', range(2, 9), .8), 'flying': ('Air_Slash_Slash', range(1, 8), 1), 'psychic': ('Psycho_Shift_Hit', [5, 4, 3, 7, 8, 9, 10, 11], .7), 'bug': ('Bug_Bite', range(6), .9),
    'rock': ('Rock_Smash', range(8), .65), 'ghost': ('Shadow_Claw_Hit', range(8), .8), 'dragon': ('Dragon_Pulse_Ball', [0, 1, 2, 3], 1.3), 'dark': ('Thief_Hit_Dark', range(8), .7),
    'steel': ('Metal_Burst_Hit', range(5), 1.6), 'fairy': ('Puff_Pink', range(7), 1)}
def salva(im, nome):
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, method=6); b = b.getvalue(); f = f'golpe-{nome}-{hashlib.md5(b).hexdigest()[:8]}.webp'; open(O + f, 'wb').write(b); return f, len(b)
def main():
    for v in os.listdir(O):
        if v.startswith('golpe-'): os.remove(O + v)
    J = {'f': {}, 's': {}}; tot = 0
    for tp in TIPOS:
        L = []; visto = {}; ref = {}
        for n, fr in PECAS[tp].items():
            ref[n] = []
            for q, ox, oy in fr:
                b = q.getbbox() or (0, 0, 1, 1); c = q.crop(b); k = (c.size, c.tobytes())
                if k not in visto: visto[k] = len(L); L.append(c)
                ref[n].append((visto[k], ox - b[0], oy - b[1]))
        pos = {}; x = y = rh = 0; W = 256
        for i in sorted(range(len(L)), key=lambda i: -L[i].height):
            w, h = L[i].size
            if x + w > W: x = 0; y += rh + 1; rh = 0
            pos[i] = (x, y); x += w + 1; rh = max(rh, h)
        im = Image.new('RGBA', (W, y + rh))
        for i, p in pos.items(): im.paste(L[i], p)
        J['f'][tp], n = salva(im, tp); tot += n; J['s'][tp] = {k: [[*pos[i], *L[i].size, ox, oy] for i, ox, oy in v] for k, v in ref.items()}; print(tp, im.size, n)
    C = 48; im = Image.new('RGBA', (C * 8, C * 18))
    for l, tp in enumerate(TIPOS):
        n, qs, k = FAISCA[tp]; qs = list(qs); fr = P(n)
        for j in range(8):
            i = j * len(qs) // 7 if j < 7 else len(qs)
            if i >= len(qs): continue
            q = fr[qs[i]][0]; q = q.resize((round(q.width * k), round(q.height * k)), 0); z = Image.new('RGBA', (C, C)); z.paste(q, ((C - q.width) // 2, (C - q.height) // 2)); im.paste(z, (j * C, l * C))
    J['f']['faisca'], n = salva(im, 'faisca'); print('faisca', im.size, n, 'total', tot + n)
    json.dump(J, open('golpes.json', 'w'), separators=(',', ':')); print('golpes.json', os.path.getsize('golpes.json'))
if __name__ == '__main__': main()
