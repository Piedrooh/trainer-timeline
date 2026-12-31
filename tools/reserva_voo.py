#!/usr/bin/env python3
"""Pose de voo dos moradores voadores, tirada do PMD SpriteCollab (Bruno, 31/12: revisão de comportamentos; antes voavam com a folha de andar).
    python3 tools/reserva_voo.py PASTA   (PASTA/x/<dex>.xml e PASTA/p/<dex>-<Anim>.png)
Hover entra inteiro; do FlapAround só a asa fechada e a aberta, como nos que entram pelo card. O Talonflame fica de fora: o Hover dele é uma pirueta e a folha de andar já bate as asas. Saída: img/reserva/a/<nome>-voo.png e tools/reserva_voo.json."""
import json, os, sys
import xml.etree.ElementTree as ET
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = sys.argv[1]
QUEM = {'corvisquire': '0822', 'togekiss': '0468', 'unfezant': '0521', 'rufflet': '0627'}
out = {}
for nome, k in QUEM.items():
    A = {a.findtext('Name'): a for a in ET.parse(f'{P}/x/{k}.xml').getroot().iter('Anim')}
    an = 'Hover' if 'Hover' in A else 'FlapAround'; a = A[an]
    fw, fh, du = int(a.findtext('FrameWidth')), int(a.findtext('FrameHeight')), [int(d.text) for d in a.iter('Duration')]
    im = Image.open(f'{P}/p/{k}-{an}.png').convert('RGBA'); assert im.width == fw * len(du) and im.height == fh * 8, (nome, im.size)
    if an == 'FlapAround': im = im.crop((0, 0, fw * 2, im.height)); du = [9, 9]
    fn = f'img/reserva/a/{nome}-voo.png'; im.save(os.path.join(R, fn), optimize=True); out[nome] = [fn, fw, fh, len(du), du]; print(nome, an, out[nome])
json.dump(out, open(os.path.join(R, 'tools', 'reserva_voo.json'), 'w'))
