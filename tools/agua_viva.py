#!/usr/bin/env python3
"""Água do Lago em movimento (Bruno, 31/12: "essa água muito estática... não tem umas ondas").
Nada é desenhado aqui. A água do Lago é a do Water Maze (Mystery Dungeon Red Rescue Team, folha montada por SilverDeoxys563, tools/agua_src/water-maze.png),
e a folha traz as cores de cada passo da animação original ("Water speed: every 8 frames"). Este script separa, do chão que já está no ar, onde é água funda e rasa,
o tile de cada uma e as duas sequências de cores. O jogo (tools/tt.js, AGUA_VIVA) troca as cores e faz as ondas do próprio tile andarem.
Uso: python3 tools/agua_viva.py   (depois: python3 tools/pwa.py)"""
import json, re, hashlib
from collections import Counter
from pathlib import Path
import numpy as np
from PIL import Image
RAIZ = Path(__file__).resolve().parent.parent; CENA = RAIZ / 'img/reserva/cena'
folha = np.array(Image.open(RAIZ / 'tools/agua_src/water-maze.png').convert('RGB')).astype(int)
def cores(y0, passos, cols): return [[tuple(int(v) for v in folha[y0 + p * 11 + 5, 692 + c * 11 + 5]) for c in cols] for p in range(passos)]
RASO, FUNDO = cores(167, 20, range(11, 16)), cores(411, 15, range(7, 11)); SOMBRA = .7774   # a sombra da margem já vem pintada no chão
def separa(chao):
    im = np.array(Image.open(CENA / chao).convert('RGB')).astype(int); tipo = np.zeros(im.shape[:2], np.uint8); cor = np.zeros(im.shape[:2], np.uint8)
    for t, P in ((1, FUNDO[0]), (2, RASO[0])):
        for i, c in enumerate(P):
            for k, s in ((0, 1), (2, SOMBRA)):
                q = (np.abs(im - np.array(c) * s).max(2) <= (0 if s == 1 else 1.3)) & (tipo == 0); tipo[q] = t + k; cor[q] = i
    return tipo, cor
def tile(tipo, cor, t):
    """o quadrado de 24 px que mais se repete é a peça original"""
    C = Counter()
    for oy in range(0, 24, 1):
        for y in range(oy, tipo.shape[0] - 24, 24):
            for x in range(8 if t == 2 else 2, tipo.shape[1] - 24, 24):
                if (tipo[y:y + 24, x:x + 24] == t).all(): C[(oy, cor[y:y + 24, x:x + 24].tobytes())] += 1
    oy, b = C.most_common(1)[0][0]; q = np.frombuffer(b, np.uint8).reshape(24, 24); return np.roll(q, (oy, 8 if t == 2 else 2), (0, 1))   # alinhado com o chão: no passo 0 nada muda de lugar
def monta(D, nome):
    c = D['cenas'][nome]; tipo, cor = separa(c['chao']); M = Image.fromarray(tipo * 60)
    h = hashlib.sha256(tipo.tobytes()).hexdigest()[:8]
    for f in CENA.glob(nome + '-agua-*.png'): f.unlink()
    M.save(CENA / f'{nome}-agua-{h}.png', optimize=True); hx = lambda P: [''.join('%02x%02x%02x' % q for q in p) for p in P]
    f, r = tile(tipo, cor, 1), tile(tipo, cor, 2)
    c['viva'] = {'m': f'{nome}-agua-{h}.png', 't': [''.join(map(str, f.ravel())), ''.join(map(str, r.ravel()))], 'p': [hx(FUNDO), hx(RASO)]}
    print(nome, 'funda', int((tipo == 1).sum()), 'rasa', int((tipo == 2).sum()), 'na sombra', int((tipo > 2).sum()), (CENA / c['viva']['m']).stat().st_size, 'bytes')
J = RAIZ / 'tools/reserva.json'; R = json.loads(J.read_text(encoding='utf-8')); monta(R, 'lago')
H = RAIZ / 'rancho.html'; h = H.read_text(encoding='utf-8'); a = re.search(r'(id="reserva-dados">)(.*?)(</script>)', h, re.S); D = json.loads(a[2]); D['cenas']['lago']['viva'] = R['cenas']['lago']['viva']
sep = (',', ':') if '", "' not in a[2][:2000] else (', ', ': ')
H.write_text(h[:a.start(2)] + json.dumps(D, ensure_ascii='\\u' in a[2], separators=sep).replace('</', '<\\/') + h[a.end(2):], encoding='utf-8')
t = J.read_text(encoding='utf-8'); J.write_text(json.dumps(R, ensure_ascii='\\u' in t, separators=(',', ':') if '", "' not in t[:2000] else (', ', ': ')), encoding='utf-8')
