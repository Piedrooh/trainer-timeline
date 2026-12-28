# Abrigos do PokeRanch: um estábulo por área com uma baia para cada Pokémon da área,
# toca na rocha para o Salamence e buraco na terra para o Garchomp (Vale dos Dragões).
import re, json, os, random
from PIL import Image, ImageDraw
ESTILO = {
 'madeira': dict(parede=(138,92,52), linha=(100,64,36), luz=(160,112,66), telha=((168,62,50),(140,48,40)), risco=(110,36,30), beira=(100,34,28), topo=(200,96,80), poste=(96,60,32), neve=False, pedra=False),
 'neve': dict(parede=(138,92,52), linha=(100,64,36), luz=(160,112,66), telha=((120,78,60),(100,64,50)), risco=(80,50,40), beira=(70,44,36), topo=(150,110,90), poste=(96,60,32), neve=True, pedra=False),
 'pedra': dict(parede=(120,114,108), linha=(84,80,76), luz=(150,144,136), telha=((70,64,72),(56,52,60)), risco=(40,36,44), beira=(36,32,40), topo=(100,94,104), poste=(80,76,74), neve=False, pedra=True)}
ESTILO_AREA = {'neve': 'neve', 'vulcao': 'pedra', 'montanha': 'pedra', 'vale': 'pedra'}
ALTO, TETO = 52, 18      # altura da fileira; linha do telhado (profundidade)
GRANDES = {'Salamence': 'toca', 'Garchomp': 'buraco'}

def moradores():
    """Quem dorme em cada área, na ordem da página, com a largura da baia de cada um."""
    if not os.path.exists('rancho.html'): return {}
    s = open('rancho.html').read(); m = re.search(r'id="reserva-dados">(.*?)</script>', s, re.S)
    if not m: return {}
    D = json.loads(m.group(1)); out = {}
    for mo in D['mons']:
        if mo.get('npc') or mo.get('n'): continue
        esp = mo['r'].split(' · ')[-1]
        if esp in GRANDES: out.setdefault('_grandes', {}).setdefault(mo['a'], []).append((mo['r'], GRANDES[esp])); continue
        w = max(44, min(96, round((mo.get('lw') or 20) * (mo.get('k') or 1) * 1.25) + 10))
        out.setdefault(mo['a'], []).append((mo['r'], w))
    return out

def estabulo(larguras, est, seed=1):
    E = ESTILO[est]; BW = sum(larguras); rr = random.Random(seed)
    im = Image.new('RGBA', (BW + 12, ALTO + 6)); d = ImageDraw.Draw(im); X, Y = 6, 5; BH = ALTO - 6
    d.rectangle([X+3, Y+BH-1, X+BW+4, Y+BH+3], fill=(0,0,0,70))
    d.rectangle([X+3, Y+14, X+BW-3, Y+30], fill=E['parede'])
    if E['pedra']:
        for yy in range(Y+14, Y+30, 5):
            off = 0 if (yy // 5) % 2 else 5
            for k in range(X+3+off, X+BW-3, 10): d.rectangle([k, yy, min(k+9, X+BW-3), yy+4], outline=E['linha'])
    else:
        for k in range(X+3, X+BW-3, 8): d.line([k, Y+14, k, Y+30], fill=E['linha'])
        d.line([X+3, Y+22, X+BW-3, Y+22], fill=E['luz'])
    d.rectangle([X+2, Y+30, X+BW-2, Y+BH-1], fill=(214,178,92))
    for _ in range(BW * 3):
        px = rr.randint(X+3, X+BW-4); py = rr.randint(Y+31, Y+BH-2)
        d.line([px, py, px + rr.choice((-2, 2)), py-1], fill=rr.choice([(186,148,70),(236,204,120),(200,160,80)]))
    x = X; centros = []
    for i, sw in enumerate(larguras):
        cx = x + sw // 2; centros.append(cx)
        d.ellipse([x+5, Y+33, x+sw-5, Y+BH-2], fill=(196,156,72)); d.ellipse([x+7, Y+34, x+sw-7, Y+BH-5], fill=(226,192,108))
        if i: d.rectangle([x-1, Y+14, x+1, Y+BH-1], fill=E['poste'])
        x += sw
    for px in (X, X+BW-3): d.rectangle([px, Y+6, px+3, Y+BH], fill=E['poste'])
    for r in range(4):
        yy = Y + r*4; d.rectangle([X-5, yy, X+BW+5, yy+4], fill=E['telha'][r % 2])
        for k in range(X-5 + (r % 2)*4, X+BW+5, 8): d.line([k, yy, k, yy+4], fill=E['risco'])
    d.rectangle([X-5, Y+16, X+BW+5, Y+17], fill=E['beira']); d.line([X-5, Y, X+BW+5, Y], fill=E['topo'])
    if E['neve']:
        d.rectangle([X-5, Y-3, X+BW+5, Y+5], fill=(244,248,255)); d.line([X-5, Y+6, X+BW+5, Y+6], fill=(210,226,242))
        for k in range(X-3, X+BW+5, 6): d.line([k, Y+17, k, Y+17+rr.randint(1, 4)], fill=(220,236,250))
    lx = X + BW + 1; d.line([lx, Y+17, lx, Y+20], fill=(60,40,20)); d.rectangle([lx-2, Y+20, lx+2, Y+25], fill=(255,214,90), outline=(70,46,20))
    return im, centros, Y + BH - 4     # imagem, centro de cada baia (x), pé do Pokémon deitado (y)

def toca_img():
    im = Image.new('RGBA', (140, 92)); d = ImageDraw.Draw(im); rr = random.Random(9)
    d.ellipse([4, 72, 136, 90], fill=(0,0,0,60))
    for a, b, c, e, col in ((0,10,140,88,(112,96,84)), (10,0,120,70,(136,118,102)), (28,4,90,40,(160,142,124)), (80,14,128,60,(124,108,94))):
        d.ellipse([a, b, c, e], fill=col)
    for _ in range(40): d.point([rr.randint(14, 126), rr.randint(8, 76)], fill=(92,78,68))
    d.pieslice([46, 38, 96, 100], 180, 360, fill=(36,28,26)); d.rectangle([46, 68, 96, 82], fill=(36,28,26))
    d.arc([44, 36, 98, 100], 180, 360, fill=(90,76,66), width=3)
    for rx, ry in ((36,76), (102,78), (40,82)): d.ellipse([rx, ry, rx+10, ry+7], fill=(128,114,100), outline=(84,72,62))
    return im
def buraco_img():
    im = Image.new('RGBA', (72, 40)); d = ImageDraw.Draw(im); rr = random.Random(4)
    d.ellipse([0, 4, 70, 38], fill=(176,132,80)); d.ellipse([6, 6, 64, 32], fill=(196,152,96))
    d.ellipse([20, 12, 50, 26], fill=(40,28,20)); d.ellipse([22, 13, 48, 21], fill=(64,44,30))
    for _ in range(30): d.point([rr.randint(2, 68), rr.randint(6, 36)], fill=(150,108,62))
    return im
