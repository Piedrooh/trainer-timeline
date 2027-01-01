"""Junta o preview num HTML só, para abrir sem servidor. O arquivo leva as imagens dentro, por isso fica fora do repositório.
Uso: python3 prototypes/ilha/world/ferramentas/arquivo_unico.py saida.html"""
import base64, json, os, sys
R = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/..'); REPO = os.path.abspath(R + '/../../..'); le = lambda f: open(f'{R}/preview/{f}').read()
cena = json.loads(le('cena.json')); arq = {p[0] for p in cena['pecas'].values()} | {'prototypes/ilha/world/tiled/terreno-ilha.png', 'previa/expedicoes-mapas/dados/ator-piedro.png'}
dados = {'world': json.load(open(R + '/world.json')), 'cena': cena, 'img': {a: 'data:image/png;base64,' + base64.b64encode(open(f'{REPO}/{a}', 'rb').read()).decode() for a in sorted(arq)}}
h = le('index.html').replace('<link rel="stylesheet" href="tela.css">', '<style>' + le('tela.css') + '</style>').replace('<script src="mundo.js"></script>', '<script>window.ILHA_DADOS=' + json.dumps(dados, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>\n<script>' + le('mundo.js') + '</script>').replace('<script src="tela.js"></script>', '<script>' + le('tela.js') + '</script>')
assert 'src="' not in h and 'href="' not in h; open(sys.argv[1], 'w').write(h); print(sys.argv[1], f'{len(h) / 1e6:.1f} MB')
