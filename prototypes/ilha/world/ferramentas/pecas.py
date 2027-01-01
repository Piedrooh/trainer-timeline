"""Monta tiled/pecas-ilha.tsx. As peças NÃO são copiadas: o tileset aponta para os PNG que o rancho já publica.
Só dois arquivos nascem aqui, em tiled/pecas/: barco (recorte do Pixel Boats que já está no repositório) e farol (original,
feito só de volumes, para marcar o lugar). Uso: python3 prototypes/ilha/world/ferramentas/pecas.py"""
import os
import numpy as np
from PIL import Image, ImageDraw
AQUI = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(AQUI + '/../../../..'); SAIDA = os.path.abspath(AQUI + '/../tiled')
O, B = 'img/reserva/o/', 'previa/expedicoes-mapas/mapas/bosque-escondido/pecas/'
# nome: (arquivo, recorte ou None, base sólida em px (largura, altura); None = dá para passar por cima)
P = {
    'casa-vermelha': (O + 'house_vermelha.png', None, (160, 62)), 'casa-laranja': (O + 'house_laranja.png', None, (160, 62)), 'casa-azul': (O + 'house_azul.png', None, (156, 62)),
    'laboratorio': (O + 'house_base.png', None, (140, 76)), 'torre': (O + 'torre.png', None, (40, 20)), 'poco': (O + 'well_hay_1.png', None, (48, 30)), 'mural': (O + 'bulletinboard_1.png', None, (40, 12)),
    'arvore-1': (O + 'arv_r1.png', (0, 0, 75, 87), (26, 14)), 'arvore-2': (O + 'arv_r2.png', (0, 0, 75, 87), (26, 14)), 'arvore-3': (O + 'arv_r3.png', (0, 0, 76, 87), (26, 14)),
    'palmeira': (O + 'palmeira.png', None, (14, 10)), 'pilar': (O + 'cav_pilar.png', None, (36, 20)), 'pilar-p': (O + 'cav_pilar_p.png', None, (20, 12)), 'pedra-alta': (O + 'pedra_alta.png', None, (28, 16)),
    'pedra': (O + 'pedra_r.png', None, (40, 22)), 'pedra-escura': (O + 'pedra_ard.png', None, (40, 22)), 'rocha': (O + 'rocha_grande.png', None, (40, 22)), 'rocha-p': (O + 'rocha_d2.png', None, (28, 10)),
    'tocha': (O + 'tocha.png', (0, 0, 17, 45), (16, 10)), 'mecanismo': (O + 'maquina.png', (0, 0, 45, 47), (42, 18)), 'cerca': (O + 'cerca.png', None, (48, 8)), 'canteiro': (O + 'canteiro.png', None, (30, 12)),
    'caixote': (O + 'crate_large_empty.png', None, (22, 14)), 'caixa': (O + 'crate_medium_closed.png', None, (16, 10)), 'barril': (O + 'barrel_small_empty.png', None, (16, 10)), 'mesa': (O + 'table_medium_1.png', None, (40, 24)),
    'banco': (O + 'bench_1.png', None, (12, 22)), 'cesta': (O + 'basket_empty.png', None, (20, 10)), 'saco': (O + 'sack_3.png', None, (14, 8)), 'placa': (O + 'placa_r.png', None, (16, 8)), 'seta': (O + 'sign_1.png', None, (12, 6)),
    'moita': (O + 'arb1.png', None, (36, 14)), 'moita-p': (O + 'arb3.png', None, (24, 12)), 'moita-cortavel': (B + 'cerca_viva.png', None, None), 'samambaia': (O + 'nmp_fern0.png', None, None),
    'flor-1': (B + 'p8.png', None, None), 'flor-2': (B + 'p9.png', None, None), 'flor-3': (B + 'p13.png', None, None), 'flor-4': (B + 'p11.png', None, None), 'folhagem-1': (B + 'p10.png', None, None), 'folhagem-2': (B + 'p12.png', None, None), 'folhagem-3': (B + 'p15.png', None, None),
    'farol': ('@farol', None, (66, 34)), 'barco': ('@barco', None, None)}

def farol():
    """volume provisório do farol: fuste claro com duas faixas, galeria e lanterna. 84 x 150"""
    w, h = 84, 150; im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); cx = w // 2; esc = (54, 52, 66, 255)
    tons = lambda c: [tuple(int(v * k) for v in c) + (255,) for k in (1.0, .93, .82, .68)]
    for y in range(44, 146):   # fuste que alarga para baixo, com três degraus de sombra
        r = 19 + (y - 44) * 13 / 102; c = (196, 74, 66) if 62 <= y < 80 or 100 <= y < 118 else (238, 232, 218); t = tons(c)
        for x in range(int(cx - r), int(cx + r) + 1): u = (x - cx + r) / (2 * r); im.putpixel((x, y), t[0 if .12 < u < .45 else 1 if u < .66 else 2 if u < .88 else 3])
        im.putpixel((int(cx - r), y), esc); im.putpixel((int(cx + r), y), esc)
    d.ellipse((cx - 32, 138, cx + 32, 149), fill=(150, 142, 134, 255), outline=esc); d.rectangle((cx - 31, 130, cx + 31, 143), fill=(176, 168, 158, 255)); d.line((cx - 32, 130, cx - 32, 144), fill=esc); d.line((cx + 32, 130, cx + 32, 144), fill=esc); d.line((cx - 32, 129, cx + 32, 129), fill=esc)
    d.rectangle((cx - 24, 38, cx + 24, 44), fill=(120, 116, 126, 255), outline=esc)
    for x in range(cx - 23, cx + 24, 6): d.line((x, 32, x, 38), fill=esc)
    d.line((cx - 24, 32, cx + 24, 32), fill=esc)
    d.rectangle((cx - 13, 17, cx + 13, 37), fill=(150, 196, 214, 255), outline=esc); d.rectangle((cx - 5, 21, cx + 5, 35), fill=(104, 122, 136, 255))   # apagado: a missão começa com o farol sem luz
    for x in (cx - 7, cx + 7): d.line((x, 17, x, 37), fill=esc)
    d.polygon([(cx - 17, 17), (cx, 4), (cx + 17, 17)], fill=(170, 58, 54, 255), outline=esc); d.line((cx, 0, cx, 4), fill=esc)
    d.rectangle((cx - 9, 118, cx + 9, 148), fill=(92, 64, 44, 255), outline=esc); d.rectangle((cx - 6, 121, cx + 6, 148), fill=(70, 46, 32, 255)); d.rectangle((cx - 4, 92, cx + 4, 99), fill=(84, 110, 130, 255), outline=esc)
    return im
def barco():
    a = np.array(Image.open(REPO + '/tools/pixel-boats/motorboat.png').convert('RGBA'))[70:128, 320:384]; a[(a[..., :3] == a[0, 0, :3]).all(2)] = 0
    im = Image.fromarray(a); return im.crop(im.getbbox())

def main():
    os.makedirs(SAIDA + '/pecas', exist_ok=True); farol().save(SAIDA + '/pecas/farol.png', optimize=True); barco().save(SAIDA + '/pecas/barco.png', optimize=True)
    L = []; W = H = 0
    for i, (n, (arq, rec, sol)) in enumerate(P.items()):
        src = f'pecas/{arq[1:]}.png' if arq[0] == '@' else '../../../../' + arq; im = Image.open(f'{SAIDA}/{src}'); w, h = (rec[2], rec[3]) if rec else im.size; W, H = max(W, w), max(H, h)
        r = f' x="{rec[0]}" y="{rec[1]}" width="{w}" height="{h}"' if rec else ''
        L += [f' <tile id="{i}" type="{n}"{r}>', f'  <image source="{src}" width="{im.width}" height="{im.height}"/>']
        if sol: L += ['  <objectgroup draworder="index">', f'   <object id="1" x="{(w - sol[0]) / 2:g}" y="{h - sol[1]:g}" width="{sol[0]}" height="{sol[1]}"/>', '  </objectgroup>']
        L.append(' </tile>')
    topo = ['<?xml version="1.0" encoding="UTF-8"?>', f'<tileset version="1.10" tiledversion="1.11.0" name="pecas-ilha" tilewidth="{W}" tileheight="{H}" tilecount="{len(P)}" columns="0" objectalignment="bottom">', ' <grid orientation="orthogonal" width="1" height="1"/>']
    open(SAIDA + '/pecas-ilha.tsx', 'w').write('\n'.join(topo + L + ['</tileset>']) + '\n'); print(len(P), 'peças,', sum(v[0][0] != '@' for v in P.values()), 'por referência')
if __name__ == '__main__': main()
