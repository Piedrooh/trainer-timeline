"""CONCEPT: Bosque Escondido (Cut, entrada na Floresta). Proposta para validação; não tem motor nem preview."""
import sys, random, os
from base import *
from scipy import ndimage as nd
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/conceitos/bosque-escondido'; os.makedirs(S, exist_ok=True)
GR = 'Purity Forest 30F-43F'; SO = paleta((.46, .58, .70), (0, 0, 6)); CAP = paleta((.74, .84, .96), (0, 0, 6), .95)
ter = Terreno().poe('grama', GR, 'G', paleta((.86, .93, .92)), 'gh').poe('mata', 'Water Maze', 'W', SO).poe('riacho', GR, 'A').poe('trilha', 'Sinister Woods', 'G', paleta((1.0, .92, 1.25), (14, 12, 22), .72), 'g').poe('capim', 'Water Maze', 'W', CAP, 'a', chave='G'); ter.salva(S, 'terreno-bosque')
pec = Pecas(); IT = lambda f: Image.open(f'{ASSET}/{f}.None.png').convert('RGBA')

def OURO(im):   # paleta de outono: só o verde da copa muda, o tronco fica
    a = np.array(im.convert('RGBA')).astype(float); v = a[..., 1] > a[..., 0] + 4; g = a[..., 1].copy(); a[v, 0] = np.clip(g[v] * 1.12 + 26, 0, 255); a[v, 1] = np.clip(g[v] * .80, 0, 255); a[v, 2] = np.clip(a[v, 2] * .35, 0, 255); return Image.fromarray(a.astype(np.uint8))

for n, s in (('arv_r1', .1), ('arv_r2', .1), ('arv_r3', .1), ('nmp_troncog', .4), ('nmp_troncog_e', .4), ('nmp_toco', .5), ('cerca_viva', .6), ('pedra_r', .42), ('p6', .4), ('p7', .4), ('p16', .4), ('folhas_r', 0), ('p8', 0), ('p9', 0), ('p11', 0), ('p13', 0), ('p10', 0), ('p12', 0), ('p15', 0), ('p19', 0), ('nmp_fern0', 0), ('nmp_fern1', 0), ('nmp_fern2', 0), ('nmp_fern3', 0), ('arb1', .5), ('arb3', .5)):
    im = peca(n).crop((0, 0, peca(n).width, peca(n).height)); b = im.getbbox(); w = b[2] - b[0]; h = b[3] - b[1]; pec.poe(n, im, ((w * (.3 if n[:3] == 'arv' else .84)), max(8, h * s)) if s else None)
for n in ('arv_r1', 'arv_r2'): pec.poe(n + '-ouro', OURO(peca(n)), (24, 9))
pec.poe('folha-dourada', IT('Item/Herb_Yellow')); pec.salva(S, 'pecas-bosque')
W, H = 60, 42; D = Desenho(W, H, 9); c = D.chao
D.sala(9.5, 34, 5.5, 4); D.trilha([(3, 36), (9, 35)], 3); D.trilha([(13, 32), (18, 27), (23, 23.5)], 3.2); D.sala(28, 21.5, 7, 5)
D.trilha([(24, 18), (19, 12), (13, 10)], 3); D.sala(11.5, 10.5, 5, 3.6); D.trilha([(8, 13), (7.5, 19), (12, 23), (20, 24)], 2.8)       # volta oeste
D.trilha([(32, 25), (36, 31), (42, 34)], 3); D.sala(44, 34, 5.6, 3.8); D.trilha([(40, 36.5), (30, 37), (24, 32), (24.5, 26)], 2.8)     # volta sul
D.trilha([(33, 18.5), (39, 15), (45, 15)], 3.2); D.sala(46, 15, 3.4, 2.8); D.trilha([(47, 14), (49.5, 10)], 3); D.sala(50, 7.6, 5.6, 4)
D.firma(); par = ~c
ri = np.zeros_like(c); D.trilha([(60, 21), (52, 20.5), (43, 20), (39.5, 23.5), (38.5, 28), (41, 31.5), (43, 34), (46, 38), (47, 42)], 2.6, ri); ri = nd.binary_opening(ri, np.ones((2, 2)))
tr = np.zeros_like(c)
for p in ([(2, 36), (9, 34.6), (13, 32), (18, 27), (23, 23.5), (28, 21.5)], [(24, 18), (19, 12), (13, 10.5)], [(32, 25), (36, 31)], [(33, 18.5), (39, 15), (45, 15)]): D.trilha(p, 2.3, tr)
tr &= c; tr = nd.binary_opening(tr, np.ones((2, 2)))
m = Mapa(W, H, ter, pec, 'terreno-bosque', 'pecas-bosque'); r = random.Random(8); seco = par & ~ri
m.tiles('chao', camada(ter, 'trilha', np.ones_like(c), r, .1, np.ones_like(c))); m.tiles('capim', camada(ter, 'capim', ~tr, r, .12)); m.tiles('parede', camada(ter, 'mata', nd.binary_erosion(seco, np.ones((3, 3)), iterations=2, border_value=1), r, 0, np.ones_like(c))); m.tiles('agua', camada(ter, 'riacho', ri, r, 0))
m.pr = {'expedicao': 'bosque-escondido', 'nome': 'Bosque Escondido', 'golpe': 'cut', 'luz_ambiente': '#9fc0b4', 'estado': 'concept'}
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
        m.ob('pecas', peca=r.choice(['arv_r1', 'arv_r2', 'arv_r3']), x=px, y=py)
for n, x, y in (('nmp_troncog', 6.6, 32.4), ('pedra_r', 13, 37), ('nmp_toco', 28, 21.6), ('nmp_troncog_e', 31.6, 25.4), ('pedra_r', 23, 20.4), ('p6', 34, 22.4),
                ('cerca_viva', 22.6, 16.4), ('cerca_viva', 33.6, 27.4), ('cerca_viva', 36.4, 17), ('cerca_viva', 4.6, 36), ('cerca_viva', 48.4, 12.4),
                ('folhas_r', 35, 19.6), ('folhas_r', 43.4, 14.6), ('nmp_troncog', 9.6, 9.2), ('p7', 14.4, 12.6), ('pedra_r', 47.6, 34), ('arb1', 41, 36.4), ('folhas_r', 47.6, 9.8), ('folhas_r', 52.8, 9.6),
                ('arv_r1-ouro', 50, 6.9), ('folha-dourada', 50, 8.2), ('arv_r2-ouro', 53.6, 6.4), ('arv_r2-ouro', 46.4, 6.6)): fix(n, x, y)
for x, y in ((8.6, 11.6), (11.4, 12.4), (13.6, 9.4), (10.6, 8.6), (13, 11)): fix('p13', x, y)          # clareira oeste: flores amarelas
for x, y in ((40.6, 34), (43, 32.2), (46.6, 36.2), (44.4, 36.6), (42, 37)): fix('p11', x, y)            # clareira sul: flores vermelhas
for x, y in ((48, 7.2), (52, 7.4), (49.2, 10), (51.6, 10.2)): fix('p8', x, y)
liv = c & ~nd.binary_dilation(ri) & ~tr
for lst, n, dm in ((['nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern3', 'p7', 'arb3', 'p6'], 34, 40), (['p10', 'p12', 'p15', 'p19', 'p9', 'p13'], 60, 24)):
    for nm, x, y in espalha(D, liv, lst, n, dm, r, us, par, 1.6): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
for x, y, rx, ry, f in ((9.5, 34, 8, 6, .8), (28, 21.5, 10, 7.5, .95), (11.5, 10.5, 7, 5.5, .7), (44, 34, 8, 6, .7), (46, 15, 5, 4.5, .6), (50, 7.6, 9, 6.5, 1.0)): m.ob('luz', x=x * T, y=y * T, rx=rx * T, ry=ry * T, props={'forca': float(f)})
m.salva(S + '/bosque.tmx')
