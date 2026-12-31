"""Bosque Escondido (Cut, entrada na Floresta): moitas fecham cada passagem, e as folhas de outono mostram a trilha certa."""
import sys, random, os
from base import *
from scipy import ndimage as nd
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/mapas/bosque-escondido'; os.makedirs(S, exist_ok=True)
GR = 'Purity Forest 30F-43F'; SO = paleta((.46, .58, .70), (0, 0, 6)); CAP = paleta((.74, .84, .96), (0, 0, 6), .95)
ter = Terreno().poe('grama', GR, 'G', paleta((.86, .93, .92)), 'gh').poe('mata', 'Water Maze', 'W', SO).poe('riacho', GR, 'A').poe('trilha', 'Sinister Woods', 'G', paleta((1.0, .92, 1.25), (14, 12, 22), .72), 'g').poe('capim', 'Water Maze', 'W', CAP, 'a', chave='G'); ter.salva(S, 'terreno-bosque')
pec = Pecas(); IT = lambda f: Image.open(f'{ASSET}/{f}.None.png').convert('RGBA')

def OURO(im):   # paleta de outono: só o verde da copa muda, o tronco fica
    a = np.array(im.convert('RGBA')).astype(float); v = a[..., 1] > a[..., 0] + 4; g = a[..., 1].copy(); a[v, 0] = np.clip(g[v] * 1.12 + 26, 0, 255); a[v, 1] = np.clip(g[v] * .80, 0, 255); a[v, 2] = np.clip(a[v, 2] * .35, 0, 255); return Image.fromarray(a.astype(np.uint8))

for n, s in (('arv_r1', .1), ('arv_r2', .1), ('arv_r3', .1), ('nmp_troncog', .4), ('nmp_troncog_e', .4), ('nmp_toco', .5), ('cerca_viva', .6), ('pedra_r', .42), ('p6', .4), ('p7', .4), ('p16', .4), ('folhas_r', 0), ('p8', 0), ('p9', 0), ('p11', 0), ('p13', 0), ('p10', 0), ('p12', 0), ('p15', 0), ('p19', 0), ('nmp_fern0', 0), ('nmp_fern1', 0), ('nmp_fern2', 0), ('nmp_fern3', 0), ('arb1', .5), ('arb3', .5)):
    im = peca(n).crop((0, 0, peca(n).width, peca(n).height)); b = im.getbbox(); w = b[2] - b[0]; h = b[3] - b[1]; pec.poe(n, im, ((w * (.3 if n[:3] == 'arv' else .84)), max(8, h * s)) if s else None)
for n in ('arv_r1', 'arv_r2'): pec.poe(n + '-ouro', OURO(peca(n)), (24, 9))
fr = peca('folhas_r'); pec.poe('folhas-novas', paleta((1.18, 1.32, .8), (18, 14, 0))(fr), (36, 14)); pec.poe('folhas-secas', paleta((.80, .74, .82))(fr), (36, 14)); pec.poe('folha-dourada', IT('Item/Herb_Yellow')); pec.salva(S, 'pecas-bosque')
W, H = 60, 42; D = Desenho(W, H, 9); c = D.chao
D.sala(9.5, 34, 5.5, 4); D.trilha([(3, 36), (9, 35)], 3); D.trilha([(13, 32), (18, 27), (23, 23.5)], 3.2); D.sala(28, 21.5, 7, 4.6)
D.trilha([(23, 18.6), (22, 17), (22, 10.5), (13, 10)], 3); D.sala(11.5, 10.5, 5, 3.6); D.trilha([(7.5, 12), (7.5, 21), (12, 24), (19, 25)], 2.8)       # volta oeste
D.trilha([(33.5, 24), (33.5, 31), (39, 34)], 3); D.sala(42.5, 34.6, 4.6, 3.4); D.trilha([(40, 37), (30, 37.4), (24.5, 35), (24.5, 25)], 2.8)     # volta sul
D.trilha([(33, 19.4), (37, 18.6), (37, 11.5), (44, 11.5), (46.4, 14.4)], 3); D.sala(47, 15, 3.6, 2.6); D.trilha([(51.5, 14.6), (52, 7.6)], 3); D.sala(52, 6.6, 5.2, 3.4)
D.firma(); par = ~c
ri = np.zeros_like(c); D.trilha([(60, 21), (52, 20.5), (45, 21), (41, 24), (40, 28), (43, 30.4), (48, 32), (49, 37), (50, 42)], 2.6, ri); ri = nd.binary_opening(ri, np.ones((2, 2)))
tr = np.zeros_like(c)
for p in ([(2, 36), (9, 34.6), (13, 32), (18, 27), (23, 23.5), (28, 21.5)], [(23, 18.6), (22, 17), (22, 10.5), (13, 10.5)], [(33.5, 24), (33.5, 31), (38, 33.6)], [(33, 19.4), (37, 18.6), (37, 11.5), (44, 11.5), (46.4, 14.4)]): D.trilha(p, 2.3, tr)
tr &= c; tr = nd.binary_opening(tr, np.ones((2, 2)))
m = Mapa(W, H, ter, pec, 'terreno-bosque', 'pecas-bosque'); r = random.Random(8); seco = par & ~ri
m.tiles('chao', camada(ter, 'trilha', np.ones_like(c), r, .1, np.ones_like(c))); m.tiles('capim', camada(ter, 'capim', ~tr, r, .12)); m.tiles('parede', camada(ter, 'mata', nd.binary_erosion(seco, np.ones((3, 3)), iterations=2, border_value=1), r, 0, np.ones_like(c))); m.tiles('agua', camada(ter, 'riacho', ri, r, 0))
m.pr = {'expedicao': 'bosque-escondido', 'nome': 'Bosque Escondido', 'golpe': 'cut', 'luz_ambiente': '#9fc0b4'}
# moitas que fecham as passagens (corredor de 3 tiles, na vertical). Perto delas a mata bloqueia rente
GATE = {'moita-oeste': (22.5, 13.8), 'moita-oeste-volta': (8, 17.6), 'moita-sul': (34, 28.6), 'moita-sul-volta': (25, 30), 'moita-leste': (37.5, 15.4), 'moita-fundo': (52.3, 11.6)}
YY, XX = np.mgrid[0:H, 0:W]; rente = np.zeros_like(c)
for x, y in GATE.values(): rente |= (abs(XX + .5 - x) < 4.5) & (abs(YY + .5 - y) < 3)
rente |= (XX > 42) & (XX < 50) & (YY > 6) & (YY < 13)   # a clareira do fundo passa perto da trilha: ali a mata também fecha rente
bloq = seco & (~nd.binary_dilation(c, np.ones((3, 3))) | rente); id0 = ter.idx if hasattr(ter, 'idx') else None; m.tiles('bloqueio', [[(m.tl[0][1][y][x] if bloq[y, x] else 0) for x in range(W)] for y in range(H)])
us = []
def fix(n, x, y, esp=0):
    if ri[min(H - 1, int(y - .1)), min(W - 1, int(x))]: return
    m.ob('pecas', peca=n, x=round(x * T), y=round(y * T), esp=esp); us.append((x * T, y * T, 16))
# mata do rancho em fileiras, sem cobrir as clareiras
ver = c | nd.binary_dilation(ri)
for j, y in enumerate(range(20, H * T + 90, 30)):
    for x in range(-10 + (25 if j % 2 else 0), W * T + 30, 50):
        px, py = x + r.randint(-7, 7), y + r.randint(-4, 4); cx, cy = min(max(px // T, 0), W - 1), min(py // T, H - 1)
        if ver[cy, cx] or ver[max(0, cy - 0), max(0, cx - 0)]: continue
        cob = ver[max(0, (py - 78) // T):max(1, (py - 8) // T + 1), max(0, (px - 28) // T):min(W, (px + 28) // T + 1)]
        if cob.size and cob.mean() > .34: continue
        if any(abs(px / T - x) < 2.5 and y - 2.6 < py / T < y + 5.4 for x, y in GATE.values()): continue   # nada de copa em cima das moitas
        m.ob('pecas', peca=r.choice(['arv_r1', 'arv_r2', 'arv_r3']), x=px, y=py)
# capim alto onde a mata fecha mas a copa não cobre: mostra que ali não passa
cob = np.zeros((H * T, W * T), bool)
for o in m.gr['pecas']:
    if o['peca'][:3] == 'arv': cob[max(0, o['y'] - 76):max(0, o['y'] - 4), max(0, o['x'] - 26):o['x'] + 26] = 1
def denso(x, y, n): m.ob('pecas', peca=n, x=round(x), y=round(y), esp=r.randint(0, 1))
for y in range(14, H * T, 20):
    for x in range(8 + (y // 20 % 2) * 11, W * T, 22):
        q = lambda dx, dy: (min(max(int((y + dy) // T), 0), H - 1), min(max(int((x + dx) // T), 0), W - 1))
        if cob[y - 8, x] or not bloq[q(0, -4)] or any(ri[q(a, b)] for a, b in ((-13, 0), (13, 0), (0, 6), (0, -22))): continue
        denso(x + r.randint(-3, 3), y + r.randint(-3, 3), r.choice(['nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern0', 'nmp_fern3', 'p6']))
PT = lambda nome, tipo, x, y, **k: m.ob('interacoes', nome=nome, tipo=tipo, x=round(x * T), y=round(y * T), props=k)
for k, (x, y) in GATE.items():
    m.ob('mudaveis', nome=k, peca='cerca_viva', x=round((x - .82) * T), y=round(y * T), props={'caixa': f'{(x - 2.2) * T:g},{(y - .8) * T:g},{4.4 * T:g},{.8 * T:g}'}); m.ob('mudaveis', nome=k, peca='cerca_viva', x=round((x + .82) * T), y=round((y + .06) * T), esp=1)
    PT(k, 'corta', x, y - .3, titulo='Cortar'); us.append((x * T, y * T, 44))
for n, x, y in (('nmp_troncog', 6.6, 32.4), ('pedra_r', 13, 37), ('nmp_toco', 27.6, 21.4), ('nmp_troncog_e', 30.6, 24.6), ('p6', 31.4, 18.8),
                ('folhas_r', 35, 20.4), ('folhas_r', 38.6, 18.6), ('folhas_r', 41.6, 11.4), ('nmp_troncog', 9.6, 9.2), ('p7', 14.4, 12.6), ('arb1', 44.6, 36.6),
                ('arv_r1-ouro', 52, 5.2), ('arv_r2-ouro', 55.4, 5.4), ('arv_r2-ouro', 48.6, 5.4)): fix(n, x, y)
# três montes de folhas: só um tem folha recém caída, mais clara
for k, peca_, x, y in (('monte-1', 'folhas-secas', 49, 8.2), ('monte-2', 'folhas-secas', 52.2, 7.4), ('monte-3', 'folhas-novas', 55, 8.4)):
    fix(peca_, x, y); us.append((x * T, y * T, 30))
    if peca_ == 'folhas-novas': PT(k, 'tesouro', x, y + .5, titulo='Procurar', item='folha-dourada', peca='folha-dourada', fx='folhas'); m.ob('mudaveis', nome='folha', peca='folha-dourada', x=-60, y=-60, props={'item': 'folha-dourada'})
    else: PT(k, 'vazio', x, y + .5, titulo='Procurar', texto='Só folhas secas, caídas faz tempo.')
PT('chegada', 'chegada', 5.4, 35.6); PT('abertura', 'superficie', 3.6, 35.9, titulo='Voltar para a Floresta')
for k, x, y, t in (('pista-toco', 28.6, 22.4, 'Tem folha alaranjada no chão, mas nenhuma árvore daqui é dessa cor. De onde ela veio?'), ('pista-flores', 11.6, 11.6, 'Só flores amarelas por aqui. Nenhuma folha seca chegou deste lado.'),
                   ('pista-riacho', 42.4, 33.6, 'O riacho traz uma folha alaranjada. Ele desce do lado leste.'), ('pista-arvores', 52, 9.6, 'As folhas velhas escurecem no chão. As que acabaram de cair ainda são claras.')):
    PT(k, 'pista', x, y, titulo='Observar', texto=t); us.append((x * T, y * T, 24))
for i, (x, y) in enumerate(((36.2, 19.6), (37.2, 12.6), (51.6, 13.4))): PT(f'folhas-{i}', 'nota', x, y)
us += [(5.4 * T, 35.6 * T, 30), (3.6 * T, 35.9 * T, 24)]
for x, y in ((8.6, 11.6), (11.4, 12.8), (13.6, 9.4), (10.6, 8.6), (13, 11)): fix('p13', x, y)          # clareira oeste: flores amarelas
for x, y in ((40.6, 35), (42, 33), (45.6, 35.2), (43.4, 36.6), (40.6, 36.6)): fix('p11', x, y)            # clareira sul: flores vermelhas
for x, y in ((50, 9.4), (54, 9.6), (56, 7)): fix('p8', x, y)
liv = c & ~nd.binary_dilation(ri) & ~tr
for lst, n, dm in ((['nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern3', 'p7', 'arb3', 'p6'], 34, 40), (['p10', 'p12', 'p15', 'p19', 'p9', 'p13'], 60, 24)):
    for nm, x, y in espalha(D, liv, lst, n, dm, r, us, par, 1.6): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
for x, y, rx, ry, f in ((9.5, 34, 8, 6, .8), (28, 21.5, 10, 7.5, .95), (11.5, 10.5, 7, 5.5, .7), (44, 34, 8, 6, .7), (47, 15, 5.5, 4.5, .6), (52, 7, 9, 6.5, 1.0)): m.ob('luz', x=x * T, y=y * T, rx=rx * T, ry=ry * T, props={'forca': float(f)})
m.salva(S + '/bosque.tmx')
