#!/usr/bin/env python3
"""Corta os sons de ambiente em trechos de ~12 s, para o rancho baixar e abrir só o que vai tocar (Bruno, 31/12: "vê a música agora... vamos otimizar isso").
Não regrava nada: copia os quadros do próprio mp3, então a qualidade é a mesma. Cada trecho leva uns quadros a mais nas pontas; o jogo (tools/tt.js, `tocaAmb`)
emenda um no outro no mesmo ponto da gravação, sem falha. Os mp3 inteiros ficam na pasta para as páginas antigas.
Uso: python3 tools/som_trechos.py   (depois: python3 tools/pwa.py)"""
import hashlib, json, re, shutil
from pathlib import Path
R = Path(__file__).resolve().parent.parent; P = R / 'img/reserva/som/amb'; S = P / 'trechos'
NOMES = 'grilos sapos vento vento-forte vento-arvores rio fogueira gotas sinos chuva chuva-forte trovao zumbido'.split()
B49 = 49   # 49 quadros = 1,28 s = número inteiro de amostras em 44,1 e em 48 kHz: assim as emendas caem no mesmo ponto exato em qualquer aparelho
N, ANTES, DEPOIS = 9 * B49, 5, 3   # quadros por trecho (1152 amostras cada) e folga nas pontas: o mp3 usa bytes dos quadros vizinhos
KB = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
def quadros(b):
    i = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) if b[:3] == b'ID3' else 0; q = []
    while i + 4 <= len(b):
        assert b[i] == 255 and b[i + 1] & 0xFE == 0xFA and b[i + 2] >> 2 & 3 == 0, ('quadro', i)   # MPEG-1 camada 3, 44,1 kHz
        t = 144000 * KB[b[i + 2] >> 4] // 44100 + (b[i + 2] >> 1 & 1)
        if i + t > len(b): break
        q.append(b[i:i + t]); i += t
    return q[1:] if b'Info' in q[0][:60] or b'Xing' in q[0][:60] else q
if S.exists(): shutil.rmtree(S)
S.mkdir(); mapa = {}
for nome in NOMES:
    b = (P / f'{nome}.mp3').read_bytes(); q = quadros(b); q = q[:len(q) // B49 * B49]; m = len(q) // B49; n = max(1, round(len(q) / N)); h = hashlib.sha256(b).hexdigest()[:6]; cortes = [m * i // n * B49 for i in range(n + 1)]
    for i in range(n):
        a, z = cortes[i], cortes[i + 1]; (S / f'{nome}-{h}-{i}.mp3').write_bytes(b''.join(q[k % len(q)] for k in range(a - ANTES, z + DEPOIS)))   # nas pontas da gravação, a volta emenda no começo
    mapa[nome] = [h, m, n]
js = R / 'tools/tt.js'; s = js.read_text(encoding='utf-8'); s, k = re.subn(r'var TRECHOS=\{.*?\};', 'var TRECHOS=' + json.dumps(mapa, separators=(',', ':')) + ';', s, count=1); assert k == 1, 'falta var TRECHOS em tools/tt.js'
js.write_text(s, encoding='utf-8'); tot = [f.stat().st_size for f in S.iterdir()]; print(len(tot), 'trechos', sum(tot) // 1024, 'KB', mapa)
