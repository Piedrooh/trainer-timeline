import html as H
import json
#!/usr/bin/env python3
"""Gera as páginas no padrão visual da Champion Academy a partir das páginas atuais.
Uso: python3 tools/redesign.py [pasta-de-saída]   (padrão: raiz do site)
Lê src/index.html e src/regiao/*.html (as versões geradas do canvas) e escreve
<saída>/index.html e <saída>/regiao/*.html. Os quadros em pixel art ficam iguais."""
import os, re, sys, html as H

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)
out = sys.argv[1] if len(sys.argv) > 1 else '.'
SRC = 'src'
up = '../' * (out.strip('/').count('/') + 1) if out not in ('.', '') else ''

src = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
caps = []
for m in re.finditer(r'<a class="tile" href="(.*?)" aria-label="(.*?)">(.*?)</a>', src, re.S):
    t = m.group(3)
    img = re.search(r'<img src="(.*?)" alt="(.*?)" style="(.*?)"', t)
    txt = re.search(r'line-height:18px">(.*?)<br><span[^>]*>(.*?)</span><br><span[^>]*>(.*?)</span>', t, re.S)
    num, name = txt.group(1).split('. ', 1)
    caps.append(dict(
        href=m.group(1), slug=os.path.basename(m.group(1))[:-5], num=int(num),
        name=name.title(), game=H.unescape(txt.group(2)), age=txt.group(3),
        img=img.group(1) if img else None, alt=img.group(2) if img else '',
        gray='grayscale' in img.group(3) if img else False))

# capítulo extra: o Piedro da Champion Academy, depois do Legends: Z-A
_i = next(i for i, c in enumerate(caps) if c['slug'] == 'lumiose') + 1
for c in caps[_i:]:
    c['num'] += 1
caps.insert(_i, dict(href=None, slug='piedro', num=caps[_i - 1]['num'] + 1, name='Champions',
    game='Pokémon Champions', age='Champion Academy', img='img/retrato-piedro-2.png',
    alt='Piedro, o treinador da Champion Academy', gray=False))

FONTS = '<link rel="preload" href="{u}fonts/saira-latin-800-italic.woff2" as="font" type="font/woff2" crossorigin>'
HEAD = '''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<link rel="manifest" href="{u}manifest.webmanifest"><meta name="theme-color" content="#0b1033">
<link rel="icon" href="{u}icons/favicon-64.png"><link rel="apple-touch-icon" href="{u}icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
''' + FONTS + '''
<link rel="stylesheet" href="{css}">
</head><body>
'''

sys.path.insert(0, 'tools')
import paginas

os.makedirs(os.path.join(out, 'regiao'), exist_ok=True)
_idx = paginas.page_index(caps, up, HEAD, SRC)
# Pokémon que passam correndo ao fundo do início: as sprites 2D animadas do próprio time
_run = sorted(f for f in os.listdir('img/hof') if f.startswith('2d-') and f.endswith('.gif') and '-gmax' not in f)
_pmd = json.load(open('img/pmd/pmd.json', encoding='utf-8')) if os.path.exists('img/pmd/pmd.json') else []
_pmdd = ';'.join(f"{up}img/pmd/{e['f']}|{e['w']}|{e['h']}|{e['n']}|{e['ms']}" for e in _pmd)
_idx = _idx.replace('<div class="bg" aria-hidden="true"', '<div class="bg" aria-hidden="true" data-pmd="' + _pmdd + '" data-run="' + ','.join(up + 'img/hof/' + f for f in _run) + '"', 1)
if _pmd:
    _art = sorted({e['a'] for e in _pmd}, key=str.lower)
    _idx = _idx.replace('Trainer Timeline, a jornada do treinador</p>', 'Trainer Timeline, a jornada do treinador</p><p class="cred">Pokémon que correm ao fundo: sprites do <a href="https://github.com/PMDCollab/SpriteCollab" rel="noopener">PMD Sprite Repository</a> (CC BY-NC 4.0), por ' + ', '.join(H.escape(a) for a in _art) + '.</p>', 1)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(_idx)
for i, c in enumerate(caps):
    open(os.path.join(out, 'regiao', c['slug'] + '.html'), 'w', encoding='utf-8').write(paginas.page_region(caps, i, up + '../', HEAD, SRC))
css = open('tools/tt.css', encoding='utf-8').read()
if out in ('.', ''):
    css = css.replace('url(../fonts/', 'url(fonts/')
import glob
for old in glob.glob(os.path.join(out, 'tt.*.css')) + glob.glob(os.path.join(out, 'tt.*.js')):
    os.remove(old)
# arquivos com a versão no nome: um app instalado com a versão antiga não confunde com o estilo velho
open(os.path.join(out, f'tt.{paginas.V}.css'), 'w', encoding='utf-8').write(css)
open(os.path.join(out, f'tt.{paginas.V}.js'), 'w', encoding='utf-8').write(open('tools/tt.js', encoding='utf-8').read())
for oldname in ('tt.css', 'tt.js'):
    if os.path.exists(os.path.join(out, oldname)):
        os.remove(os.path.join(out, oldname))
print('ok', len(caps), 'capítulos em', out)
