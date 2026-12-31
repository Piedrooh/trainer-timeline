"""Pranchas dos concepts: o mapa montado, os pontos numerados e o que cada um faz."""
import sys, json, os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from exporta import foto
FT = os.environ['FONTE']; fo = lambda p, w=700: ImageFont.truetype(FT % w, p); INK, VERDE, PAPEL = '#214e4b', '#137f76', '#fffef5'
def quebra(d, t, f, w):
    o = []; l = ''
    for p in t.split():
        if d.textlength((l + ' ' + p).strip(), font=f) > w: o.append(l); l = p
        else: l = (l + ' ' + p).strip()
    return o + [l]
def prancha(im, saida, titulo, sub, marcas, itens, ligas=(), entrada=None):
    W = 1600; e = W / im.width; im = im.resize((W, round(im.height * e)), Image.LANCZOS); d = ImageDraw.Draw(im); T = 24 * e
    for a, b in ligas:
        (x0, y0), (x1, y1) = [(p[0] * T, p[1] * T) for p in (a, b)]; n = int(math.hypot(x1 - x0, y1 - y0) / 13)
        for i in range(1, n):
            k = i / n; x = x0 + (x1 - x0) * k + math.sin(k * 3.14) * 22; y = y0 + (y1 - y0) * k; d.ellipse([x - 3.4, y - 3.4, x + 3.4, y + 3.4], fill='#fff3b0')
    for n, x, y in marcas: x *= T; y *= T; d.ellipse([x - 21, y - 21, x + 21, y + 21], fill=VERDE, outline='white', width=4); d.text((x, y), str(n), font=fo(25, 800), fill='white', anchor='mm')
    o = Image.new('RGB', (W, 4000), PAPEL); D = ImageDraw.Draw(o); D.text((44, 30), titulo, font=fo(48, 800), fill=INK); D.text((44, 96), sub, font=fo(27), fill=VERDE); y = 148; o.paste(im, (0, y)); y += im.height + 30; y0 = y; lw = W - 88
    if entrada:
        q, cx, cy, leg = entrada; c = Image.open(q).crop((cx - 90, cy - 62, cx + 90, cy + 62)).resize((540, 372), 0); g = ImageDraw.Draw(c); g.ellipse([270 - 34, 186 - 34, 270 + 34, 186 + 34], outline='white', width=7); g.ellipse([270 - 34, 186 - 34, 270 + 34, 186 + 34], outline=VERDE, width=4)
        o.paste(c, (W - 584, y)); yy = y + 384
        for l in quebra(D, leg, fo(24), 540): D.text((W - 584, yy), l, font=fo(24), fill=INK); yy += 32
        lw = W - 88 - 580; fim = yy
    else: fim = y
    for n, t, x in itens:
        if n: D.ellipse([44, y, 84, y + 40], fill=VERDE); D.text((64, y + 20), str(n), font=fo(23, 800), fill='white', anchor='mm')
        cx = 100 if n else 44; D.text((cx, y + 1), t, font=fo(28, 800), fill=INK); y += 40
        for l in quebra(D, x, fo(26), lw - cx + 44): D.text((cx, y), l, font=fo(26), fill='#3b5f5c'); y += 35
        y += 14
    o.crop((0, 0, W, max(y, fim) + 22)).save(saida, quality=92); print(saida, o.size[0], max(y, fim) + 22)
def habitat(nome, tmp):
    """cena de um habitat como o jogo monta, para o recorte da entrada"""
    REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); D = json.load(open(REPO + '/tools/reserva.json')); C = D['cenas'][nome]; B = REPO + '/img/reserva/cena/'; im = Image.open(B + C['chao']).convert('RGBA'); fl = [Image.open(B + f[0]).convert('RGBA') for f in C['fl']]
    for n, x, y, z in sorted(C['objs'], key=lambda o: o[3]):
        f, sx, sy = C['sp'][n]; t = D['tam'][n]; cx, cy = max(0, -x), max(0, -y)
        if x < im.width and y < im.height and x + t[0] > 0 and y + t[1] > 0: im.alpha_composite(fl[f].crop((sx + cx, sy + cy, sx + t[0], sy + t[1])), (max(0, x), max(0, y)))
    im.convert('RGB').save(f'{tmp}/{nome}.png'); return f'{tmp}/{nome}.png'
if __name__ == '__main__':
    R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = sys.argv[1] if len(sys.argv) > 1 else R + '/pranchas'; os.makedirs(S, exist_ok=True); import tempfile; tmp = tempfile.mkdtemp()
    g, _ = foto(R + '/mapas/gruta-da-nascente/gruta.tmx', tmp)
    prancha(g, S + '/1-gruta-da-nascente.png', 'Gruta da Nascente', 'Dive, na ponta do deque do Lago. Primeiro mapa, com preview para andar.', [(1, 54.4, 7), (2, 43.6, 18.6), (3, 57, 27), (4, 29.2, 25.6), (5, 26, 6.6), (6, 5.5, 12.6), (7, 5.5, 5.2)],
        [(1, 'Poço do Lago', 'A chegada. A luz da superfície marca a subida, e o botão de voltar vale em qualquer ponto.'), (2, 'Garganta', 'O rio sai da nascente e enche o corredor. Ninguém sobe contra ele, mas ele leva de volta ao poço.'), (3, 'Galerias calmas', 'O caminho sem corrente, com plantas e pistas.'),
         (4, 'Salão do meio', 'Atravessar o rio na diagonal abre o caminho do norte. Sem atravessar, a volta comprida pelo sudoeste também chega.'), (5, 'Caminho do norte', 'Aqui está a pista das plantas claras.'), (6, 'A fenda escondida', 'São três cortinas de plantas. Bolhas e plantas claras mostram qual é a certa.'), (7, 'Passagem para a nascente', 'A pérola de água doce aparece quando as bolhas acalmam.')], entrada=(habitat('lago', tmp), 1176, 246, 'Entrada: na ponta do deque, onde sobem as bolhas.'))
    g, _ = foto(R + '/conceitos/galerias-dos-fosseis/galerias.tmx', tmp)
    prancha(g, S + '/2-galerias-dos-fosseis.png', 'Galerias dos Fósseis', 'Dig, no Vale. Concept para você aprovar ou mudar.', [(1, 30, 4.6), (2, 14, 10.9), (2, 45.6, 10.8), (2, 49.8, 5.6), (3, 51.4, 22.6), (4, 28, 32.8), (5, 50, 31.4)],
        [(1, 'Entrada e volta', 'O companheiro cava no Vale e os dois descem. Em cada galeria o buraco de chegada continua aberto para subir.'), (2, 'Desafio: ler a terra', 'As galerias não se ligam. Terra de outra cor veio da camada de baixo, então é ali que vale cavar.'), (3, 'Galeria sem saída', 'Só tem terra da própria cor. Não há nada embaixo, e a volta é pelo mesmo buraco.'),
         (4, 'Camada antiga', 'Aqui a cor não ajuda mais. A trilha de ossos aponta o canto onde falta cavar.'), (5, 'Descoberta: amonite', 'Um fóssil em espiral, preso na pedra da última galeria.')],
        [((14, 9.4), (12.4, 18.4)), ((45.6, 9.2), (29, 18.6)), ((49.6, 7.2), (47.6, 18.2)), ((18.8, 21), (13.6, 31)), ((33, 21.4), (24.4, 30.8)), ((38, 33.6), (47.4, 31.8))], (habitat('vale', tmp), 250, 88, 'Entrada: ao lado do osso, na areia do Vale.'))
    g, _ = foto(R + '/conceitos/bosque-escondido/bosque.tmx', tmp)
    prancha(g, S + '/3-bosque-escondido.png', 'Bosque Escondido', 'Cut, na Floresta. Concept para você aprovar ou mudar.', [(1, 3.4, 33.6), (2, 28, 19.4), (3, 21, 15), (3, 35.4, 26), (4, 37.6, 15.2), (5, 50, 9.9)],
        [(1, 'Entrada e volta', 'O companheiro corta o mato fechado no alto da Floresta. A abertura continua ali para voltar.'), (2, 'Clareira do toco', 'Três moitas cortáveis, três trilhas. Dá para cortar na ordem que quiser.'), (3, 'Trilhas que dão a volta', 'Uma passa pelas flores amarelas e a outra pelo riacho. As duas voltam para a clareira.'),
         (4, 'Desafio: seguir as folhas', 'As folhas de outono não são das árvores daqui. Elas vêm do lado da trilha certa.'), (5, 'Descoberta: folha dourada', 'Cai das três árvores de outono, as únicas do bosque.')], entrada=(habitat('floresta', tmp), 306, 66, 'Entrada: aqui entraria uma moita fechada, no alto da Floresta.'))
