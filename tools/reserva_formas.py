#!/usr/bin/env python3
"""Formas alternativas do PMD SpriteCollab que substituem a forma normal no PokeRanch.
    python3 tools/reserva_formas.py
Hoje: Wishiwashi em cardume (School Form, sprite/0746/0001), nadando com metade fora d'água.
Saída: img/reserva/a/<nome>-<anim>.png e tools/reserva_formas.json (mesmo formato de reserva_ranger.json)."""
import json, os, re
import numpy as np
from PIL import Image
B = '/home/claude/pmdcollab/spritecollab'; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMAS = {'wishiwashi': 'sprite/0746/0001'}
def anims(d):
    s = open(f'{B}/{d}/AnimData.xml').read(); out = {}
    for blk in re.findall(r'<Anim>(.*?)</Anim>', s, re.S):
        n = re.search(r'<Name>(.*?)</Name>', blk).group(1); c = re.search(r'<CopyOf>(.*?)</CopyOf>', blk)
        if c: out[n] = c.group(1); continue
        out[n] = (int(re.search(r'<FrameWidth>(\d+)', blk).group(1)), int(re.search(r'<FrameHeight>(\d+)', blk).group(1)),
                  [int(x) for x in re.findall(r'<Duration>(\d+)</Duration>', blk)])
    for k, v in list(out.items()):
        while isinstance(v, str): v = out[v]
        out[k] = v
    return out
def pe(im, fw, fh):
    a = np.array(im)[..., 3] > 0; r = []
    for y in range(im.height // fh):
        ys = np.where(a[y * fh:(y + 1) * fh].any(1))[0]; r.append(int(fh - (ys[-1] + 1)) if len(ys) else 0)
    return r
def faixa(im, fh, linhas):
    out = Image.new('RGBA', (im.width, fh * len(linhas)))
    for i, l in enumerate(linhas): out.paste(im.crop((0, l * fh, im.width, (l + 1) * fh)), (0, i * fh))
    return out
saida = {}
for nome, d in FORMAS.items():
    A = anims(d); e = {}
    for an in ('Walk', 'Idle', 'Sleep', 'Hop', 'Attack', 'Hurt'):
        p = f'{B}/{d}/{an}-Anim.png'
        if an not in A or not os.path.exists(p): continue
        fw, fh, du = A[an]; im = Image.open(p).convert('RGBA'); rows = im.height // fh
        if an == 'Walk': st = im
        elif an == 'Sleep': st = faixa(im, fh, [0])
        elif rows >= 8: st = faixa(im, fh, [1, 7])
        else: st = faixa(im, fh, [0, 0])
        fn = f'img/reserva/a/{nome}-forma-{an.lower()}.png'; st.save(os.path.join(R, fn), optimize=True)
        e[an.lower()] = [fn, fw, fh, len(du), du, pe(st, fw, fh)]
    saida[nome] = e; print(nome, {k: v[3] for k, v in e.items()})
json.dump(saida, open(os.path.join(R, 'tools', 'reserva_formas.json'), 'w'), indent=1)
