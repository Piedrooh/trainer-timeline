"""Imagens de revisão: a ilha inteira e a mesma ilha com colisão, níveis e IDs. Chamado por exporta.py --pranchas"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import exporta as X
SET = {'vila-mares': (0, 0), 'ruinas-guardiao': (1, 0), 'observatorio-mare': (2, 0), 'cais-enseada': (0, 1), 'mata-nascente': (1, 1), 'costa-piscinas': (2, 1)}
COR = {1: (235, 50, 50, 120), 2: (20, 40, 160, 130), 3: (90, 230, 255, 90)}; NIV = [(0, 0, 0, 0), (255, 235, 90, 46), (255, 160, 40, 70), (230, 70, 200, 80)]
TIPO = {'npc': '#ffe45c', 'inspect': '#ff9d4d', 'collect': '#7dffb0', 'interact': '#ff7de0', 'exit': '#9fd4ff', 'poi': '#ffffff'}
def fonte(n):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default(n)
def marca(im, m):
    im = im.copy(); g = np.array([[int(v) for v in l] for l in m['collision']['grid']]); nv = np.array([[int(v) for v in l] for l in m['terrain']['levels']]); G = m['collision']['cellSize']; o = np.zeros(g.shape + (4,), np.uint8)
    for k, c in COR.items(): o[g == k] = c
    n = np.array(NIV, np.uint8)[nv]; im.alpha_composite(Image.fromarray(n).resize(im.size, 0)); im.alpha_composite(Image.fromarray(o).resize(im.size, 0)); d = ImageDraw.Draw(im); f = fonte(13)
    def txt(x, y, s, c): x = min(max(2, x), im.width - d.textlength(s, font=f) - 3); y = min(max(1, y), im.height - 16); d.text((x, y), s, font=f, fill=c, stroke_width=3, stroke_fill='#101018')
    for e in m['entities']: c = TIPO[e['kind']]; d.ellipse((e['x'] - 5, e['y'] - 5, e['x'] + 5, e['y'] + 5), fill=c, outline='#101018', width=2); txt(e['x'] + 8, e['y'] - 8, e['id'], c)
    for p in m['doors']: d.rectangle((p['x'] - 10, p['y'] - 10, p['x'] + 10, p['y'] + 10), outline='#ffffff', width=3); txt(p['x'] + 12, p['y'] + 6, p['id'] + (' (requer ' + ' + '.join(p['requires']) + ')' if 'requires' in p else ''), '#c8ffc8')
    for a in m['shortcuts']:
        d.line((a['from']['x'], a['from']['y'], a['to']['x'], a['to']['y']), fill='#ff5cf4', width=3); txt(a['x'] + 8, a['y'] + 6, f"{a['id']} ({a['ability']})", '#ffb3fa')
    return im
def pranchas(todos, W):
    out = X.RAIZ + '/preview/imagens'; os.makedirs(out, exist_ok=True); por = {m['id']: m for m in W['maps']}; fotos = {n: X.foto(M) for n, M in todos.items()}; w, h = 48 * 24, 36 * 24
    for nome, f, k, q in (('ilha', lambda n: fotos[n], 2, 90), ('ilha-colisao-e-ids', lambda n: marca(fotos[n], por[n]), 1, 66)):
        im = Image.new('RGBA', (3 * w, 2 * h)); [im.paste(f(n), (i * w, j * h)) for n, (i, j) in SET.items()]; im.convert('RGB').resize((im.width // k, im.height // k), 1).save(f'{out}/{nome}.webp', quality=q, method=6)
    a, b = fotos['farol-interior'], marca(fotos['farol-interior'], por['farol-interior']); im = Image.new('RGB', (a.width * 2 + 12, a.height)); im.paste(a.convert('RGB')); im.paste(b.convert('RGB'), (a.width + 12, 0)); im.save(out + '/farol-interior.webp', quality=90, method=6)
