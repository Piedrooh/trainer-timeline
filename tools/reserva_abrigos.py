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
        if mo.get('npc') or mo.get('n') or mo.get('v'): continue   # nadadores boiam e voadores dormem nos galhos
        esp = mo['r'].split(' · ')[-1]
        if esp in GRANDES: out.setdefault('_grandes', {}).setdefault(mo['a'], []).append((mo['r'], GRANDES[esp])); continue
        k = mo.get('k') or 1; z = mo.get('z') or mo.get('i') or [24, 32]
        w = max(48, round(max((mo.get('lw') or 20) * k * 1.25, z[0] * k * .9)) + 12)   # baia do tamanho do Pokémon deitado
        h = round(z[1] * k) + 6
        out.setdefault(mo['a'], []).append((mo['r'], w, h))
    return out

def estabulo(larguras, est, seed=1, extra=0):   # extra: parede mais alta para Pokémon grandes
    E = ESTILO[est]; BW = sum(larguras); rr = random.Random(seed)
    im = Image.new('RGBA', (BW + 12, ALTO + extra + 6)); d = ImageDraw.Draw(im); X, Y = 6, 5; BH = ALTO + extra - 6; P = 30 + extra
    d.rectangle([X+3, Y+BH-1, X+BW+4, Y+BH+3], fill=(0,0,0,70))
    d.rectangle([X+3, Y+14, X+BW-3, Y+P], fill=E['parede'])
    if E['pedra']:
        for yy in range(Y+14, Y+P, 5):
            off = 0 if (yy // 5) % 2 else 5
            for k in range(X+3+off, X+BW-3, 10): d.rectangle([k, yy, min(k+9, X+BW-3), yy+4], outline=E['linha'])
    else:
        for k in range(X+3, X+BW-3, 8): d.line([k, Y+14, k, Y+P], fill=E['linha'])
        d.line([X+3, Y+22, X+BW-3, Y+22], fill=E['luz'])
        if extra: d.line([X+3, Y+22+extra//2, X+BW-3, Y+22+extra//2], fill=E['luz'])
    d.rectangle([X+2, Y+P, X+BW-2, Y+BH-1], fill=(214,178,92))
    for _ in range(BW * 3):
        px = rr.randint(X+3, X+BW-4); py = rr.randint(Y+P+1, Y+BH-2)
        d.line([px, py, px + rr.choice((-2, 2)), py-1], fill=rr.choice([(186,148,70),(236,204,120),(200,160,80)]))
    x = X; centros = []
    for i, sw in enumerate(larguras):
        cx = x + sw // 2; centros.append(cx)
        d.ellipse([x+5, Y+P+3, x+sw-5, Y+BH-2], fill=(196,156,72)); d.ellipse([x+7, Y+P+4, x+sw-7, Y+BH-5], fill=(226,192,108))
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

GRUPOS = {'estab1': ['floresta', 'campo', 'jardim', 'dojo'], 'estab2': ['escura', 'lago', 'usina'], 'estab3': ['montanha', 'neve', 'vale', 'vulcao']}
NOMES_ESTAB = {'estab1': 'Estábulos I', 'estab2': 'Estábulos II', 'estab3': 'Estábulos III'}
def fileiras(mor, areas, cap=650, gap=6):
    """Empacota as baias em fileiras de até cap px. Cada fileira tem trechos por área (estilo da área)."""
    rows = [[]]; usado = 0
    for a in areas:
        for t in sorted(mor.get(a, []), key=lambda t: t[2]):
            extra_gap = gap if (rows[-1] and rows[-1][-1][0] != a) else 0
            if usado + t[1] + extra_gap + 12 > cap: rows.append([]); usado = 0; extra_gap = 0
            if not rows[-1] or rows[-1][-1][0] != a: rows[-1].append((a, [])); usado += extra_gap + 12
            rows[-1][-1][1].append(t); usado += t[1]
    return rows

# ---------- onde cada um dorme (direcional do Bruno, 29/12) ----------
# espécie -> (área ou mapa de dormir, jeito de dormir)
DORME = [   # '*' = na própria área
 (['Tauros', 'Wyrdeer', 'Mudsdale', 'Rapidash', 'Mamoswine', 'Ampharos', 'Silvally', 'Porygon-Z'], 'celeiro', 'baia'),
 (['Umbreon', 'Manectric', 'Lycanroc', 'Zygarde'], 'celeiro', 'guarda'),
 (['Aegislash'], 'celeiro', 'vigia'),
 (['Corvisquire', 'Swellow', 'Togekiss', 'Unfezant', 'Rufflet', 'Ambipom', 'Simisage', 'Thwackey', 'Primeape'], '*', 'arvore'),
 (['Naganadel'], 'escura', 'pendurado'),
 (['Joltik'], 'floresta', 'tronco'), (['Gimmighoul'], 'escura', 'tronco'),
 (['Heracross', 'Scizor'], 'floresta', 'encosto'),
 (["Farfetch'd"], 'dojo', 'pe'),
 (['Meganium', 'Sunflora', 'Roserade', 'Floette', 'Florges', 'Kirlia', 'Lilligant', 'Hydrapple', 'Chesnaught'], 'jardim', 'flor'),
 (['Snivy', 'Sprigatito', 'Munna', 'Meowstic'], 'jardim', 'mato'),
 (['Salamence', 'Tyrantrum', 'Goodra', 'Axew', 'Deino', 'Sneasler'], 'montanha', 'pedra'),
 (['Lucario', 'Kingambit'], 'montanha', 'lider'),
 (['Politoed', 'Greninja', 'Empoleon', 'Samurott', 'Quaquaval', 'Clawitzer', 'Dratini'], 'lago', 'margem'),
 (['Pikachu', 'Minun', 'Pawmi'], 'usina', 'gerador'),
 (['Melmetal', 'Miraidon'], 'usina', 'torre'),
 (['Ninetales'], 'neve', 'isolada'),
 (['Clodsire', 'Skuntank'], 'escura', 'margem'),
 (['Golett'], 'vale', 'areia'),
 (['Darmanitan'], 'vale', 'zen'),
 (['Garchomp'], 'vale', 'pedras'),
 (['Krookodile'], 'vale', 'palmeira'),
]
NOMES_DORME = {'celeiro': 'Celeiro'}
def dorme_de(esp):
    for lst, lugar, tipo in DORME:
        if any(n in esp for n in lst): return lugar, tipo
    return None, None
def lugar_de(esp): return dorme_de(esp)[0]
def quem_dorme():
    """lugar -> [(rótulo, largura da cama, altura, jeito)] na ordem da página."""
    f = 'previa/rancho.html' if os.path.exists('previa/rancho.html') else 'rancho.html'
    if not os.path.exists(f): return {}
    s = open(f).read(); m = re.search(r'id="reserva-dados">(.*?)</script>', s, re.S)
    if not m: return {}
    out = {}
    for mo in json.loads(m.group(1))['mons']:
        if mo.get('npc') or mo.get('n'): continue
        l, tipo = dorme_de(mo['r'].split(' · ')[-1])
        if not l: continue
        if l == '*': l = mo['a']
        k = mo.get('k') or 1; z = mo.get('z') or mo.get('i') or [24, 32]
        w = max(36, round(max((mo.get('lw') or 20) * k * 1.25, z[0] * k * .9)) + 6); h = round(z[1] * k) + 6
        out.setdefault(l, []).append((mo['r'], w, h, tipo))
    return out

def cama(tipo, w, h):
    """Cama provisória de cada Pokémon (até chegar o pacote): devolve imagem e onde fica o pé do Pokémon (y)."""
    rr = random.Random(w * 31 + h)
    if tipo == 'caverna':   # boca de caverna na rocha, do tamanho do Pokémon
        W_, H_ = w + 16, h + 22; im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
        d.ellipse([0, 4, W_ - 1, H_ - 1], fill=(112, 100, 92)); d.ellipse([4, 0, W_ - 5, H_ - 10], fill=(140, 126, 114))
        d.ellipse([W_ * .2, 2, W_ * .55, H_ * .35], fill=(164, 150, 136))
        for _ in range(W_ // 3): d.point([rr.randint(4, W_ - 5), rr.randint(4, H_ - 8)], fill=(96, 86, 78))
        aw = w * .8; d.pieslice([W_ / 2 - aw / 2, H_ * .28, W_ / 2 + aw / 2, H_ + H_ * .55], 180, 360, fill=(40, 32, 30))
        d.rectangle([W_ / 2 - aw / 2, H_ * .28 + (H_ * .55 + H_ * .72) / 2 - 2, W_ / 2 + aw / 2, H_ - 3], fill=(40, 32, 30))
        return im, H_ - 4
    if tipo == 'tocas':     # buraco cavado com terra em volta
        W_, H_ = w + 8, max(22, h // 2 + 10); im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
        d.ellipse([0, 0, W_ - 1, H_ - 1], fill=(170, 126, 76)); d.ellipse([4, 2, W_ - 5, H_ - 4], fill=(120, 84, 50)); d.ellipse([8, 5, W_ - 9, H_ - 7], fill=(70, 48, 30))
        for _ in range(W_ // 2): d.point([rr.randint(1, W_ - 2), rr.randint(1, H_ - 2)], fill=(150, 108, 62))
        return im, H_ - 5
    if tipo == 'ninhos':    # ninho de galhos e folhas
        W_, H_ = w + 6, max(18, h // 3 + 12); im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
        d.ellipse([0, 0, W_ - 1, H_ - 1], fill=(120, 82, 46)); d.ellipse([4, 3, W_ - 5, H_ - 4], fill=(176, 140, 80))
        for _ in range(W_):
            x = rr.randint(0, W_ - 4); y = rr.randint(0, H_ - 2); d.line([x, y, x + rr.randint(2, 5), y + rr.choice((-1, 0, 1))], fill=rr.choice([(96, 64, 34), (140, 100, 56), (80, 120, 50)]))
        return im, H_ - 4
    # beira: cama de juncos e folhas na margem
    W_, H_ = w + 6, max(18, h // 3 + 12); im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, W_ - 1, H_ - 1], fill=(92, 120, 70)); d.ellipse([3, 2, W_ - 4, H_ - 3], fill=(150, 168, 96))
    for _ in range(W_ // 2):
        x = rr.randint(1, W_ - 2); d.line([x, rr.randint(1, H_ - 2), x + rr.choice((-2, 2)), rr.randint(1, H_ - 2)], fill=rr.choice([(70, 100, 52), (190, 196, 120)]))
    return im, H_ - 4

# grupos dentro de cada lugar (quem dorme perto de quem) e a região do mapa de cada grupo (px)
GRUPO = {
 'ninhos': {'aves': ['Corvisquire', 'Swellow', 'Togekiss', 'Unfezant', 'Rufflet', "Farfetch'd", 'Talonflame'],
            'macacos': ['Ambipom', 'Simisage', 'Thwackey', 'Primeape'],
            'flores': ['Sunflora', 'Roserade', 'Floette', 'Florges', 'Lilligant', 'Hydrapple', 'Kirlia', 'Munna'],
            'insetos': ['Heracross', 'Scizor', 'Joltik'],
            'grama': ['Snivy', 'Sprigatito', 'Meowstic', 'Chesnaught']},
 'tocas': {'amigos': ['Pikachu', 'Minun', 'Pawmi']},
}
ZONAS = {
 'ninhos': {'aves': (64, 30, 330, 176), 'macacos': (410, 30, 644, 160), 'flores': (64, 222, 310, 368), 'insetos': (356, 236, 476, 368), 'grama': (524, 214, 648, 368)},
 'tocas': {'amigos': (64, 50, 300, 170), '_': (330, 40, 650, 368)},
 'caverna': {'_': (56, 36, 650, 368)}, 'beira': {'_': (40, 140, 664, 368)},
}
def grupo_de(lugar, esp):
    for g, lst in GRUPO.get(lugar, {}).items():
        if any(n in esp for n in lst): return g
    return '_'

def cama_flor(w, h):
    """Canteiro de flores amassado, onde dormem os Pokémon de flor."""
    rr = random.Random(w * 17 + h); W_, H_ = w + 10, max(18, h // 3 + 14)
    im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, W_ - 1, H_ - 1], fill=(88, 140, 62)); d.ellipse([4, 3, W_ - 5, H_ - 4], fill=(108, 160, 74))
    cores = [(236, 120, 150), (250, 220, 90), (240, 240, 250), (190, 140, 230), (250, 160, 80)]
    for _ in range(W_ // 2):
        x, y = rr.randint(2, W_ - 4), rr.randint(2, H_ - 4); c = rr.choice(cores)
        d.point([(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)], fill=c); d.point([x, y - 1], fill=(60, 110, 46))
    return im, H_ - 4

def cama_grama(w, h):
    """Cama de capim alto amassado."""
    rr = random.Random(w * 23 + h); W_, H_ = w + 8, max(18, h // 3 + 12)
    im = Image.new('RGBA', (W_, H_)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, W_ - 1, H_ - 1], fill=(70, 112, 50)); d.ellipse([4, 3, W_ - 5, H_ - 4], fill=(132, 150, 80))
    for _ in range(W_):
        x = rr.randint(1, W_ - 2); y = rr.randint(1, H_ - 2); d.line([x, y, x + rr.choice((-1, 0, 1)), y - rr.randint(2, 4)], fill=rr.choice([(60, 100, 44), (150, 170, 90), (96, 132, 60)]))
    return im, H_ - 4
