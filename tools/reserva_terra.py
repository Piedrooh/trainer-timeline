#!/usr/bin/env python3
"""Folha de terra dos três nadadores que no Lago usam a folha submersa (Gyarados, Sharpedo, Wishiwashi).
Bruno, 31/12: todas as atividades para todos os Pokémon; quando acompanham o treinador fora d'água, usam a folha original do PMD SpriteCollab.
    python3 tools/reserva_terra.py PASTA   (PASTA tem <dex_forma>.xml e <dex_forma>-<Anim>.png)
Saída: img/reserva/a/atlas/terra-<nome>.png e tools/reserva_terra.json, no formato dos moradores."""
import json, os, sys, hashlib
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = sys.argv[1]
QUEM = {'gyarados-s': '0130_0000_0001', 'sharpedo': '0319', 'wishiwashi': '0746_0001'}
def pes(im, fw, fh):
    a = np.array(im)[..., 3] > 0; r = []
    for y in range(im.height // fh):
        ys = np.where(a[y * fh:(y + 1) * fh].any(1))[0]; r.append(int(fh - ys[-1] - 1) if len(ys) else 0)
    return r
def faixa(im, fh, ls):
    o = Image.new('RGBA', (im.width, fh * len(ls)))
    for i, l in enumerate(ls): o.paste(im.crop((0, l * fh, im.width, (l + 1) * fh)), (0, i * fh))
    return o
saida = {}
for nome, k in QUEM.items():
    A = {}
    for a in ET.parse(f'{P}/{k}.xml').getroot().iter('Anim'):
        A[a.findtext('Name')] = a.findtext('CopyOf') or (int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight')), [int(d.text) for d in a.iter('Duration')])
    fs = []; m = {'x': []}
    for an, c, ls in (('Walk', 'w', range(8)), ('Idle', 'i', (1, 7, 2, 6)), ('Sleep', 'z', (0,)), ('Hop', 'x', (1, 7)), ('Attack', 'ba', (1, 7, 2, 6)), ('Hurt', 'hu', (1, 7, 2, 6))):
        fw, fh, du = A[an]; im = Image.open(f'{P}/{k}-{an}.png').convert('RGBA'); assert im.width == fw * len(du), (nome, an)
        fs.append((c, faixa(im, fh, list(ls)), fw, fh, du))
    at = Image.new('RGBA', (max(f[1].width for f in fs), sum(f[1].height for f in fs))); y = 0
    for c, im, fw, fh, du in fs:
        at.paste(im, (0, y)); e = [fw, fh, len(du), du, pes(im, fw, fh), y]; y += im.height
        if c == 'x': m['x'].append(e)
        else: m[c] = e
        if c == 'i': b = im.crop((0, 0, fw, fh)).getbbox(); m['ch'] = b[3] - b[1]; m['lw'] = b[2] - b[0]
    fn = f'img/reserva/a/atlas/terra-{nome}.png'; at.save(os.path.join(R, fn), optimize=True)
    m['at'] = [fn + '?v=' + hashlib.md5(at.tobytes()).hexdigest()[:6], at.width, at.height]; saida[nome] = m; print(nome, at.size, m['ch'], m['lw'])
json.dump(saida, open(os.path.join(R, 'tools', 'reserva_terra.json'), 'w'))
