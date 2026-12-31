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


REG3D = {'paldea-violet', 'paldea-scarlet', 'champions', 'kalos', 'lumiose', 'hisui'}  # algum Pokémon sem 2D animado: região toda em 3D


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
        ini = re.sub(r'class="((?:aged )?)pk"', r'class="\1pk bob"', m.group(1)) if Image.open(f).n_frames == 1 else m.group(1)
        return f'{ini}../{f}{m.group(2)}'
    fit = re.sub(r'(<img class="(?:aged )?pk" src=")[^"]+(" alt="([^"]*) animated sprite")', tr, fit)   # Hisui usa "aged pk" (tom envelhecido)
    def tam(m):
        w, h = Image.open(m.group(2)).size
        k = min(1.4, 140 / h) if "/2d-" in m.group(2) else min(1.05, 130 / h)
        return f'{m.group(1)}width:{round(w * k)}px;height:{round(h * k)}px'
    fit = re.sub(r'(<img class="(?:aged )?pk(?: bob)?" src="\.\./(img/hof/[23]d-[^"]+)" alt="[^"]*" style="[^"]*?)width:\d+px;height:\d+px', tam, fit)
    # a caixa de cada sprite acompanha o tamanho novo, para todas pisarem na mesma linha
    def caixa(m):
        return f'{m.group(1)}width:{m.group(4)}px;height:{m.group(5)}px{m.group(2)}{m.group(3)}width:{m.group(4)}px;height:{m.group(5)}px'
    return re.sub(r'(<div style="position:relative;)width:\d+px;height:\d+px("><div style="position:absolute;left:50%;bottom:-5px[^>]*></div>)(<img class="(?:aged )?pk(?: bob)?" src="\.\./img/hof/[23]d-[^"]+" alt="[^"]*" style="[^"]*?)width:(\d+)px;height:(\d+)px', caixa, fit)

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
        a = APE.get(p['ape']) or APE.get(p['ape'].title(), {})   # o card escreve alguns apelidos em maiúsculas (AZAMIE)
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
            mg += (f'<button class="mdisc" type="button" data-i="0" data-n="{H.escape(nome)}" data-f="{"~".join(fs)}" '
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


def _sl(t):
    import unicodedata
    return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip('-')

def time_dados(slug):
    """dados do editor de time: região, se o Hall of Fame é 3D e a Nature de cada apelido que já está no card"""
    pers = json.load(open('tools/rancho_personalidade.json', encoding='utf-8')); ran = json.load(open('tools/rancho.json', encoding='utf-8'))
    nat = {a: v['nature'] for k, v in pers.items() if v.get('eq') == slug and k in ran for a in (ran[k].get('apes') or [ran[k].get('ape') or ran[k]['esp']])}   # sem apelido, o card usa o nome da espécie
    hab = {_sl(a): [ran[k]['area'], k in ('sharpedo', 'wishiwashi', 'gyarados-s')] for k, v in pers.items() if v.get('eq') == slug and k in ran for a in (ran[k].get('apes') or [ran[k].get('ape') or ran[k]['esp']])}
    return '<script type="application/json" id="time-dados">' + json.dumps({'r': slug, 'd3': slug in REG3D, 'nat': nat, 'hab': hab}, ensure_ascii=False).replace('</', '<\\/') + '</script>'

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
{time_dados(c['slug'])}
<script src="{u}fit.js"></script><script src="../tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title=f"{c['name']} — {c['game']} · Trainer Timeline", u=u, css=f'../tt.{V}.css') + body


def home_menu(u, first):
    return f'''<section class="hero">
  <header id="inicio">
    <h1>Trainer Card Life</h1>
    <details class="conta">
      <summary aria-label="Conta e login">Piedro <img src="{u}img/retrato-piedro-avatar-96.webp" alt=""></summary>
      <div class="tt-central-lugar"><div class="top"></div></div>
    </details>
  </header>
  <div class="prompt">Escolha um capítulo da sua jornada</div>
  <nav aria-label="Rancho">
    <a class="rch" href="rancho.html"><img src="{u}img/ranch-logo.webp" alt=""><span>Entrar no rancho</span><i aria-hidden="true"></i></a>
  </nav>
</section>
<main>
<div class="actions"><h2>Capítulos</h2><a href="regiao/{first['slug']}.html">Começar pelo capítulo 1 <b aria-hidden="true">›</b></a></div>'''


HOME_FOOT = '''<footer class="rodape">
  <details><summary><b aria-hidden="true">?</b> Ajuda</summary>
    <div>Toque em um capítulo para ver o Trainer Card. Para editar os times, abra o menu do avatar e entre com o Google. No rancho, toque no mapa ou use as setas para andar.</div>
  </details>
  <a href="#inicio"><b aria-hidden="true">↑</b> Voltar ao topo</a>
</footer>'''


def page_index(caps, u, HEAD, SRC):
    rows = []
    for c in caps:
        d, cor, mapa = info(c, SRC)
        if c['slug'] == 'hisui':  # mesma estrutura dos outros; o retrato é colorido e sem fundo, e o papel entra pelo CSS
            c = dict(c, img='img/hisui/retrato.png', gray=False)
        rows.append(f'''<a class="mon chap reveal th-{tema(c['slug'])}" href="regiao/{c['slug']}.html" style="--rc:{cor}">
  <div class="spr">{mini(c, u)}<span class="num">{c['num']}</span></div>
  <div class="bar"><b>{H.escape(c['name'])}</b><span>{H.escape(c['game'])}</span><i class="age">{H.escape(age_label(c['age']))}</i></div>
</a>''')
    first = next(c for c in caps if c['num'] == 1)
    last = [c for c in caps if c['img']][-1]
    body = f'''<div class="pg th-3ds home" style="--rc:#7a4fd6">
{fundo('#7a4fd6', '', u)}
{home_menu(u, first)}
<div class="chapters">
{chr(10).join(rows)}
</div>
<p class="foot">Trainer Timeline, a jornada do treinador</p>
</main></div>
{HOME_FOOT}
<script src="tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title='Trainer Card Life', u=u, css=f'tt.{V}.css').replace('</head>', f'<link rel="stylesheet" href="{u}jornada.css">\n</head>') + body


# ---------- Rancho: cada Pokémon do time solto na área do seu tipo ----------
RANCHO_AREAS = [  # (id, nome, frase, onde o chão começa, cenário)
    ('floresta', 'Floresta', 'Planta e inseto, entre as árvores.', .42, 'tr'),
    ('campo', 'Campo', 'Os normais, no pasto aberto.', .48, 'hl'),
    ('lago', 'Lago', 'Os de água, na beira e no raso.', .40, 'wv'),
    ('vulcao', 'Vulcão', 'Os de fogo, perto da lava.', .50, 'vc'),
    ('montanha', 'Montanha', 'Pedra, terra e aço, no meio das rochas.', .46, 'mt'),
    ('dojo', 'Dojo', 'Os lutadores, treinando no tatame.', .38, 'dj'),
    ('ceu', 'Céu', 'Os dragões e voadores, entre as nuvens.', .08, 'cl'),
    ('jardim', 'Jardim', 'Psíquicos e fadas, no meio das flores.', .46, 'fl'),
    ('usina', 'Usina', 'Os elétricos, perto das torres de energia.', .50, 'pw'),
    ('neve', 'Neve', 'Os de gelo, no campo nevado.', .48, 'sn'),
    ('escura', 'Floresta Escura', 'Sombrios e venenosos, na noite.', .46, 'dk'),
]

_SV = {
 'tr': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">' + ''.join(f'<path d="M{x} {y}l-{s} {s*2.2}h{s*2}z" fill="{c}"/><rect x="{x-3}" y="{y+s*2.2}" width="6" height="{s*.5}" fill="#4a3220"/>' for x, y, s, c in [(20,40,26,'#2f7a3c'),(70,24,32,'#24663a'),(130,46,24,'#348a44'),(190,20,34,'#2a7040'),(250,42,26,'#2f7a3c'),(310,26,30,'#24663a'),(370,44,24,'#348a44')]) + '</svg>',
 'hl': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M0 110 Q90 60 190 100 T400 90 V200 H0z" fill="#8fd46a"/><path d="M0 130 Q120 95 240 125 T400 120 V200 H0z" fill="#6cbf4f"/>' + ''.join(f'<rect x="{x}" y="112" width="5" height="26" fill="#a0703a"/>' for x in range(14, 400, 46)) + '<rect x="0" y="118" width="400" height="4" fill="#b98447"/><rect x="0" y="128" width="400" height="4" fill="#b98447"/></svg>',
 'wv': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M0 70 Q100 55 200 70 T400 70 V200 H0z" fill="#3d8fd6"/>' + ''.join(f'<path d="M{x} {y} q12 -7 24 0" stroke="#bfe3ff" stroke-width="3" fill="none" stroke-linecap="round"/>' for x, y in [(30,100),(120,130),(220,95),(310,140),(70,165),(260,175),(350,110)]) + '<path d="M0 60 Q60 50 120 62 V80 Q60 70 0 78z" fill="#e8d59a"/></svg>',
 'vc': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M140 110 L200 20 L230 20 L290 110z" fill="#5a2a24"/><path d="M200 20 h30 l-8 14 h-14z" fill="#ff8a2a"/><path d="M212 34 q-6 40 -24 76 h12 q14 -34 18 -76z" fill="#ff6a1a" opacity=".85"/><path d="M0 110 H400 V200 H0z" fill="#3a1e1a"/>' + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r/3}" fill="#ff7a22" opacity=".8"/>' for x, y, r in [(60,150,26),(300,170,30),(180,185,20)]) + '</svg>',
 'mt': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M0 100 L70 30 L130 90 L200 10 L280 95 L340 40 L400 90 V200 H0z" fill="#7d7f8c"/><path d="M200 10 L222 34 L200 30 L180 32z M70 30 L86 46 L60 44z" fill="#eef"/><path d="M0 120 H400 V200 H0z" fill="#9b8f80"/>' + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.6}" fill="#7a6e62"/>' for x, y, r in [(40,160,14),(170,185,10),(330,150,16),(260,190,9)]) + '</svg>',
 'dj': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><rect width="400" height="80" fill="#efe4c8"/>' + ''.join(f'<rect x="{x}" y="0" width="4" height="80" fill="#8a5a32"/>' for x in range(0, 400, 50)) + '<rect y="40" width="400" height="3" fill="#8a5a32"/><rect y="78" width="400" height="6" fill="#6b4022"/>' + ''.join(f'<rect x="{x}" y="84" width="98" height="116" fill="{"#c9c27a" if (x//100)%2 else "#d6cf88"}" stroke="#8a8450" stroke-width="2"/>' for x in range(0, 400, 100)) + '</svg>',
 'cl': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">' + ''.join(f'<g fill="#fff" opacity=".9"><ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.45}"/><ellipse cx="{x+r*.5}" cy="{y-r*.25}" rx="{r*.6}" ry="{r*.4}"/></g>' for x, y, r in [(60,40,34),(250,30,40),(360,90,30),(150,120,36),(40,170,30),(300,175,38)]) + '</svg>',
 'fl': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M0 100 H400 V200 H0z" fill="#9fd88a"/>' + ''.join(f'<g><rect x="{x-1}" y="{y}" width="2" height="12" fill="#3f8a3a"/><circle cx="{x}" cy="{y}" r="5" fill="{c}"/><circle cx="{x}" cy="{y}" r="2" fill="#ffe27a"/></g>' for x, y, c in [(20,110,'#ff7aa8'),(60,140,'#c58cff'),(100,118,'#fff'),(150,170,'#ff7aa8'),(190,126,'#ffb35a'),(240,150,'#c58cff'),(280,112,'#fff'),(320,175,'#ff7aa8'),(360,132,'#ffb35a'),(390,160,'#c58cff'),(80,185,'#ffb35a'),(220,188,'#fff')]) + '</svg>',
 'pw': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">' + ''.join(f'<g stroke="#2a2f45" stroke-width="4" fill="none"><path d="M{x} 110 L{x+20} 20 L{x+40} 110 M{x+8} 70 H{x+32} M{x+4} 90 H{x+36} M{x+12} 45 H{x+28}"/></g>' for x in (30, 180, 330)) + '<path d="M50 30 Q125 60 200 30 T350 30" stroke="#2a2f45" stroke-width="2" fill="none"/><path d="M0 110 H400 V200 H0z" fill="#5d6274"/></svg>',
 'sn': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M0 100 Q100 70 200 96 T400 90 V200 H0z" fill="#f4f8ff"/><path d="M0 130 Q140 108 260 128 T400 124 V200 H0z" fill="#e2ecfb"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" opacity=".9"/>' for x, y, r in [(30,20,3),(90,50,2),(150,15,3),(210,60,2),(270,25,3),(330,55,2),(380,18,3),(120,80,2),(300,85,2)]) + '</svg>',
 'dk': '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">' + ''.join(f'<path d="M{x} 110 V{y} M{x} {y+20} l-14 -14 M{x} {y+34} l12 -12" stroke="#120a22" stroke-width="5" stroke-linecap="round" fill="none"/>' for x, y in [(40,40),(120,30),(210,50),(290,36),(370,44)]) + '<path d="M0 110 H400 V200 H0z" fill="#2c2340"/><ellipse cx="200" cy="160" rx="70" ry="14" fill="#5a3a7a" opacity=".6"/></svg>',
}


_SOLO = {
 'hl': ('<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="22" fill="#ffe27a"/></svg>', 'right 7% top 16%', '56px'),
 'dk': ('<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="20" fill="#f4f0d8"/><circle cx="38" cy="25" r="18" fill="#2a1b4a"/></svg>', 'right 8% top 18%', '50px'),
 'pw': ('<svg viewBox="0 0 30 60"><path d="M20 4 l-10 22 h10 l-8 26" stroke="#ffe23a" stroke-width="5" fill="none" stroke-linejoin="round"/></svg>', 'left 22% top 20%', 'auto 54px'),
}


def _bg(sv):
    t = 'url(&quot;data:image/svg+xml,' + _svurl(sv) + '&quot;)'
    if sv in _SOLO:
        a, pos, sz = _SOLO[sv]
        return f'background-image:url(&quot;data:image/svg+xml,{_svurl_raw(a)}&quot;),{t};background-repeat:no-repeat,repeat-x;background-position:{pos},center bottom;background-size:{sz},auto 100%'
    return 'background-image:' + t


def _svurl_raw(x):
    import urllib.parse
    return urllib.parse.quote(x.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1), safe=' =:/,.-')


def _svurl(sv):
    import urllib.parse
    x = _SV[sv].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1).replace(' preserveAspectRatio="xMidYMax slice"', '')
    return urllib.parse.quote(x, safe=' =:/,.-')


def page_ranch(u, HEAD, walk, info_mons, credito):
    porarea = {}
    for w in walk:
        nome = os.path.basename(w.split('|')[0])[:-4]
        d = info_mons.get(nome)
        if not d:
            continue
        rot = (d['ape'] + ' · ' + d['esp']) if d['ape'] else d['esp']
        porarea.setdefault(d['area'], []).append('|'.join((u + x if x.startswith('img/') else x) for x in w.split('|')) + '|' + rot.replace('|', ' ').replace(',', ' '))
    zonas = []
    for aid, nome, frase, chao, sv in RANCHO_AREAS:
        lst = porarea.get(aid, [])
        if not lst:
            continue
        zonas.append(f'''<section class="zona z-{aid}" data-chao="{chao}" data-mons="{H.escape(','.join(lst))}">
  <div class="cen" aria-hidden="true" style="{_bg(sv)}"></div>
  <header class="zh"><b>{nome}</b><span>{frase}</span><i>{len(lst)}</i></header>
</section>''')
    body = f'''<div class="pg th-3ds rancho" style="--rc:#3f9a4f">
{fundo('#3f9a4f', '', u)}
<header class="top"><a class="gbtn wide back" href="index.html">{SETA_E}<span>Trainer Timeline</span></a><span class="sp"></span></header>
<main>
<section class="hero rh">
  <h2 class="hn">Rancho</h2>
  <p class="hg">Os Pokémon do time, cada um na área do seu tipo. Toque em um para ver o apelido.</p>
</section>
{chr(10).join(zonas)}
<p class="foot cred">{credito}</p>
</main></div>
<script src="tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    return HEAD.format(title='Rancho · Trainer Timeline', u=u, css=f'tt.{V}.css') + body


# ---------- Reserva do Professor Willow: um mapa só, com cada Pokémon no seu habitat ----------
VOO = {'swellow': ['img/reserva/a/swellow-voo.png', 32, 56, 2, [9, 9]]}   # Swellow: asas fechadas/abertas tiradas do FlapAround do PMD (uma direção por linha); o Float é deitado, de asas abertas


VOO.update(json.load(open('tools/reserva_voo.json')))   # Hover ou FlapAround do PMD (tools/reserva_voo.py)
VOADORES = {'salamence', 'swellow', 'corvisquire', 'talonflame', 'togekiss', 'unfezant', 'rufflet'}   # o Salamence já anda de asa aberta: voa com a folha de andar
NADADORES = {'sharpedo', 'wishiwashi', 'gyarados-s'}
MEIO = {'sharpedo': .28, 'wishiwashi': .42, 'gyarados-s': .4}
MEIO_SEM_ACAO = set()   # o Sharpedo de Pokémon Ranger mergulhava na pose; o do PMD (29/12) usa a máscara como os outros
FORA = {'rillaboom', 'sirfetchd', 'carvanha', 'tirtouga'}   # Carvanha virou Sharpedo (Bruno, 28/12); os do Champions são os mesmos de antes, já evoluídos (Bruno, 28/12); os do GO já moram pela região de origem
AJUSTE_K = {'tauros': 1.2, 'meganium-s': 1.5, 'sneasler': 1.2, 'salamence': 1.5, 'wishiwashi': .85, 'sharpedo': 1.53, 'quaquaval': 1.4, 'miraidon': 1.2, 'ampharos': 1.4,   # Bruno, 28/12: Miraidon bem menor, Ampharos um pouco
              # a crista alta faz o corpo parecer pequeno
            'dratini': 1.1}     # 1,8 m de comprimento, mas é fino e fica enrolado

def page_reserva(u, HEAD, walk, info_mons, credito, dados):
    import numpy as _np
    from PIL import Image as _I
    anim = json.load(open('tools/reserva_anim.json', encoding='utf-8'))['mons']
    tam = json.load(open('tools/reserva_tamanhos.json'))
    TERRA = json.load(open('tools/reserva_terra.json'))
    PERS = json.load(open('tools/rancho_personalidade.json', encoding='utf-8'))   # Nature, jornada e relações (conceito de 29/12)
    def _pe(path, fw, fh):
        a = _np.array(_I.open(path).convert('RGBA'))[..., 3] > 0; r = []
        for y in range(a.shape[0] // fh):
            ys = _np.where(a[y * fh:(y + 1) * fh].any(1))[0]; r.append(int(fh - ys[-1] - 1) if len(ys) else 0)
        return r
    mons = []
    # PMD (walk da página inicial) e, depois, os que vêm das sprites de Pokémon Ranger (tools/reserva_ranger.py)
    # e as formas alternativas (tools/reserva_formas.py), que tomam o lugar da forma normal
    cands = []; EXTRA = json.load(open('tools/reserva_ranger.json', encoding='utf-8'))
    EXTRA.update(json.load(open('tools/reserva_formas.json', encoding='utf-8')))
    EXTRA.update(json.load(open('tools/reserva_avulsas.json', encoding='utf-8')))   # folhas mandadas pelo Bruno: Zebstrika (tools/reserva_avulsas.py)
    for w in walk:
        p = w.split('|'); nome = os.path.basename(p[0])[:-4]; A = anim.get(nome)
        if A and nome not in EXTRA: cands.append((nome, [p[0], int(p[1]), int(p[2]), int(p[3]), A['walk']['du'], A['walk']['o']], A))
    for nome, A in EXTRA.items():
        cands.append((nome, A['walk'], A))
    for nome, wk, A in cands:
        d = info_mons.get(nome)
        if not d or nome in FORA:
            continue
        # todas as folhas do Pokémon numa imagem só (atlas): trocar de animação não troca de imagem, então nada pisca
        fs = [('w', wk), ('i', A['idle'])]
        if 'sleep' in A: fs.append(('z', A['sleep']))
        fs += [('x', A[k]) for k in ('eat', 'pose', 'hop') if k in A]
        fs += [(k2, A[k]) for k, k2 in (('attack', 'at_'), ('hurt', 'hu')) if k in A]   # golpe e dor: batalhas e encontros
        if nome in VOO:
            f = VOO[nome]; fs.append(('f', [f[0], f[1], f[2], f[3], f[4] if len(f) > 4 else [9, 18, 9, 14], _pe(f[0], f[1], f[2])]))
        ims = [_I.open(f[0]).convert('RGBA') for _, f in fs]
        at = _I.new('RGBA', (max(i.width for i in ims), sum(i.height for i in ims))); y = 0
        m = {'a': d['area'], 'r': (d['ape'] + ' · ' + d['esp']) if d['ape'] else d['esp'], 'x': []}
        for (k, f), im in zip(fs, ims):
            at.paste(im, (0, y)); e = [f[1], f[2], f[3], f[4], f[5], y]; y += im.height
            if k == 'x': m['x'].append(e)
            elif k == 'at_': m['ba'] = e
            else: m[k] = e
        os.makedirs('img/reserva/a/atlas', exist_ok=True)
        import hashlib; hs = hashlib.md5(at.tobytes()).hexdigest()[:8]   # marca do conteúdo no nome: o navegador não mostra imagem velha
        for velho in os.listdir('img/reserva/a/atlas'):
            if velho.startswith(nome + '.') or (velho.startswith(nome + '-') and len(velho) == len(nome) + 13 and velho != f'{nome}-{hs}.png'): os.remove('img/reserva/a/atlas/' + velho)
        if not os.path.exists(f'img/reserva/a/atlas/{nome}-{hs}.png'): at.save(f'img/reserva/a/atlas/{nome}-{hs}.png', optimize=True)
        m['at'] = [u + f'img/reserva/a/atlas/{nome}-{hs}.png', at.width, at.height]
        if A.get('sub'): m['sub'] = 1   # nada com a folha submersa (Gemini, 29/12)
        if A.get('sub') and nome in TERRA: m['seco'] = dict(TERRA[nome], at=[u + TERRA[nome]['at'][0]] + TERRA[nome]['at'][1:])   # folha de terra, para acompanhar o treinador (tools/reserva_terra.py)
        if os.path.exists(f'img/reserva/som/gritos/{nome}.mp3'): m['gr'] = u + f'img/reserva/som/gritos/{nome}.mp3'   # grito (PokeAPI/cries)
        if nome in VOADORES: m['v'] = 1
        if nome in NADADORES: m['n'] = 1
        if nome in MEIO: m['meio'] = MEIO[nome]   # parte do corpo que fica dentro d'água
        if nome in MEIO_SEM_ACAO: m['mx'] = 1   # nas ações (mergulho) a folha já mostra só a barbatana
        bb = _I.open(A['idle'][0]).convert('RGBA').crop((0, 0, A['idle'][1], A['idle'][2])).getbbox()
        m['ch'] = bb[3] - bb[1]   # altura do corpo, para pôr o balão em cima da cabeça
        m['k'] = max(.85, min(1.8, AJUSTE_K.get(nome, tam.get(nome, {}).get('k', 1)))); m['lw'] = bb[2] - bb[0]
        pp = PERS.get(nome)
        if pp:   # o jeito (família da Nature) muda o comportamento; a jornada e as relações mudam os encontros
            m['id'] = nome; m['nature'] = pp.get('nature'); m['pe'] = pp['fam']; m['eq'] = pp['eq']
            if pp.get('dr'): m['dr'] = 1   # dragão
            if pp['am']: m['am'] = pp['am']
            if pp['ri']: m['ri'] = pp['ri']
        if d.get('apes'):   # dois Pokémon da mesma espécie no time (Quixote e Elfya, Kirlia): um morador para cada, com a mesma folha
            ids = [nome + '-' + _sl(a) for a in d['apes']]
            for i, a in enumerate(d['apes']):
                m2 = dict(m); m2['r'] = a + ' · ' + d['esp']; m2['id'] = ids[i]; m2['am'] = list(m.get('am', [])) + [x for x in ids if x != ids[i]]; mons.append(m2)
            continue
        mons.append(m)
    for n in json.load(open('tools/reserva_npc.json', encoding='utf-8')):   # pesquisadores e treinadores (Pokémon Ranger)
        n = dict(n); n['at'] = [u + n['at'][0]] + n['at'][1:]; mons.append(n)
    dados = dict(dados); dados['mons'] = mons; dados['u'] = u
    dados['nado'] = json.load(open('tools/nado.json', encoding='utf-8'))   # Empoleon e Floatzel nadando, Torkoal na lava (tools/nado.py)
    # marca de versão das imagens dos mapas e objetos (o nome não muda): o navegador e o app pegam a nova
    import hashlib as _hl; _h = _hl.md5()
    for _d, _, _fs in sorted(os.walk('img/reserva')):
        if '/a' in _d: continue
        for _f in sorted(_fs): _h.update(_f.encode()); _h.update(open(os.path.join(_d, _f), 'rb').read())
    dados['v'] = _h.hexdigest()[:8]
    # marca de versão dos sons (o nome não muda quando um som é trocado; sem ela o app tocava o arquivo velho do cache)
    _h2 = _hl.md5()
    for _d, _, _fs in sorted(os.walk('img/reserva/som')):
        for _f in sorted(_fs): _h2.update(_f.encode()); _h2.update(open(os.path.join(_d, _f), 'rb').read())
    dados['somv'] = _h2.hexdigest()[:8]
    js = json.dumps(dados, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    ordem = [('centro', 'Posto'), ('floresta', 'Floresta'), ('campo', 'Campo'), ('neve', 'Neve'), ('jardim', 'Jardim'), ('dojo', 'Dojo'), ('usina', 'Usina'),
             ('montanha', 'Montanha'), ('escura', 'Pântano'), ('lago', 'Lago'), ('vale', 'Vale dos Dragões'), ('vulcao', 'Vulcão'),
             ('celeiro', 'Celeiro')]
    chips = ''.join(f'<button type="button" class="ir" data-ir="{a}"><img alt="" src="{u}img/reserva/thumbs/{dados["cenas"][a]["mini"]}">{H.escape(n)}</button>' for a, n in ordem)
    EUN = {k: ','.join(map(str, v)) for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reserva_treinador.json'))).items()}
    body = f'''<div class="pg th-3ds reserva" style="--rc:#3f9a4f">
{fundo('#3f9a4f', '', u)}
<header class="top">
  <a class="voltar" href="index.html">{SETA_E}<span>Trainer Timeline</span></a>
  <img class="marca" src="{u}img/ranch-logo.webp" alt="Pokémon Ranch">
  <span class="sp"></span><span class="perfil">Piedro<img src="{u}img/retrato-piedro-avatar-96.webp" alt=""></span>
</header>
<main>
<div class="painel">
  <nav aria-label="Áreas do rancho" class="areas">
    <div class="titulo-areas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17"/></svg>Áreas <small></small></div>
    <div class="irs" id="lista-areas">{chips}</div>
    <button class="mais" type="button" aria-controls="lista-areas">Mais áreas</button>
  </nav>
  <section class="visor" aria-label="Mapa do rancho">
    <div class="comandos">
      <h1 aria-live="polite"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22Q-3 7 8 3Q12 1 16 3Q27 7 12 22M15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0"/></svg><span>Posto</span></h1>
      <button type="button" class="som" aria-pressed="false">Som desligado</button>
      <button type="button" class="zm" aria-pressed="false">Aproximar</button>
      <button type="button" class="tela">Tela cheia</button>
    </div>
    <div class="mapa-box"><div class="mapa" style="width:{dados['w']}px;height:{dados['h']}px"><img class="chao" src="{u}img/reserva/cena/{dados['cenas']['centro']['chao']}" width="{dados['w']}" height="{dados['h']}" alt="Mapa da área da reserva"></div></div>
  </section>
</div>
<div class="eus"><span>Passear como</span><button type="button" class="eu-bt" data-eu="piedro" data-n="{EUN['piedro']}" aria-pressed="false">Menino</button><button type="button" class="eu-bt" data-eu="solana" data-n="{EUN['solana']}" aria-pressed="false">Menina</button><small><span class="dica-pc">Use as setas, WASD ou toque no mapa.</span><span class="dica-toque">Toque no mapa para andar.</span><span class="dica-mj">Ande com o joystick. Dois dedos movem e afastam a câmera.</span></small><span class="dica">Toque em um Pokémon para chamar, levar junto ou brincar.</span></div>
<details class="creditos"><summary class="gbtn wide">Créditos</summary><p class="foot cred">{credito}</p></details>
</main></div>
<script type="application/json" id="reserva-dados">{js}</script>
<script src="tt.{V}.js"></script><script src="{u}app.js"></script></body></html>'''
    head = HEAD.format(title='PokeRanch · Trainer Timeline', u=u, css=f'tt.{V}.css')
    _ui = open('rancho-ui.css', 'rb').read(); _uh = hashlib.sha256(_ui).hexdigest()[:8]   # nome com a marca do conteúdo: o navegador não mostra CSS velho
    open(f'rancho-ui.{_uh}.css', 'wb').write(_ui)
    ui = f'<link rel="stylesheet" href="{u}rancho-ui.{_uh}.css">\n<script defer src="{u}rancho-ui.js"></script>\n'
    return head.replace('</head>', ui + '</head>') + body
