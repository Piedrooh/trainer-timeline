"""Gruta da Nascente: primeira montagem dos dois mapas (gruta e câmara da nascente). Depois disto o TMX é a fonte: edite no Tiled e rode exporta.py."""
import sys, random, os
from base import *
from scipy import ndimage as nd
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/mapas/gruta-da-nascente'; os.makedirs(S, exist_ok=True)
FUNDO = paleta((.40, .76, 1.04), (0, 10, 36)); CAPIM = paleta((.50, .74, 1.05), (0, 4, 22), .72); PLANTA = paleta((.62, 1.02, 1.0), (0, 10, 22), 1.15); PEDRA = paleta((.62, .92, 1.12), (0, 6, 22)); CLARA = paleta((.95, 1.45, 1.05), (10, 22, 26), 1.35)
ST = 'Mt. Steel 01F - 05F'
ter = Terreno().poe('chao', ST, 'G', FUNDO, 'gh').poe('parede', ST, 'W', FUNDO, 'ab').poe('corrente', ST, 'A', paleta((.62, .92, 1.08), (0, 4, 14))).poe('capim', 'Water Maze', 'W', CAPIM, 'a', chave='G')
ter.salva(S, 'terreno-gruta')
pec = Pecas()
for n in ('nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern3', 'p10', 'p12', 'p15', 'p19', 'p25', 'p26', 'p27'): pec.poe(n, PLANTA(peca(n)))
for n in ('nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern3', 'p15', 'p12'): pec.poe(n + '-clara', CLARA(peca(n)))
for n, a in (('pedra_r', .42), ('pedra_ard', .42), ('rocha_grande', .45), ('pedra_alta', .4), ('p2', .5), ('p5', .4), ('p23', .4), ('cav_pilar', .3), ('cav_pilar_p', .4), ('p33', .55)):
    im = PEDRA(peca(n)); b = im.getbbox(); w = b[2] - b[0]; h = b[3] - b[1]; pec.poe(n, im, (w * .84, max(8, h * a)))
pec.poe('p3', PEDRA(peca('p3')))
pec.salva(S, 'pecas-gruta')

W, H = 66, 46
D = Desenho(W, H, 7); c = D.chao
R = random.Random(11)
# --- salas ---
POCO = (53, 12); MEIO = (34, 23); FENDAS = (13, 20)
D.sala(*POCO, 9.5, 7); D.sala(*MEIO, 6.5, 4.6); D.sala(*FENDAS, 8.2, 6.2)
D.sala(56, 30, 5, 4); D.sala(40, 38, 6.5, 4); D.sala(20, 37, 7, 4.3); D.sala(31, 9, 5, 3.6)
# --- gargantas: a corrente enche o corredor de parede a parede ---
G1 = [(38, 22), (42, 20), (45, 17), (48, 14.5)]; G2 = [(19, 21), (23.5, 23.5), (28, 23.5)]
D.trilha(G1, 4.2); D.trilha(G2, 4.2)
# --- galerias calmas ---
D.trilha([(55, 17), (57, 23), (56, 28)], 4); D.trilha([(53, 32), (48, 37), (43, 38)], 4)            # sul: poço -> samambaias -> salão de baixo
D.trilha([(37, 36), (35, 31), (34.5, 26)], 3.6)                                                     # sobe para o salão do meio
D.trilha([(35, 39), (28, 40), (24, 38)], 3.8); D.trilha([(16, 35), (11.5, 31), (12, 25)], 3.6)      # sudoeste: volta comprida até as fendas
D.trilha([(35, 20), (35, 15), (32.5, 11)], 3.4); D.trilha([(27, 8), (21, 8), (18, 11.5), (16.5, 15.5)], 3.4)   # norte: fenda das pedras
# --- as três fendas atrás das plantas ---
D.trilha([(7, 17), (5.5, 12.5), (5.5, 8.5)], 2.6); D.sala(5.5, 7, 2.9, 2.3, 0)       # verdadeira
D.trilha([(6.5, 23.5), (4, 27)], 2.6); D.sala(5, 29.5, 2.6, 2.4, 0)            # toca de baixo
D.trilha([(12.4, 15), (12.4, 11)], 2.6); D.sala(12.2, 9, 2.2, 1.9, 0)        # toca de cima
D.firma()
par = ~c
# --- corrente ---
cor = np.zeros_like(c); RIO = [(11, 20.5), (15, 20), (19, 21), (23.5, 23.5), (28, 23.5), (33, 22.5), (38, 22), (42, 20), (45, 17), (48, 14.5), (52, 12.5)]
D.trilha(RIO, 3.1, cor); 
for g in (G1, G2): D.trilha(g[1:-1] if len(g) > 3 else [(21, 22), (23.5, 23.5), (26, 23.5)], 6, cor)
D.sala(11, 20.3, 2.6, 1.9, .1, cor); D.sala(53, 12.3, 3.2, 2.2, .1, cor)
ATR = [(24.5, 42), (24.5, 34)]; D.trilha([(20.5, 33.5), (20.5, 41.5)], 2.6, cor)     # corrente que atravessa o salão do sudoeste
cor &= c
for _ in range(3):
    q = cor.copy()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if cor[y, x] and (cor[y - 1, x] or par[y - 1, x]) + (cor[y + 1, x] or par[y + 1, x]) == 0 or cor[y, x] and (cor[y, x - 1] or par[y, x - 1]) + (cor[y, x + 1] or par[y, x + 1]) == 0: q[y, x] = 0
    cor = q
# --- musgo ---
mus = np.zeros_like(c)
for x, y, rx, ry in ((47.5, 9, 3.5, 2.6), (59, 15, 2.6, 3), (56, 29.5, 4, 3), (57, 22, 2, 3), (41, 38.5, 4.6, 2.6), (47, 37, 2.4, 1.6), (31, 9, 3.6, 2.2), (15.5, 38, 2.6, 2.2), (26, 38, 2.4, 2), (35, 31, 1.6, 2.6), (30.5, 21, 2, 1.4), (17.5, 16.5, 2.4, 1.4), (8, 24, 2.2, 1.3), (6, 10, 2, 3.2), (12, 31, 1.6, 2.4)): D.sala(x, y, rx, ry, .2, mus)
mus &= c & ~nd.binary_dilation(cor); mus = nd.binary_opening(mus, np.ones((2, 2)))
m = Mapa(W, H, ter, pec, 'terreno-gruta', 'pecas-gruta')
m.pr = {'expedicao': 'gruta-da-nascente', 'nome': 'Gruta da Nascente', 'golpe': 'dive', 'luz_ambiente': '#7e9ecb'}
r = random.Random(5)
m.tiles('chao', camada(ter, 'chao', np.ones_like(c), r, .0, c))
m.tiles('capim', camada(ter, 'capim', mus, r, .25)); m.tiles('corrente', camada(ter, 'corrente', cor, r, 0, cor | par)); m.tiles('parede', camada(ter, 'parede', par, r, .16))
# coberturas: a rocha fechada que esconde cada fenda até alguém atravessar as plantas
YY, XX = np.mgrid[0:H, 0:W]
for k, q in {'fenda-alta': (XX < 9) & (YY < 14), 'fenda-meio': (XX > 9) & (XX < 15) & (YY < 14), 'fenda-baixa': (XX < 9) & (YY >= 25)}.items():
    sala = q & c; lb, n = nd.label(sala); sala = lb == lb[tuple(np.argwhere(sala)[0])] if n else sala; f = camada(ter, 'parede', par | sala, r, .16); borda = nd.binary_dilation(sala, np.ones((3, 3))) & (par | sala)
    m.tiles('cobertura ' + k, [[f[y][x] if borda[y, x] else 0 for x in range(W)] for y in range(H)])
# --- peças ---
us = [(x * T, y * T, 0) for x, y in ()]
def fix(n, x, y, esp=0, g='pecas', **p): m.ob(g, peca=n, x=round(x * T), y=round(y * T), esp=esp, props=p); us.append((x * T, y * T - 6, 14))
for n, x, y in (('cav_pilar', 48.4, 7.6), ('pedra_r', 59.6, 9.4), ('rocha_grande', 46.4, 13.4), ('pedra_ard', 58.6, 17.0), ('p5', 52.6, 7.4),
                ('cav_pilar', 31.2, 20.4), ('pedra_r', 38.0, 26.2), ('rocha_grande', 38.4, 20.2), ('pedra_alta', 53.4, 28.6), ('p23', 59.2, 32.2), ('pedra_ard', 43.4, 35.8), ('cav_pilar', 36.8, 40.4), ('p2', 45.0, 40.4),
                ('pedra_r', 17.6, 40.0), ('cav_pilar', 24.4, 35.4), ('p33', 15.6, 36.0), ('rocha_grande', 28.6, 7.9), ('pedra_ard', 33.6, 11.2), ('cav_pilar_p', 34.0, 7.6),
                ('cav_pilar', 17.4, 17.8), ('pedra_r', 9.7, 16.4), ('rocha_grande', 16.8, 24.6), ('p5', 19.0, 18.9), ('cav_pilar_p', 5.8, 21.0)): fix(n, x, y)
# cortinas: três fendas cobertas; só na verdadeira as plantas são as claras, que crescem na água nova
for k, (x, y, cl) in {'fenda-alta': (5.45, 14.75, 1), 'fenda-baixa': (5.6, 25.5, 0), 'fenda-meio': (12.45, 14.75, 0)}.items():
    s = '-clara' if cl else ''
    for n, dx, dy in (('nmp_fern3', -.75, 0), ('nmp_fern3', .8, .1), ('nmp_fern1', .05, .35)): fix(n + s, x + dx, y + dy, int(dx > 0), 'cortinas', cortina=k)
for x, y in ((8.3, 15.4), (6.6, 16.6), (5.4, 17.4)): fix('p15-clara' if x < 8 else 'p12-clara', x, y)
INT = {'pista-corrente': (50.2, 16.4), 'pista-bolhas': (57.6, 27.6), 'pista-plantas': (31.6, 7.6), 'pista-frio': (13.6, 33.4)}
for x, y in list(INT.values()) + [(54.4, 9.3), (57.4, 8.8), (5.5, 7), (5, 29.5), (12.2, 9)]: us.append((x * T, y * T, 34))
liv = c & ~nd.binary_dilation(cor); dentro = nd.binary_erosion(c, np.ones((3, 3)))
for lst, n, dm, pto in ((['nmp_fern0', 'nmp_fern1', 'nmp_fern3', 'nmp_fern2'], 46, 34, 1.2), (['p10', 'p15', 'p19', 'p25', 'p26', 'p27', 'p12'], 80, 22, 2.2)):
    for nm, x, y in espalha(D, liv, lst, n, dm, r, us, par, pto): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
for nm, x, y in espalha(D, liv & dentro, ['p3', 'p2', 'p33'], 14, 40, r, us, par, 2): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
# --- correntes, luz e interações ---
m.ob('correntes', nome='rio', pts=[(x * T, y * T) for x, y in RIO], props={'forca': 96.0})
m.ob('correntes', nome='travessa', pts=[(20.5 * T, 33 * T), (20.5 * T, 42 * T)], props={'forca': 46.0})
for x, y, rx, ry, f in ((53, 11, 13, 10, 1.0), (34, 23, 8, 6, .55), (56, 29, 7, 6, .55), (40, 38, 8, 5.5, .5), (31, 9, 7, 5, .55), (20, 37, 8, 5.5, .45), (12.5, 20, 10, 7.5, .6), (5.5, 9, 3, 4, .3)): m.ob('luz', x=x * T, y=y * T, rx=rx * T, ry=ry * T, props={'forca': f})
m.ob('interacoes', nome='chegada', tipo='chegada', x=54.4 * T, y=9.3 * T, props={'atras': -1})
m.ob('interacoes', nome='luz-da-superficie', tipo='superficie', x=57.4 * T, y=8.8 * T, props={'titulo': 'Subir para o Lago'})
TX = {'pista-corrente': 'A água corre para fora da gruta. Ela nasce em algum lugar lá no fundo.', 'pista-bolhas': 'Aqui as bolhas não sobem do chão. Onde a água nasce, elas escapam da parede.',
      'pista-plantas': 'Estas plantas são escuras. Perto da água nova elas crescem bem mais claras.', 'pista-frio': 'A corrente cruza daqui para baixo e perde a força. A nascente fica acima.'}
for k, (x, y) in INT.items(): m.ob('interacoes', nome=k, tipo='pista', x=x * T, y=y * T, props={'titulo': 'Observar', 'texto': TX[k]})
m.ob('interacoes', nome='fenda-alta', tipo='cortina', x=5.5 * T, y=15.3 * T, props={'certa': True}); m.ob('interacoes', nome='fenda-baixa', tipo='cortina', x=5.8 * T, y=24.6 * T, props={'certa': False}); m.ob('interacoes', nome='fenda-meio', tipo='cortina', x=12.45 * T, y=15.3 * T, props={'certa': False})
m.ob('interacoes', nome='toca-baixa', tipo='toca', x=5 * T, y=29.8 * T, props={'texto': 'Só água parada. As bolhas vêm de outro lugar.'}); m.ob('interacoes', nome='toca-meio', tipo='toca', x=12.2 * T, y=9.2 * T, props={'texto': 'Aqui a água nem se mexe. A nascente não é aqui.'})
m.ob('interacoes', nome='passagem-nascente', tipo='passagem', x=5.5 * T, y=6.2 * T, props={'mapa': 'nascente', 'ponto': 'chegada'}); m.ob('interacoes', nome='volta-da-nascente', tipo='ponto', x=5.5 * T, y=8.4 * T, props={'atras': -1})
m.ob('interacoes', nome='bolhas-fenda', tipo='bolhas', x=5.5 * T, y=14.5 * T, props={'cada': 4.5}); m.ob('interacoes', nome='bolhas-poco', tipo='bolhas', x=57.4 * T, y=8.6 * T, props={'cada': 1.2})
m.salva(S + '/gruta.tmx')
