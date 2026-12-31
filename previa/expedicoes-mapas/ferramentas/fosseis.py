"""CONCEPT: Galerias dos Fósseis (Dig, entrada no Vale). Proposta para validação; não tem motor nem preview."""
import sys, random, os
from base import *
from scipy import ndimage as nd
S = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/conceitos/galerias-dos-fosseis'; os.makedirs(S, exist_ok=True)
FUNDO = np.array([38, 27, 24])
def igualado(folha, pal):   # o miolo da rocha fica da mesma cor nas três camadas, para não haver emenda
    c = tuple(Folha(folha).cabe('W', CHEIO).reshape(-1, 3)[300])
    def f(im):
        a = np.array(im.convert('RGBA')); m = (a[..., :3] == c).all(2); b = np.array(pal(im)); b[m, :3] = FUNDO; return Image.fromarray(b)
    return f
A1, A2, A3 = 'Rock Path', 'Mt. Steel 01F - 05F', 'Deep Limestone Cavern'
p1, p2, p3 = igualado(A1, IGUAL), igualado(A2, paleta((.98, .80, .72))), igualado(A3, paleta((.74, .74, .86), (0, 0, 6)))
ter = Terreno().poe('areia', A1, 'G', p1, 'gh').poe('parede-areia', A1, 'W', p1, 'a').poe('barro', A2, 'G', p2, 'g').poe('parede-barro', A2, 'W', p2, 'a').poe('pedra', A3, 'G', p3, 'gh').poe('parede-pedra', A3, 'W', p3, 'ab').poe('agua', A3, 'A', p3); ter.salva(S, 'terreno-fosseis')
pec = Pecas()
def pp(n, nome=None, pal=IGUAL, sol=0): 
    im = pal(peca(n)) if isinstance(n, str) else pal(n[1]); b = im.getbbox(); pec.poe(nome or n, im, ((b[2] - b[0]) * .84, max(8, (b[3] - b[1]) * sol)) if sol else None)
IT = lambda f: Image.open(f'{ASSET}/{f}.None.png').convert('RGBA')
for n, s in (('p34', 0), ('p35', 0), ('p33', .5), ('p2', .5), ('p5', .4), ('p23', .4), ('cav_pilar_p', .4), ('cav_pilar', .3), ('rocha_d', .5), ('rocha_d2', .5), ('ped2', .4), ('ped4', .45), ('p3', 0)): pp(n, sol=s)
pp('ped1', 'monte-areia'); pp('ped1', 'monte-barro', paleta((1.0, .66, .50))); pp('ped1', 'monte-pedra', paleta((.62, .62, .78), sat=.6))

b = np.array(IT('Object/Trap_Pitfall_Open')); b[b[..., :3].astype(int).sum(2) > 150] = 0; pp((0, Image.fromarray(b)), 'buraco'); pp((0, IT('Item/Scale_Black')), 'amonite', paleta((1.15, .92, .66), (24, 14, 0), .15)); pp((0, IT('Item/Fang_White')), 'dente', paleta((1, .94, .8)))
pec.salva(S, 'pecas-fosseis')
W, H = 60, 42; D = Desenho(W, H, 3); c = D.chao
D.sala(30, 7.5, 7, 3.6); D.trilha([(24, 8), (15, 7.5)], 3); D.sala(12, 7.5, 4.2, 2.8); D.trilha([(36, 8), (45, 7.5)], 3); D.sala(48, 7.5, 4.4, 2.9)
D.sala(11, 20, 5.6, 3.4); D.trilha([(15, 21), (20, 20)], 3); D.sala(30.5, 20, 5, 3); D.sala(48, 20, 6, 3.6); 
D.sala(20, 33.5, 11.5, 4.6); D.trilha([(28, 34), (35, 36), (38, 33)], 3); D.sala(50, 33.5, 5, 3.6); D.firma(); par = ~c
Y = np.mgrid[0:H, 0:W][0]; b1, b2, b3 = Y < 14, (Y >= 14) & (Y < 27), Y >= 27
m = Mapa(W, H, ter, pec, 'terreno-fosseis', 'pecas-fosseis'); r = random.Random(4); ag = np.zeros_like(c); D.sala(12.5, 35, 2.6, 1.6, .1, ag); D.sala(51.5, 35.2, 2, 1, .1, ag); ag &= nd.binary_erosion(c, np.ones((3, 3)))
def faixa(ch, pa):
    q = [camada(ter, n, np.ones_like(c), r, .12, c) for n in ch]; w = [camada(ter, n, par, r, .22) for n in pa]; f = lambda y: 0 if y < 14 else 1 if y < 27 else 2
    return [q[f(y)][y] for y in range(H)], [w[f(y)][y] for y in range(H)]
a, b = faixa(('areia', 'barro', 'pedra'), ('parede-areia', 'parede-barro', 'parede-pedra')); m.tiles('chao', a); m.tiles('agua', camada(ter, 'agua', ag, r, 0)); m.tiles('parede', b)
m.pr = {'expedicao': 'galerias-dos-fosseis', 'nome': 'Galerias dos Fósseis', 'golpe': 'dig', 'luz_ambiente': '#b39a94', 'estado': 'concept'}
us = []
def fix(n, x, y, esp=0): m.ob('pecas', peca=n, x=round(x * T), y=round(y * T), esp=esp); us.append((x * T, y * T, 15))
for n, x, y in (('buraco', 30, 6.6), ('rocha_d', 25.4, 6.4), ('rocha_d2', 35.4, 10), ('ped2', 33.6, 6),
                ('monte-areia', 11, 7.4), ('monte-barro', 14, 9.4), ('rocha_d', 9.4, 9.8), ('monte-barro', 49.6, 7.2), ('monte-barro', 45.6, 9.2), ('ped4', 51.6, 9.2),
                ('buraco', 12.4, 18.6), ('monte-barro', 8.6, 21.4), ('monte-pedra', 18.8, 21), ('cav_pilar_p', 7, 19.4), ('p34', 14.4, 22), ('p34', 15.4, 21.4), ('p35', 17, 20.8),
                ('buraco', 47.6, 18.6), ('monte-barro', 52, 21), ('monte-barro', 44.6, 21.8), ('ped4', 50.4, 18.2), ('buraco', 29, 19), ('monte-pedra', 33, 21.4), ('p23', 27, 20.6), ('dente', 31, 21.2),
                ('buraco', 13.6, 31.4), ('buraco', 24.4, 31.2), ('cav_pilar', 9.8, 32.6), ('cav_pilar', 29.8, 32.4), ('p5', 17.2, 31.6), ('p2', 27, 37.6), ('monte-pedra', 38, 33.6), ('monte-pedra', 18.6, 37.4), ('buraco', 47.4, 32), ('cav_pilar', 53.6, 32.6), ('amonite', 50, 33.2), ('p35', 48.4, 35.2), ('cav_pilar_p', 46.6, 35.4)): fix(n, x, y)
# trilha de ossos: sai do lago antigo e aponta para a terra remexida do canto
for i in range(17):
    x = 16.4 + i * 1.22; y = 35.4 - 1.5 * math.sin(i / 16 * 3.1) + (.9 if i > 10 else 0) * (i - 10) / 6
    if not (13 < x < 39): continue
    fix(('p34', 'p34', 'dente')[i % 3], x, y, i % 2)
fix('p35', 15.8, 35.8); fix('p35', 27.2, 34.4)
for lst, n, z in ((['p33', 'p3', 'rocha_d2', 'ped2'], 9, b1), (['p33', 'p3', 'p2', 'ped4'], 9, b2), (['p33', 'p2', 'p3', 'cav_pilar_p', 'p23'], 16, b3)):
    for nm, x, y in espalha(D, c & z & ~ag, lst, n, 30, r, us, par, 1.2): m.ob('pecas', peca=nm, x=x, y=y, esp=r.randint(0, 1))
for x, y, rx, ry, f in ((30, 7, 10, 6, 1), (12, 8, 6, 4.5, .55), (48, 8, 6, 4.5, .55), (12, 20, 8, 5, .6), (30, 20, 7, 4.5, .55), (48, 20, 8, 5, .6), (20, 33.5, 13, 6.5, .6), (50, 33.5, 7, 5, .95), (36, 35, 5, 4, .35)): m.ob('luz', x=x * T, y=y * T, rx=rx * T, ry=ry * T, props={'forca': float(f)})
m.salva(S + '/galerias.tmx')
