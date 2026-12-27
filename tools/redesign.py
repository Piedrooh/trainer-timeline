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
    game='Piedro · Pokémon Champions', age='Champion Academy', img='img/piedro-rosto.webp',
    alt='Piedro, o treinador da Champion Academy', gray=False, art=True))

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

def age_label(a):
    return a if not re.match(r'^[\d–+ ]+$', a) else a + ' anos'

def portrait(c, u, cls='pt'):
    if not c['img']:
        return f'<div class="{cls} empty" aria-hidden="true">?</div>'
    g = (' gray' if c['gray'] else '') + (' art' if c.get('art') else '')
    return f'<img class="{cls}{g}" src="{u}{c["img"]}" alt="{H.escape(c["alt"])}" loading="lazy">'

def page_index():
    u = up
    css = out.strip('/') + '/tt.css' if out not in ('.', '') else 'tt.css'
    css = 'tt.css'
    cards = []
    for c in caps:
        cards.append(f'''<a class="cap" href="regiao/{c['slug']}.html">
  <div class="ph">{portrait(c, u)}<span class="n">{c['num']}</span></div>
  <div class="info"><b>{H.escape(c['name'])}</b><span class="g">{H.escape(c['game'])}</span><span class="a">{H.escape(age_label(c['age']))}</span></div>
</a>''')
    ages = [c for c in caps if c['num'] > 0]
    body = f'''<div class="bg" aria-hidden="true"></div>
<header class="top"><a class="back home" href="index.html"><img src="{u}icons/favicon-64.png" alt=""><span>Trainer Timeline</span></a><span class="sp"></span></header>
<main>
<section class="hero">
  <img class="hero-pt" src="{u}{caps[1]['img']}" alt="">
  <div>
    <h1>Trainer Timeline</h1>
    <p class="lead">A história do treinador, região por região. Toque num capítulo para ver o Trainer Card e o Hall of Fame.</p>
    <div class="stats"><span><b>{len(caps)}</b> capítulos</span><span><b>{len(set(c['name'] for c in caps))}</b> regiões</span><span><b>10 a 30</b> anos</span></div>
  </div>
</section>
<h2>Capítulos</h2>
<div class="grid">
{chr(10).join(cards)}
</div>
<p class="foot">Dioramas 1:35 · linha do tempo do treinador</p>
</main>
<script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title='Trainer Timeline', u=u, css=css) + body

def page_region(i):
    c = caps[i]
    u = up + '../'
    h = open(os.path.join(SRC, c['href']), encoding='utf-8').read() if c['href'] else ''
    boards = re.findall(r'<section class="board"><h2 class="lab">(.*?)</h2>(<div class="fit".*?)</section>', h, re.S)
    prev = caps[i - 1] if i > 0 else None
    nxt = caps[i + 1] if i + 1 < len(caps) else None
    secs = []
    for lab, fit in boards:
        fit = fit.replace('src="../img/', f'src="{u}img/')
        title = 'Trainer Card' if 'CARD' in lab else 'Hall of Fame' if 'HALL' in lab else lab.title()
        sid = 'card' if 'CARD' in lab else 'hof'
        secs.append(f'<section class="board" id="{sid}"><h2>{title}</h2><div class="frame">{fit}</div></section>')
    if os.path.exists(f"img/concept/{c['slug']}.webp"):
        secs.append(f'''<section class="board" id="concept"><h2>Concept sheet</h2><a class="frame sheet" href="{u}img/concept/{c['slug']}-full.webp" target="_blank" rel="noopener"><img class="art" src="{u}img/concept/{c['slug']}.webp" alt="Concept sheet do Piedro em {H.escape(c['name'])}: arte principal, turnaround, ficha e paleta" loading="lazy" width="2400" height="1400"><span class="zoom">Ver em tamanho cheio</span></a></section>''')
    if not c['href']:
        secs.append(f'''<section class="board" id="card"><h2>Trainer Card</h2><div class="frame piedro">
<img class="pfull art" src="{u}img/piedro-saudacao.webp" alt="Piedro acenando, de roupa preta e verde e bermuda cargo">
<div class="pinfo"><span class="chip">Pokémon Champions</span><h3>Piedro</h3>
<p>O treinador que guia as aulas da Champion Academy.</p>
<a class="btn" href="https://piedrooh.github.io/champion-academy/">Abrir a Champion Academy</a></div></div></section>''')
    names = {'card': 'Trainer Card', 'hof': 'Hall of Fame', 'concept': 'Concept sheet'}
    ids = re.findall(r'<section class="board" id="(\w+)">', ''.join(secs))
    tabs = ('<nav class="mtabs">' + ''.join(f'<a class="mtab" href="#{i}">{names[i]}</a>' for i in ids) + '</nav>'
            if len(ids) > 1 else '')
    def navcard(x, cls, lbl):
        if not x:
            return '<span></span>'
        return f'''<a class="nb {cls}" href="{x['slug']}.html">{portrait(x, u, 'mini')}<span><small>{lbl}</small><b>{H.escape(x['name'])}</b><em>{H.escape(x['game'])}</em></span></a>'''
    tp = f'<a class="tbtn" href="{prev["slug"]}.html" aria-label="Capítulo anterior: {H.escape(prev["name"])}">◀</a>' if prev else ''
    tn = f'<a class="tbtn" href="{nxt["slug"]}.html" aria-label="Próximo capítulo: {H.escape(nxt["name"])}">▶</a>' if nxt else ''
    body = f'''<div class="bg" aria-hidden="true"></div>
<header class="top"><a class="back" href="../index.html" aria-label="Voltar à linha do tempo"><span class="ar">◀</span><span>Linha do tempo</span></a>
<h1>{H.escape(c['name'])}<small>{H.escape(c['game'])}</small></h1>{tp}{tn}</header>
<main>
<div class="chead">{portrait(c, u, 'cpt')}<div><span class="chip">Capítulo {c['num']}</span><p class="cg">{H.escape(c['game'])}</p><p class="ca">{H.escape(age_label(c['age']))}</p></div></div>
{tabs}
{chr(10).join(secs)}
<nav class="pn">{navcard(prev, 'prev', 'Anterior')}{navcard(nxt, 'next', 'Próximo')}</nav>
</main>
<script src="{u}fit.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title=f"{c['name']} — {c['game']} · Trainer Timeline", u=u, css='../tt.css') + body

os.makedirs(os.path.join(out, 'regiao'), exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(page_index())
for i, c in enumerate(caps):
    open(os.path.join(out, 'regiao', c['slug'] + '.html'), 'w', encoding='utf-8').write(page_region(i))
css = open('tools/tt.css', encoding='utf-8').read()
if out in ('.', ''):
    css = css.replace('url(../fonts/', 'url(fonts/')
open(os.path.join(out, 'tt.css'), 'w', encoding='utf-8').write(css)
print('ok', len(caps), 'capítulos em', out)
