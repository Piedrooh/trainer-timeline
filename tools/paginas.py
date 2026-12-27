"""Montagem das páginas (início e capítulos). Usado por tools/redesign.py."""
import os, re, json, html as H

DOS = json.load(open('tools/dossie.json', encoding='utf-8'))


def age_label(a):
    return a if not re.match(r'^[\d–+ ]+$', a) else a + ' anos'


def portrait(c, u, cls='pt'):
    if not c['img']:
        return f'<div class="{cls} empty" aria-hidden="true">?</div>'
    g = (' gray' if c['gray'] else '') + (' art' if c.get('art') else '')
    return f'<img class="{cls}{g}" src="{u}{c["img"]}" alt="{H.escape(c["alt"])}" loading="lazy">'


def info(c, SRC):
    d = DOS.get(c['slug'], {})
    mapa = d.get('mapa') or ''
    if not mapa and c['href']:
        h = open(os.path.join(SRC, c['href']), encoding='utf-8').read()
        m = re.search(r'<section class="board">.*?<img class="pk" src="\.\./(img/[^"]+)"', h, re.S)
        mapa = m.group(1) if m else ''
    return d, d.get('cor', '#d4e83a'), mapa


def page_index(caps, u, HEAD, SRC):
    cards = []
    for c in caps:
        d, cor, mapa = info(c, SRC)
        bgm = f"background-image:url('{u}{mapa}')" if mapa else ''
        cards.append(f'''<a class="cap reveal" href="regiao/{c['slug']}.html" style="--rc:{cor}">
  <div class="ph"><span class="mapbg" style="{bgm}"></span>{portrait(c, u)}<span class="n">{c['num']}</span></div>
  <div class="info"><b>{H.escape(c['name'])}</b><span class="g">{H.escape(c['game'])}</span><span class="a">{H.escape(age_label(c['age']))}</span></div>
</a>''')
    strip = ''.join(
        f'<a class="dot" href="regiao/{c["slug"]}.html" style="--rc:{info(c, SRC)[1]}" title="{H.escape(c["name"])} · {H.escape(c["game"])}"><span>{c["num"]}</span></a>'
        for c in caps)
    first = next(c for c in caps if c['num'] == 1)
    body = f'''<div class="bg" aria-hidden="true"></div>
<header class="top"><a class="back home" href="index.html"><img src="{u}icons/favicon-64.png" alt=""><span>Trainer Timeline</span></a><span class="sp"></span></header>
<main>
<section class="hero hero2">
  <div class="hero-art"><img class="hero-pt" src="{u}{first['img']}" alt=""><img class="hero-pt b" src="{u}{caps[-1]['img']}" alt=""></div>
  <div class="hero-txt">
    <span class="kicker">Dioramas 1:35</span>
    <h1>Trainer Timeline</h1>
    <p class="lead">A história do Piedro, região por região, dos 10 aos 30 anos. Cada capítulo tem o dossiê da jornada, o Trainer Card, o Hall of Fame e o concept sheet.</p>
    <div class="stats"><span><b>{len(caps)}</b> capítulos</span><span><b>{len(set(c['name'] for c in caps))}</b> regiões</span><span><b>20</b> anos de jornada</span></div>
    <a class="btn" href="regiao/{first['slug']}.html">Começar pelo capítulo 1</a>
  </div>
</section>
<nav class="strip" aria-label="Capítulos em ordem">{strip}</nav>
<h2>Capítulos</h2>
<div class="grid">
{chr(10).join(cards)}
</div>
<p class="foot">Dioramas 1:35 · linha do tempo do treinador</p>
</main>
<script src="tt.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title='Trainer Timeline', u=u, css='tt.css') + body


def dossie_html(d):
    if not d.get('sinopse'):
        return ''
    paras = ''.join(f'<p>{H.escape(t)}</p>' for t in d['sinopse'])
    extras = ''.join(
        f'<details class="extra"><summary>{H.escape(e["titulo"])}</summary><p>{H.escape(e["texto"])}</p></details>'
        for e in d.get('extras', []))
    ficha = ''.join(f'<div><dt>{H.escape(k)}</dt><dd>{H.escape(v)}</dd></div>' for k, v in d.get('ficha', []))
    selo = ' <span class="draft">Rascunho</span>' if d.get('rascunho') else ''
    return f'''<section class="board" id="dossie"><h2>Dossiê{selo}</h2>
<div class="dossie"><article class="sin">{paras}{extras}</article><aside class="ficha"><h3>Ficha</h3><dl>{ficha}</dl></aside></div></section>'''


def page_region(caps, i, u, HEAD, SRC):
    c = caps[i]
    d, cor, mapa = info(c, SRC)
    h = open(os.path.join(SRC, c['href']), encoding='utf-8').read() if c['href'] else ''
    boards = re.findall(r'<section class="board"><h2 class="lab">(.*?)</h2>(<div class="fit".*?)</section>', h, re.S)
    prev = caps[i - 1] if i > 0 else None
    nxt = caps[i + 1] if i + 1 < len(caps) else None
    secs = [dossie_html(d)]
    for lab, fit in boards:
        fit = fit.replace('src="../img/', f'src="{u}img/')
        title = 'Trainer Card' if 'CARD' in lab else 'Hall of Fame' if 'HALL' in lab else lab.title()
        sid = 'card' if 'CARD' in lab else 'hof'
        secs.append(f'<section class="board" id="{sid}"><h2>{title}</h2><div class="frame">{fit}</div></section>')
    if not c['href']:
        secs.append(f'''<section class="board" id="card"><h2>Trainer Card</h2><div class="frame piedro">
<img class="pfull art" src="{u}img/piedro-saudacao.webp" alt="Piedro acenando, de roupa preta e verde e bermuda cargo">
<div class="pinfo"><span class="chip">Pokémon Champions</span><h3>Piedro</h3>
<p>O treinador que guia as aulas da Champion Academy.</p>
<a class="btn" href="https://piedrooh.github.io/champion-academy/">Abrir a Champion Academy</a></div></div></section>''')
    if os.path.exists(f"img/concept/{c['slug']}.webp"):
        secs.append(f'''<section class="board" id="concept"><h2>Concept sheet</h2><a class="frame sheet" href="{u}img/concept/{c['slug']}-full.webp" target="_blank" rel="noopener"><img class="art" src="{u}img/concept/{c['slug']}.webp" alt="Concept sheet do Piedro em {H.escape(c['name'])}: arte principal, turnaround, ficha e paleta" loading="lazy" width="2400" height="1400"><span class="zoom">Ver em tamanho cheio</span></a></section>''')
    secs = [x for x in secs if x]
    names = {'dossie': 'Dossiê', 'card': 'Trainer Card', 'hof': 'Hall of Fame', 'concept': 'Concept sheet'}
    ids = re.findall(r'<section class="board" id="(\w+)">', ''.join(secs))
    tabs = ('<nav class="mtabs">' + ''.join(f'<a class="mtab" href="#{x}">{names[x]}</a>' for x in ids) + '</nav>'
            if len(ids) > 1 else '')

    def navcard(x, cls, lbl):
        if not x:
            return '<span></span>'
        return f'''<a class="nb {cls}" href="{x['slug']}.html" style="--rc:{info(x, SRC)[1]}">{portrait(x, u, 'mini')}<span><small>{lbl}</small><b>{H.escape(x['name'])}</b><em>{H.escape(x['game'])}</em></span></a>'''
    tp = f'<a class="tbtn" href="{prev["slug"]}.html" aria-label="Capítulo anterior: {H.escape(prev["name"])}">◀</a>' if prev else ''
    tn = f'<a class="tbtn" href="{nxt["slug"]}.html" aria-label="Próximo capítulo: {H.escape(nxt["name"])}">▶</a>' if nxt else ''
    bgm = f"background-image:url('{u}{mapa}')" if mapa else ''
    body = f'''<div class="bg" aria-hidden="true"></div>
<header class="top"><a class="back" href="../index.html" aria-label="Voltar à linha do tempo"><span class="ar">◀</span><span>Linha do tempo</span></a>
<h1>{H.escape(c['name'])}<small>{H.escape(c['game'])}</small></h1>{tp}{tn}</header>
<main style="--rc:{cor}">
<section class="banner"><span class="mapbg" style="{bgm}"></span>
  <div class="bn-pt">{portrait(c, u, 'cpt')}</div>
  <div class="bn-txt"><span class="bn-num">Capítulo {c['num']}</span><h2 class="bn-name">{H.escape(c['name'])}</h2><p class="bn-game">{H.escape(c['game'])}</p><span class="chip">{H.escape(age_label(c['age']))}</span></div>
</section>
{tabs}
{chr(10).join(secs)}
<nav class="pn">{navcard(prev, 'prev', 'Anterior')}{navcard(nxt, 'next', 'Próximo')}</nav>
</main>
<script src="{u}fit.js"></script><script src="../tt.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title=f"{c['name']} — {c['game']} · Trainer Timeline", u=u, css='../tt.css') + body
