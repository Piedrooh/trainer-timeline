"""Junta o preview num arquivo só, que abre em qualquer aparelho sem servidor. Uso: python3 empacota.py"""
import sys, os, re, json, base64
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F = os.path.join(R, '../../fonts'); D = R + '/dados/'; mime = {'png': 'image/png', 'webp': 'image/webp', 'woff2': 'font/woff2'}
uri = lambda p: f"data:{mime[p.rsplit('.', 1)[1]]};base64," + base64.b64encode(open(p, 'rb').read()).decode()
NM = ('lago', 'gruta', 'nascente', 'vale', 'galerias', 'floresta', 'bosque')
js = {n: json.load(open(f'{D}{n}.json')) for n in ('atores',) + NM}
usa = {f'fx-{k}.png' for k in js['atores']['fx']} | {'fx-luz.png'} | {f'ator-{k}{s}.png' for k in js['atores']['atores'] for s in ('', '-agua')}
for k in NM: d = js[k]; usa |= {d['chao']} | ({d['luz']} if d['luz'] else set()) | {f[0] for f in d['fl']} | {c['img'] for c in d.get('coberturas', [])}
h = open(R + '/preview/index.html').read(); h = re.sub(r'url\(\.\./\.\./\.\./fonts/([^)]+)\)', lambda m: f'url({uri(F + "/" + m[1])})', h)
emb = 'window.EXPEDICAO_EMBUTIDA=' + json.dumps({'json': js, 'exp': json.load(open(R + '/expedicoes.json')), 'img': {n: uri(D + n) for n in sorted(usa)}}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
h = re.sub(r'<script src="\.\./motor/expedicao\.js"></script><script src="\.\./motor/desenho\.js"></script>', lambda m: f'<script>{emb}</script>\n<script>{open(R + "/motor/expedicao.js").read()}</script>\n<script>{open(R + "/motor/desenho.js").read()}</script>', h)
open(R + '/preview/expedicoes.html', 'w').write(h); print(len(h) // 1024, 'KB')
