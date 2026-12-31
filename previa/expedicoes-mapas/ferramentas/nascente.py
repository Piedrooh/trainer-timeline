"""Câmara da nascente: atrás da fenda certa."""
import sys, random, os
from base import *
from scipy import ndimage as nd
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/mapas/gruta-da-nascente'
ST = 'Waterfall Pond'
ter = Terreno().poe('chao', ST, 'G', IGUAL, 'gh').poe('parede', ST, 'W', IGUAL, 'ab').poe('agua', ST, 'A').poe('capim', 'Water Maze', 'W', paleta((.55, .85, 1.05), (0, 8, 40), .8), 'a', chave='G'); ter.salva(S, 'terreno-nascente')
CLARA = paleta((.95, 1.45, 1.05), (10, 22, 26), 1.35); PEDRA = paleta((.62, .92, 1.25), (0, 6, 34)); pec = Pecas()
for n in ('nmp_fern0', 'nmp_fern1', 'nmp_fern2', 'nmp_fern3', 'p15', 'p12', 'p10', 'p19'): pec.poe(n + '-clara', CLARA(peca(n)))
for n, a in (('cav_pilar', .3), ('pedra_ard', .42), ('rocha_grande', .45), ('cav_pilar_p', .4)):
    im = PEDRA(peca(n)); b = im.getbbox(); pec.poe(n, im, ((b[2] - b[0]) * .84, max(8, (b[3] - b[1]) * a)))
pec.salva(S, 'pecas-nascente')
W, H = 32, 24; D = Desenho(W, H, 4); c = D.chao
D.sala(16, 10.5, 10.5, 6.6, .14); D.trilha([(16, 16), (15, 20.5)], 3); D.firma(); par = ~c
ag = np.zeros_like(c); D.sala(16, 9.2, 4.6, 2.7, .12, ag); ag &= nd.binary_erosion(c, np.ones((3, 3)))
cap = np.zeros_like(c)
for x, y, rx, ry in ((9, 12, 2.4, 1.8), (23.5, 11.5, 2.2, 2.2), (12, 5.6, 2, 1)): D.sala(x, y, rx, ry, .2, cap)
cap &= c & ~nd.binary_dilation(ag, np.ones((3, 3))); cap = nd.binary_opening(cap, np.ones((2, 2)))
m = Mapa(W, H, ter, pec, 'terreno-nascente', 'pecas-nascente'); r = random.Random(2)
m.pr = {'expedicao': 'gruta-da-nascente', 'nome': 'Câmara da Nascente', 'golpe': 'dive', 'luz_ambiente': '#7f9ccc'}
m.tiles('chao', camada(ter, 'chao', np.ones_like(c), r, .05, c)); m.tiles('capim', camada(ter, 'capim', cap, r, .25)); m.tiles('agua', camada(ter, 'agua', ag, r, 0)); m.tiles('parede', camada(ter, 'parede', par, r, .3))
us = []
def fix(n, x, y, esp=0): m.ob('pecas', peca=n, x=round(x * T), y=round(y * T), esp=esp); us.append((x * T, y * T, 16))
for n, x, y in (('cav_pilar', 7.6, 9.0), ('cav_pilar', 24.8, 8.6), ('pedra_ard', 21.6, 14.6), ('rocha_grande', 9.4, 15.0), ('cav_pilar_p', 21.0, 6.4), ('nmp_fern3-clara', 10.6, 8.0), ('nmp_fern3-clara', 21.8, 9.6), ('nmp_fern1-clara', 12.6, 13.4), ('nmp_fern0-clara', 19.6, 13.2)): fix(n, x, y, int(x > 16))
for p in ((16, 13), (15, 20), (16, 16), (13.4, 14.4)): us.append((p[0] * T, p[1] * T, 30))
for nm, x, y in espalha(D, c & ~nd.binary_dilation(ag), ['nmp_fern2-clara', 'p15-clara', 'p12-clara', 'p10-clara', 'p19-clara'], 26, 24, r, us, par | ag, 2): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
m.ob('luz', x=16 * T, y=9 * T, rx=11 * T, ry=8 * T, props={'forca': 1.0}); m.ob('luz', x=15 * T, y=19 * T, rx=4 * T, ry=4 * T, props={'forca': .5})
m.ob('interacoes', nome='chegada', tipo='chegada', x=15 * T, y=19.6 * T, props={'olha': 4}); m.ob('interacoes', nome='volta-para-gruta', tipo='passagem', x=15 * T, y=21.4 * T, props={'mapa': 'gruta', 'ponto': 'volta-da-nascente'})
m.ob('interacoes', nome='nascente', tipo='nascente', x=16 * T, y=12.6 * T, props={'titulo': 'Olhar a nascente', 'item': 'perola-de-agua-doce', 'x_item': 16 * T, 'y_item': round(9.5 * T), 'forte': 3.4, 'calma': 2.6, 'texto': 'As bolhas estão fortes e escondem o fundo. Elas acalmam de tempos em tempos.'})
m.ob('interacoes', nome='subida-da-nascente', tipo='superficie', x=20.4 * T, y=11.4 * T, props={'titulo': 'Subir com as bolhas'}); m.ob('interacoes', nome='bolhas-subida', tipo='bolhas', x=20.4 * T, y=11.2 * T, props={'cada': 1.0})
m.salva(S + '/nascente.tmx')
