"""Montagem das páginas (início e capítulos). Usado por tools/redesign.py."""
import os, re, json, html as H

DOS = json.load(open('tools/dossie.json', encoding='utf-8'))
APE = json.load(open('tools/apelidos.json', encoding='utf-8'))


def equipe(h):
    """Pokémon do Trainer Card: (espécie, apelido, arte, mega)."""
    s = h.find('<section class="board">')
    if s < 0:
        return []
    b = h[s:h.index('</section>', s)]
    out = []
    for blk in re.split(r'(?=<div style="width:136px;display:flex;flex-direction:column)', b)[1:]:
        m = re.search(r'<img class="pk[^"]*" src="\.\./(img/[^"]+)" alt="([^"]+)"', blk)
        if not m or m.group(2) == 'Mega Stone':
            continue
        t = re.findall(r'<div class="(?:win tx|washi tag)"[^>]*>([^<]+)</div>', blk)
        if not t:
            continue
        cut = blk[:blk.find(t[-1]) + len(t[-1])]
        pd = re.search(r'src="\.\./(img/[^"]+)" alt="Mega Stone"', blk)
        out.append(dict(arte=m.group(1), esp=H.unescape(m.group(2)), ape=H.unescape(t[-1].strip()), mega='alt="Mega Stone"' in cut, pedra=pd.group(1) if pd else ''))
    return out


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



# ---------- v4: estilo aprovado (conceito de Kalos), com um toque por geração ----------
import base64, hashlib
from PIL import Image
V = hashlib.md5((open('tools/tt.css','rb').read() + open('tools/tt.js','rb').read())).hexdigest()[:8]

TEMA = {  # geração do jogo jogado em cada capítulo
    'kanto': 'gba',
    'johto': 'ds', 'unova-white': 'ds', 'unova-white-2': 'ds',
    'kalos': '3ds', 'alola': '3ds', 'hoenn': '3ds',
    'go': 'go', 'go-30': 'go',
}  # o resto é Switch

SETA_E = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2 4 8l7 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
SETA_D = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 2 7 6-7 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'


VARIANTE = {'hisui': 'lt', 'sinnoh': 'lt', 'unova-white': 'lt', 'unova-white-2': 'lt',
            'lumiose': 'dk', 'champions': 'dk', 'piedro': 'dk', 'hoenn': 'dk'}


def tema(slug):
    """Classes do capítulo: geração (th-*), jogo (g-*) e se o fundo é claro (lt) ou painel escuro (dk)."""
    return f"{TEMA.get(slug, 'switch')} g-{slug} {VARIANTE.get(slug, '')}".strip()


def animados(h, slug):
    """Sprites animados do Hall of Fame, na ordem; os embutidos viram arquivos em img/anim/."""
    s = h.find('HALL OF FAME')
    if s < 0:
        return []
    out = []
    os.makedirs('img/anim', exist_ok=True)
    for i, src in enumerate(re.findall(r'<img class="pk" src="([^"]+)" alt="[^"]* animated sprite"', h[s:])):
        if src.startswith('data:'):
            path = f'img/anim/{slug}-{i}.gif'
            data = base64.b64decode(src.split(',', 1)[1])
            if not os.path.exists(path) or open(path, 'rb').read() != data:
                open(path, 'wb').write(data)
            out.append(path)
        else:
            out.append(src.replace('../', '', 1))
    return out


REG3D = {'paldea-violet', 'paldea-scarlet', 'champions', 'kalos', 'lumiose'}  # algum Pokémon sem 2D animado: região toda em 3D


def id2d(esp, pre='2d'):
    """Espécie do Trainer Card -> sprite 2D (estilo Black/White) em img/hof/2d-<id>.gif, ou None."""
    e = esp.strip(); sh = e.lower().startswith('shiny ')
    e = e[6:] if sh else e
    e = e.lower().replace("'", '').replace('’', '')
    regras = [(r'^hisuian (.+)', r'\1-hisui'), (r'^(.+) \(hisui\)$', r'\1-hisui'), (r'^alolan (.+)', r'\1-alola'),
              (r'^(.+) de galar$', r'\1-galar'), (r'^mega (.+)', r'\1-mega'), (r'^lycanroc dusk form$', 'lycanroc-dusk'),
              (r'^meowstic \(female\)$', 'meowstic-f'), (r'^zygarde 10% forme$', 'zygarde-10'),
              (r'^eternal flower floette$', 'floette-eternal'), (r'^gimmighoul \(roaming form\)$', 'gimmighoul-roaming'),
              (r'^porygon-z$', 'porygonz')]
    for a, b in regras:
        if re.match(a, e):
            e = re.sub(a, b, e); break
    e = e.replace(' ', '-') + ('_s' if sh else '')
    return f'img/hof/{pre}-{e}.gif' if os.path.exists(f'img/hof/{pre}-{e}.gif') else None


def hof_2d(fit, pre='2d'):
    """Troca as sprites do Hall of Fame pelas 2D."""
    apel = {'corvisquire': 'corvisquire', 'thwackey': 'thwackey', "farfetch'd de galar": 'farfetchd-galar'}
    def tr(m):
        k = apel.get(m.group(3).lower(), m.group(3))
        f = f'img/hof/{pre}-{k}.gif'
        if not os.path.exists(f):
            return m.group(0)
        ini = m.group(1).replace('class="pk"', 'class="pk bob"') if Image.open(f).n_frames == 1 else m.group(1)
        return f'{ini}../{f}{m.group(2)}'
    fit = re.sub(r'(<img class="pk" src=")[^"]+(" alt="([^"]*) animated sprite")', tr, fit)
    def tam(m):
        w, h = Image.open(m.group(2)).size
        k = min(1.4, 140 / h) if "/2d-" in m.group(2) else min(1.05, 130 / h)
        return f'{m.group(1)}width:{round(w * k)}px;height:{round(h * k)}px'
    fit = re.sub(r'(<img class="pk(?: bob)?" src="\.\./(img/hof/[23]d-[^"]+)" alt="[^"]*" style="[^"]*?)width:\d+px;height:\d+px', tam, fit)
    # a caixa de cada sprite acompanha o tamanho novo, para todas pisarem na mesma linha
    def caixa(m):
        return f'{m.group(1)}width:{m.group(4)}px;height:{m.group(5)}px{m.group(2)}{m.group(3)}width:{m.group(4)}px;height:{m.group(5)}px'
    return re.sub(r'(<div style="position:relative;)width:\d+px;height:\d+px("><div style="position:absolute;left:50%;bottom:-5px[^>]*></div>)(<img class="pk(?: bob)?" src="\.\./img/hof/[23]d-[^"]+" alt="[^"]*" style="[^"]*?)width:(\d+)px;height:(\d+)px', caixa, fit)

def tam_spr(path, mega=False):
    """Tamanho de exibição em px: escala inteira da sprite, sem achatar."""
    w, h = Image.open(path).size
    if mega:
        k = min(1.6, 280 / h, 330 / w)
    else:
        k = min(1.25 if '/3d-' in path else 1.5, 130 / h, 135 / w)
    return round(w * k), round(h * k)


GMAX = {'melmetal', 'rillaboom', 'corviknight', 'cinderace', 'inteleon', 'charizard', 'pikachu', 'eevee', 'snorlax', 'gengar', 'lapras', 'machamp', 'kingler', 'butterfree', 'meowth', 'garbodor', 'drednaw', 'centiskorch', 'sandaconda', 'coalossal', 'flapple', 'appletun', 'orbeetle', 'toxtricity', 'alcremie', 'copperajah', 'duraludon', 'grimmsnarl', 'hatterene'}
# Z-Crystal: o exclusivo quando existe, senão o do primeiro tipo
ZCRYSTAL = {'Incineroar': ('incinium-z', 'Incinium Z'), 'Lycanroc Dusk Form': ('lycanium-z', 'Lycanium Z'),
            'Naganadel': ('poisonium-z', 'Poisonium Z'), 'Mudsdale': ('groundium-z', 'Groundium Z'),
            'Alolan Ninetales': ('icium-z', 'Icium Z'), 'Wishiwashi': ('waterium-z', 'Waterium Z'),
            'Silvally': ('normalium-z', 'Normalium Z')}

SILVALLY = [('normal', 'Normal'), ('fighting', 'Lutador'), ('flying', 'Voador'), ('poison', 'Venenoso'), ('ground', 'Terrestre'),
            ('rock', 'Pedra'), ('bug', 'Inseto'), ('ghost', 'Fantasma'), ('steel', 'Aço'), ('fire', 'Fogo'), ('water', 'Água'),
            ('grass', 'Planta'), ('electric', 'Elétrico'), ('psychic', 'Psíquico'), ('ice', 'Gelo'), ('dragon', 'Dragão'),
            ('dark', 'Sombrio'), ('fairy', 'Fada')]


def pokemon_html(h, u, slug):
    eq = equipe(h)
    if not eq:
        return ''
    anim = animados(h, slug)
    if len(anim) != len(eq):
        anim = [None] * len(eq)
    norm = lambda x: re.sub(r'[^a-z]', '', x.lower())
    mons = []
    for p, a_src in zip(eq, anim):
        esp = p['esp']; shiny = esp.startswith('Shiny ')
        a_src = id2d(esp, '3d' if slug in REG3D else '2d') or a_src
        mega_src = None
        if slug == 'lumiose' and p['mega'] and a_src:
            base = re.sub(r'^img/hof/3d-|\.gif$', '', a_src)
            base = {'zygarde-10': 'zygarde', 'floette-eternal': 'floette'}.get(base, base)
            mega_src = f'img/hof/3d-{base}-mega.gif' if os.path.exists(f'img/hof/3d-{base}-mega.gif') else None
        mkind = 'Mega'
        if slug == 'galar' and a_src:
            base = re.sub(r'^img/hof/2d-|\.gif$', '', a_src)
            g = f'img/hof/2d-{base.replace("_s", "")}-gmax{"_s" if base.endswith("_s") else ""}.gif'
            if base.replace('_s', '') in GMAX and os.path.exists(g):
                mega_src, mkind = g, 'Gigantamax'
        nome = esp[6:] if shiny else esp
        sem = any(norm(p['ape']) == norm(w) for w in nome.split()) or norm(p['ape']) == norm(nome)
        a = APE.get(p['ape'], {})
        if sem:
            fala = 'Ainda sem apelido.'
        elif a.get('texto'):
            fala = H.escape(a['texto']) + (' <em>Palpite</em>' if a.get('palpite') else '')
        else:
            fala = 'Inspiração a definir.'
        titulo = H.escape(nome) if sem else H.escape(p['ape'].title() if p['ape'].isupper() else p['ape'])
        sub = '' if sem else f'<span>{H.escape(nome)}</span>'
        if a_src:
            est = '' if not a_src.endswith('.gif') or Image.open(a_src).n_frames > 1 else ' bob'
            sw, sh = tam_spr(a_src)
            spr = f'<div class="spr{est}"><img src="{u}{a_src}" alt="{H.escape(esp)}" loading="lazy" style="width:{sw}px;height:{sh}px"></div>'
        else:
            spr = f'<div class="spr still"><img src="{u}{p["arte"]}" alt="{H.escape(esp)}" loading="lazy"></div>'
        chips = ('<i class="chip sh">Shiny</i>' if shiny else '') + ('<i class="chip mg">Mega</i>' if p['mega'] and not mega_src else '')
        mg = ''
        if mega_src:
            aw, ah = tam_spr(a_src); bw, bh = tam_spr(mega_src, True)
            acao = 'Mega evoluir' if mkind == 'Mega' else 'Gigantamax'
            icone = p['pedra'] if mkind == 'Mega' else 'img/itens/dynamax-band.png'
            mg = (f'<button class="mstone{" gmax" if mkind != "Mega" else ""}" type="button" aria-pressed="false" data-k="{mkind}" data-a="{u}{a_src}" data-b="{u}{mega_src}" data-n="{H.escape(nome)}" '
                  f'data-as="width:{aw}px;height:{ah}px" data-bs="width:{bw}px;height:{bh}px" '
                  f'aria-label="{acao} {H.escape(nome)}" title="{acao}"><img src="{u}{icone}" alt=""></button>')
        if slug == 'alola' and nome == 'Silvally' and a_src:
            sh_ = '_s' if shiny else ''
            fs = []
            for t, pt in SILVALLY:
                spr_t = a_src if t == 'normal' else f'img/hof/2d-silvally-{t}{sh_}.gif'
                if not os.path.exists(spr_t):
                    continue
                w_, h_ = tam_spr(spr_t)
                fs.append(f'{t}|{pt}|{u}{spr_t}|width:{w_}px;height:{h_}px|{u}img/itens/{t}-memory.png')
            mg += (f'<button class="mdisc" type="button" data-i="0" data-n="{H.escape(nome)}" data-f="{";".join(fs)}" '
                   f'aria-label="Trocar o disco de memória de {H.escape(nome)}" title="Disco de memória: Normal">'
                   f'<img src="{u}img/itens/normal-memory.png" alt=""></button>')
        elif slug == 'alola':
            zc = ZCRYSTAL.get(re.sub(r'^Shiny ', '', esp))
            if zc:
                mg += f'<span class="zcr" title="{zc[1]}" aria-label="{zc[1]}"><img src="{u}img/itens/{zc[0]}.png" alt=""></span>'
        mons.append(f'<div class="mon reveal">{spr}<div class="bar">{"<span class=chips>" + chips + "</span>" if chips else ""}<b>{titulo}</b>{sub}{mg}</div><p class="say">{fala}</p></div>')
    return f'<section class="blk" id="pokemon"><h2 class="sec"><b>{len(eq)}</b>Pokémon</h2><div class="party">{"".join(mons)}</div></section>'


def dossie_html(d):
    if not d.get('sinopse'):
        return ''
    paras = ''.join(f'<p>{H.escape(t)}</p>' for t in d['sinopse'])
    extras = ''.join(
        f'<details class="extra"><summary>{H.escape(e["titulo"])}</summary><p>{H.escape(e["texto"])}</p></details>'
        for e in d.get('extras', []))
    ficha = ''.join(
        f'<div class="{"w" if len(v) > 22 else ""}"><dt>{H.escape(k)}</dt><dd>{H.escape(v)}</dd></div>'
        for k, v in d.get('ficha', []))
    selo = '<em class="draft">Rascunho</em>' if d.get('rascunho') else ''
    return f'''<section class="blk" id="dossie"><h2 class="sec">Dossiê{selo}</h2>
<div class="dos"><div class="sin">{paras}{extras}</div><dl class="ficha">{ficha}</dl></div></section>'''


def medal(c, u):
    if not c['img']:
        return '<div class="medal"><span class="q">?</span></div>'
    g = ' gray' if c['gray'] else ''
    a = ' art' if c.get('art') else ''
    return f'<div class="medal"><img class="{g}{a}" src="{u}{c["img"]}" alt="{H.escape(c["alt"])}"></div>'


def mini(c, u):
    if not c['img']:
        return '<i class="mini q">?</i>'
    return f'<img class="mini{" gray" if c["gray"] else ""}{" art" if c.get("art") else ""}" src="{u}{c["img"]}" alt="">'


def fundo(cor, mapa, u):
    m = f"--map:url('{u}{mapa}')" if mapa else ''
    return f'<div class="bg" aria-hidden="true" style="{m}"><i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i></div>'


def jornada(caps, i):
    pos = sorted(range(len(caps)), key=lambda k: (caps[k]['num'], k)).index(i)
    return '<div class="journey" aria-label="Capítulo {} de {}">{}</div>'.format(
        caps[i]['num'], len(caps),
        ''.join(f'<i class="{"d" if j < pos else "d c" if j == pos else ""}"></i>' for j in range(len(caps))))


def _cv(n):
    import hashlib
    return hashlib.md5(open(f'img/concept/{n}.webp','rb').read()).hexdigest()[:8]


def page_region(caps, i, u, HEAD, SRC):
    c = caps[i]
    d, cor, mapa = info(c, SRC)
    h = open(os.path.join(SRC, c['href']), encoding='utf-8').read() if c['href'] else ''
    boards = re.findall(r'<section class="board"><h2 class="lab">(.*?)</h2>(<div class="fit".*?)</section>', h, re.S)
    prev = caps[i - 1] if i > 0 else None
    nxt = caps[i + 1] if i + 1 < len(caps) else None
    secs = [dossie_html(d), pokemon_html(h, u, c['slug'])]
    for lab, fit in boards:
        fit = hof_2d(fit, '3d' if c['slug'] in REG3D else '2d').replace('src="../img/', f'src="{u}img/')
        title = 'Trainer Card' if 'CARD' in lab else 'Hall of Fame' if 'HALL' in lab else lab.title()
        sid = 'card' if 'CARD' in lab else 'hof'
        secs.append(f'<section class="blk" id="{sid}"><h2 class="sec">{title}</h2><div class="frame">{fit}</div></section>')
    if not c['href']:
        secs.append(f'''<section class="blk" id="card"><h2 class="sec">Trainer Card</h2><div class="frame piedro">
<img class="pfull art" src="{u}img/piedro-saudacao.webp" alt="Piedro acenando, de roupa preta e verde e bermuda cargo">
<div class="pinfo"><h3>Piedro</h3><p>O treinador que guia as aulas da Champion Academy.</p>
<a class="gbtn wide" href="https://piedrooh.github.io/champion-academy/">Abrir a Champion Academy {SETA_D}</a></div></div></section>''')
    if os.path.exists(f"img/concept/{c['slug']}.webp"):
        secs.append(f'''<section class="blk" id="concept"><h2 class="sec">Concept sheet</h2><a class="frame sheet" href="{u}img/concept/{c['slug']}-full.webp?v={_cv(c['slug'] + '-full')}" target="_blank" rel="noopener"><img class="art" src="{u}img/concept/{c['slug']}.webp?v={_cv(c['slug'])}" alt="Concept sheet do Piedro em {H.escape(c['name'])}: arte principal, turnaround, ficha e paleta" loading="lazy" width="2400" height="1400"><span class="zoom">Ver em tamanho cheio</span></a></section>''')
    if not os.path.exists(f"img/concept/{c['slug']}.webp") and os.path.exists(f"img/vistas/{c['slug']}.webp"):
        _vv = hashlib.md5(open(f"img/vistas/{c['slug']}.webp", 'rb').read()).hexdigest()[:8]
        secs.append(f'''<section class="blk" id="vistas"><h2 class="sec">Vistas</h2><a class="frame sheet" href="{u}img/vistas/{c['slug']}.webp?v={_vv}" target="_blank" rel="noopener"><img class="art" src="{u}img/vistas/{c['slug']}.webp?v={_vv}" alt="Piedro em {H.escape(c['name'])} de frente, de perfil e de costas" loading="lazy" width="1344" height="756"><span class="zoom">Ver em tamanho cheio</span></a></section>''')
    secs = [x for x in secs if x]
    _ic = [k for k, x in enumerate(secs) if x.startswith('<section class="blk" id="card"')]
    _ih = [k for k, x in enumerate(secs) if x.startswith('<section class="blk" id="hof"')]
    if _ic and _ih and _ih[0] == _ic[0] + 1:
        secs[_ic[0]] = '<div class="duo">' + secs[_ic[0]] + secs[_ih[0]] + '</div>'
        del secs[_ih[0]]
    names = {'dossie': 'Dossiê', 'pokemon': 'Pokémon', 'card': 'Trainer Card', 'hof': 'Hall of Fame', 'concept': 'Concept sheet', 'vistas': 'Vistas'}
    ids = re.findall(r'<section class="blk" id="(\w+)">', ''.join(secs))
    tabs = ('<nav class="tabs">' + ''.join(f'<a class="mtab" href="#{x}">{names[x]}</a>' for x in ids) + '</nav>'
            if len(ids) > 1 else '')

    def nb(x, cls, lbl):
        if not x:
            return '<span></span>'
        inner = (f'{SETA_E}{mini(x, u)}<span><small>{lbl}</small>{H.escape(x["name"])}</span>' if cls == 'prev'
                 else f'<span><small>{lbl}</small>{H.escape(x["name"])}</span>{mini(x, u)}{SETA_D}')
        return f'<a class="gbtn nb {cls}" href="{x["slug"]}.html">{inner}</a>'
    tp = f'<a class="gbtn" href="{prev["slug"]}.html" aria-label="Capítulo anterior: {H.escape(prev["name"])}">{SETA_E}</a>' if prev else ''
    tn = f'<a class="gbtn" href="{nxt["slug"]}.html" aria-label="Próximo capítulo: {H.escape(nxt["name"])}">{SETA_D}</a>' if nxt else ''
    body = f'''<div class="pg th-{tema(c['slug'])}" style="--rc:{cor}">
{fundo(cor, mapa, u)}
<header class="top"><a class="gbtn wide back" href="../index.html" aria-label="Voltar à linha do tempo">{SETA_E}<span>Linha</span></a>
<h1>{H.escape(c['name'])}<small>{H.escape(c['game'])}</small></h1>{tp}{tn}</header>
<main>
<section class="hero">
  {medal(c, u)}
  <div class="htx">
  <h2 class="hn">{H.escape(c['name'])}</h2>
  <p class="hg">{H.escape(c['game'])}</p>
  <div class="stats"><span>Capítulo <b>{c['num']}</b></span><span>{H.escape(age_label(c['age']))}</span></div>
  {jornada(caps, i)}
  </div>
</section>
{tabs}
{chr(10).join(secs)}
<nav class="pn">{nb(prev, 'prev', 'Anterior')}{nb(nxt, 'next', 'Próximo')}</nav>
</main></div>
<script src="{u}fit.js"></script><script src="../tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title=f"{c['name']} — {c['game']} · Trainer Timeline", u=u, css=f'../tt.{V}.css') + body


def page_index(caps, u, HEAD, SRC):
    rows = []
    for c in caps:
        d, cor, mapa = info(c, SRC)
        rows.append(f'''<a class="mon chap reveal th-{tema(c['slug'])}" href="regiao/{c['slug']}.html" style="--rc:{cor}">
  <div class="spr">{mini(c, u)}<span class="num">{c['num']}</span></div>
  <div class="bar"><b>{H.escape(c['name'])}</b><span>{H.escape(c['game'])}</span><i class="age">{H.escape(age_label(c['age']))}</i></div>
</a>''')
    first = next(c for c in caps if c['num'] == 1)
    last = [c for c in caps if c['img']][-1]
    body = f'''<div class="pg th-3ds home" style="--rc:#7a4fd6">
{fundo('#7a4fd6', '', u)}
<header class="top"><a class="gbtn wide back" href="index.html"><img class="logo" src="{u}icons/favicon-64.png" alt=""><span>Trainer Timeline</span></a><span class="sp"></span></header>
<main>
<section class="hero">
  <h2 class="hn">Trainer Timeline</h2>
  <p class="hg">A jornada do Piedro, região por região, dos 10 aos 30 anos.</p>
  <div class="stats"><span><b>{len(caps)}</b> capítulos</span><span><b>{len(set(c['name'] for c in caps))}</b> regiões</span><span><b>20</b> anos</span></div>
  <a class="gbtn wide go" href="regiao/{first['slug']}.html">Começar pelo capítulo 1 {SETA_D}</a>
</section>
<h2 class="sec"><b>{len(caps)}</b>Capítulos</h2>
<div class="chapters">
{chr(10).join(rows)}
</div>
<p class="foot">Trainer Timeline, a jornada do treinador</p>
</main></div>
<script src="tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title='Trainer Timeline', u=u, css=f'tt.{V}.css') + body
