"""Bonecos originais do campo de prova: exploradora, jardineiro e a bolota companheira.

Cada quadro é montado de peças (pernas, tronco, braços, cabeça) em cinco vistas; as três do oeste são o espelho.
Ordem das direções, a mesma do motor do rancho: 0=S 1=SE 2=E 3=NE 4=N 5=NW 6=W 7=SW.
"""
import numpy as np

L, A = 24, 32            # quadro
PE_X, PE_Y = 12, 29      # âncora: entre os pés, na linha do chão
PERNA = 8                # altura da perna, da sola ao quadril

EXPLORADORA = {
    'o': '#3a2536', 'h': '#8a4b2f', 'H': '#b8693c', 'j': '#63301f',
    's': '#f6cda4', 'S': '#dd9f78', 'e': '#35243a', 'r': '#ee9a80',
    'c': '#2f9a93', 'C': '#57c2b0', 'd': '#1f6d72',
    'x': '#f2bd3f', 'X': '#ffdf7c', 'y': '#c98a24',
    'p': '#565a86', 'q': '#3d3f66', 'b': '#8d5a3a', 'B': '#61392a', 'm': '#a86a3d', 'M': '#7a4528',
}
JARDINEIRO = dict(EXPLORADORA, **{
    'h': '#e0b65a', 'H': '#f4d98a', 'j': '#b3853a',      # chapéu de palha no lugar do cabelo
    's': '#c98a62', 'S': '#a3674a', 'r': '#b56a52',
    'c': '#b06aa8', 'C': '#d295c6', 'd': '#7e4482',
    'x': '#f3ecd9', 'X': '#ffffff', 'y': '#c9bfa6',
    'p': '#5d7a4a', 'q': '#435a38', 'b': '#5b4a42', 'B': '#3d302c', 'm': '#5d7a4a', 'M': '#435a38',
})

CABECA = {
'S': """
....oooooo....
..oohhhhhhoo..
.ohhHHHHhhhho.
.ohHHHhhhhhho.
ohhHhhhhhhhhho
ohhhhjhhhjhhho
ohhjjsjjsjjhho
ohjssssssssjho
ohjseesseesjho
.ojseesseesjo.
.ojrssssssrjo.
..ojssssssjo..
...ooSSSSoo...
""",
'SE': """
....oooooo....
..oohhhhhhoo..
.ohhhHHHHhhho.
.ohhHHHhhhhho.
ohhhHhhhhhhhho
ohhhhhhjhhhjho
ohhhhjjsjjsjho
ohhhjsssssssjo
ohhjjssseesseo
.ohjsssseesseo
.ohjjrssssssro
..ojjSsssssso.
...oooSSSSoo..
""",
'E': """
....oooooo....
..oohhhhhhoo..
.ohhhhHHHhhho.
.ohhhHHHHhhho.
ohhhhHHhhhhhho
ohhhhhhhhhjhho
ohhhhhhhjjsjjo
ohhhhjhjsssso.
ohhhjsjsssesso
.ohhjSsssesso.
.ohhjjsssrsso.
..ohhjSsssso..
...oooSSSoo...
""",
'NE': """
....oooooo....
..oohhhhhhoo..
.ohhhhHHHhhho.
.ohhhHHHHhhho.
ohhhhHHhhhhhho
ohhhhhhhhhhhho
ohhhhhhhhhhhjo
ohhhhhhhhhjhjo
ohhjhhhhjhjsso
.ohhhhhhhhjsso
.ohjhhjhhjjso.
..ojjhhjjoSo..
...oojjoooo...
""",
'N': """
....oooooo....
..oohhhhhhoo..
.ohhhHHHHhhho.
.ohhHHHHHHhho.
ohhhHHhhHHhhho
ohhhhhhhhhhhho
ohhhhhhhhhhhho
ohhhhhhhhhhhho
ohhjhhhhhhjhho
.ohhhjhhjhhho.
.ohjhhjjhhjho.
..ojjhhhhjjo..
...oojjjjoo...
""",
}

# chapéu do jardineiro: troca as primeiras linhas da cabeça
CHAPEU = {
'S': """
.....oooooo.....
...oohHHHHhoo...
...ohHHHHhhho...
..ohhHHhhhhhho..
..oxxxxxxxxxxo..
.ohHHHhhhhhhhjo.
ohHHHhhhhhhhhhjo
ojjhhhhhhhhhhjjo
.oojjjjjjjjjjoo.
""",
}
for k in ('SE', 'E', 'NE', 'N'):
    CHAPEU[k] = CHAPEU['S']

TRONCO = {
'S': """
..oyxxxxyo..
.ocXxxxxxco.
.occCcccddo.
.ocCccccddo.
.ocCcccmddo.
.oMmmmmMMdo.
..oqppppqo..
""",
'SE': """
..oyxxxxyo..
.ocxXxxxxo..
.occCccccdo.
.occCccccdo.
.odcCccmmdo.
.oMMmmmmmMo.
..oqppppqo..
""",
'E': """
...oyxxxo...
..oyxXxxxo..
..occCcccdo.
..occCcccdo.
..odcCcccdo.
..oMmmmmmMo.
...oqpppqo..
""",
'NE': """
..oyyxxyyo..
.ocyxxxxyo..
.ocCccccddo.
.occcccdddo.
.occmmccddo.
.oMmmmmmMMo.
..oqppppqo..
""",
'N': """
..oyyxxyyo..
.ocyxxxxyco.
.occyxxycdo.
.occCyyccdo.
.ocCcccmmdo.
.oMmmmmmMMo.
..oqppppqo..
""",
}

def mapa(txt):
    return [l for l in txt.strip('\n').split('\n')]

def cola(G, txt, x, y):
    for j, l in enumerate(mapa(txt) if isinstance(txt, str) else txt):
        for i, c in enumerate(l):
            if c != '.' and 0 <= y + j < A and 0 <= x + i < L:
                G[y + j][x + i] = c

def perna(G, x, y, alt, bota, escura=False):
    """Uma perna de 4 px de largura que termina com a sola em y (inclusive)."""
    p, b = ('q', 'B') if escura else ('p', 'b')
    topo = y - alt + 1
    for j in range(topo, y + 1):
        cano = y - j
        dentro = (b if cano >= 1 and cano <= 3 else p) * 2
        linha = 'o' + dentro + 'o'
        if cano == 0: linha = '.oo.'
        cola(G, [linha], x, j)
    if bota:                                   # bico da bota para o lado em que anda
        d = 1 if bota > 0 else -1
        cx = x + 2 if d > 0 else x + 1
        cola(G, [b], cx + d, y - 1)
        cola(G, ['o'], cx + 2 * d, y - 1)
        cola(G, ['o'], cx + d, y)

def braco(G, x, y, atras=False, n=5):
    c = 'd' if atras else 'c'
    for j in range(n):
        m = ('s' if not atras else 'S') if j == n - 1 else c
        cola(G, ['o' + m + ('C' if m == 'c' else m) + 'o'], x, y + j)
    cola(G, ['.oo.'], x, y + n)

def quadro(vista, f, chapeu=False):
    """f: 0 parado/passagem, 1 passo com a perna A, 2 passagem, 3 passo com a perna B."""
    G = [['.'] * L for _ in range(A)]
    passo = f in (1, 3)
    s = 1 if f == 1 else -1 if f == 3 else 0
    dy = 1 if passo else 0                     # o corpo desce no apoio
    chao = PE_Y
    cx = PE_X
    # pernas
    if vista in ('S', 'N'):
        a, b = (0, 0) if not passo else ((0, -2) if s > 0 else (-2, 0))
        if vista == 'N': a, b = b, a
        pa = (cx - 4, chao + a); pb = (cx, chao + b)
        for (x, y), esc in sorted([(pa, a < 0), (pb, b < 0)], key=lambda q: q[0][1]):
            perna(G, x, y, PERNA + 1, 0, esc)
    elif vista == 'E':
        if passo:
            tras, frente = (cx - 6, chao - 1), (cx + 1, chao)
            perna(G, tras[0], tras[1], 6, 1, s > 0); perna(G, frente[0], frente[1], 6, 1, s < 0)
            cola(G, ['oqppqo'], cx - 3, chao - 7); cola(G, ['opppqpo'], cx - 4, chao - 6)
        else:
            perna(G, cx - 2, chao, PERNA + 1, 1, f == 2)
    else:                                      # diagonais
        k = 1 if vista == 'SE' else -1
        if passo:
            fr, tr = (cx + 1, chao if k > 0 else chao - 2), (cx - 5, chao - 2 if k > 0 else chao)
            ordem = [(tr, s > 0), (fr, s < 0)] if k > 0 else [(fr, s > 0), (tr, s < 0)]
            for (x, y), esc in ordem:
                perna(G, x, y, 8 if y == chao else 7, 1, esc)
        else:
            perna(G, cx - 4, chao, PERNA + 1, 0, True)
            perna(G, cx, chao, PERNA + 1, 1, False)
    # braços e tronco
    ty = chao - PERNA - 6 + dy
    bal = s
    if vista in ('S', 'N'):
        sin = 1 if vista == 'S' else -1
        cola(G, TRONCO[vista], cx - 6, ty)
        braco(G, cx - 8, ty + 1 - bal * sin, False, 5)
        braco(G, cx + 4, ty + 1 + bal * sin, True, 5)
    elif vista == 'E':
        braco(G, cx - 1 + 3 * (-bal), ty + 2, True, 4) if passo else None
        cola(G, TRONCO['E'], cx - 6, ty)
        braco(G, cx - 2 + 3 * bal, ty + 1, False, 5 if not passo else 4)
    elif vista == 'SE':
        braco(G, cx + 3 - bal, ty + 1, True, 4)
        cola(G, TRONCO['SE'], cx - 6, ty)
        braco(G, cx - 7 + 2 * bal, ty + 1, False, 5)
    else:
        braco(G, cx - 7 - bal, ty + 1, True, 4)
        cola(G, TRONCO['NE'], cx - 6, ty)
        braco(G, cx + 3 - 2 * bal, ty + 1, False, 5)
    # cabeça
    hy = ty - 12
    cola(G, CABECA[vista], cx - 7, hy)
    if chapeu:
        cola(G, CHAPEU[vista], cx - 8, hy - 3)
    return [''.join(r) for r in G]

def rgba(G, pal):
    o = np.zeros((len(G), len(G[0]), 4), np.uint8)
    for j, l in enumerate(G):
        for i, c in enumerate(l):
            if c != '.':
                h = pal[c]
                o[j, i] = (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
    return o

VISTAS = ['S', 'SE', 'E', 'NE', 'N']

def folha(faz):
    """8 linhas (direções) x 4 colunas (quadros)."""
    cinco = [[faz(v, f) for f in range(4)] for v in VISTAS]
    q = cinco[0][0].shape
    linhas = []
    for d in range(8):
        if d <= 4:
            linhas.append(np.concatenate(cinco[d], 1))
        else:
            e = cinco[8 - d]
            # espelho em torno da âncora (coluna PE_X fica entre os pixels 11 e 12)
            linhas.append(np.concatenate([e[f][:, ::-1] for f in (0, 3, 2, 1)], 1))
    return np.concatenate(linhas, 0), q

def exploradora(): return folha(lambda v, f: rgba(quadro(v, f), EXPLORADORA))
def jardineiro(): return folha(lambda v, f: rgba(quadro(v, f, True), JARDINEIRO))

# ---------- bolota ----------
BOLOTA = {'o': '#4a2b25', 'k': '#9a5f34', 'K': '#c58646', 'n': '#6f4128', 'u': '#f4d9a0', 'U': '#fff0c6', 'v': '#d3a566',
          'e': '#3a2430', 'r': '#ef9a74', 'f': '#5fae4b', 'F': '#93d468', 'g': '#36763a', 'a': '#a8653a', 'z': '#7a4428'}
CORPO = """
.......oo.......
......ogFo......
.....ogfFFo.....
......oogo......
....ooknkoo.....
...okKKkkkkoo...
..okKKkkkkkkno..
.okKKkknkkknkno.
.okkknkkkknkkno.
.onkkkknkkkknno.
.oonnnnnnnnnnoo.
..ouUUuuuuuuvo..
..ouUuuuuuuuvo..
..ouuuuuuuuvvo..
...ovuuuuuvvo...
....oovvvvoo....
......oooo......
"""
ROSTO = {
'S': [(5, 12, 'e'), (5, 13, 'e'), (10, 12, 'e'), (10, 13, 'e'), (4, 14, 'r'), (11, 14, 'r'), (7, 14, 'o'), (8, 14, 'o')],
'SE': [(8, 12, 'e'), (8, 13, 'e'), (12, 12, 'e'), (12, 13, 'e'), (7, 14, 'r'), (10, 14, 'o')],
'E': [(11, 12, 'e'), (11, 13, 'e'), (10, 14, 'r'), (12, 14, 'o')],
'NE': [(12, 12, 'e'), (12, 13, 'e')],
'N': [],
}
def quadro_bolota(v, f):
    G = [['.'] * L for _ in range(A)]
    passo = f in (1, 3); s = 1 if f == 1 else -1
    pes = {'S': (-5, 1), 'N': (-5, 1), 'E': (-3, 1), 'SE': (-5, 1), 'NE': (-4, 1)}[v]
    chao = PE_Y
    alto = 2 if passo else 0                   # pulinho: o corpo sobe, o pé de apoio fica
    for k, x in enumerate(pes):
        sobe = 2 if passo and (k == 0) == (s > 0) else 0
        cola(G, ['.oo.', 'oaao', 'ozzo', '.oo.'] , PE_X + x, chao - 3 - sobe)
    c = [list(l) for l in mapa(CORPO)]
    for x, y, q in ROSTO[v]: c[y][x] = q
    c = [''.join(l) for l in c]
    if passo: cola(G, c, PE_X - 8, chao - 18 - alto + 1)
    else: cola(G, c, PE_X - 8, chao - 18)
    return [''.join(r) for r in G]
def bolota(): return folha(lambda v, f: rgba(quadro_bolota(v, f), BOLOTA))

if __name__ == '__main__':
    import sys
    from PIL import Image
    fs = [exploradora()[0], jardineiro()[0], bolota()[0]]
    im = np.concatenate(fs, 1)
    bg = np.zeros((*im.shape[:2], 3), np.uint8); bg[:] = (122, 190, 98)
    a = im[..., 3:] // 255
    Image.fromarray(bg * (1 - a) + im[..., :3] * a).resize((im.shape[1] * 4, im.shape[0] * 4), 0).save(sys.argv[1])
