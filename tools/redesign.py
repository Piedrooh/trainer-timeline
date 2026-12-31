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
# dois Pokémon do próprio time, parados frente a frente no topo do início, com as sprites do PMD Sprite Repository
_pmd = json.load(open('img/pmd/pmd.json', encoding='utf-8'))
_idx = _idx.replace('<section class="hero">', '<section class="hero" data-duo="' + ','.join(up + d for d in _pmd['duo']) + '" data-walk="' + ','.join('|'.join(up + x if x.startswith('img/') else x for x in w.split('|')) for w in _pmd['walk']) + '">', 1)
_cred = ('<p class="foot cred">Pokémon da página inicial: sprites do PMD Sprite Repository (PMDCollab), feitas por '
         + H.escape(', '.join(_pmd['artistas'])) + '. Uso sem fins comerciais, com crédito aos artistas.</p>')
_idx = _idx.replace('</main></div>', _cred + '</main></div>', 1)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(_idx)
_cr = _cred.replace('<p class="foot cred">', '').replace('</p>', '').replace('Pokémon da página inicial:', 'Pokémon do Rancho:')
_ra = json.load(open('tools/reserva_anim.json', encoding='utf-8'))['artistas'] + json.load(open('tools/reserva_formas_artistas.json', encoding='utf-8'))
_todos = list(dict.fromkeys(list(_pmd['artistas']) + _ra))
_cr = _cr.replace(H.escape(', '.join(_pmd['artistas'])), H.escape(', '.join(_todos)))
_cr = _cr.replace('Pokémon do Rancho:', 'Pokémon do PokeRanch:') + ' Carracosta e outros Pokémon de Unova, Armored Mewtwo e Cloaked Mewtwo (estilo Mystery Dungeon): folhas de PowerCristal (DeviantArt). Zebstrika e Mabosstiff: folhas de autor ainda não identificado. Cenários: The Fan-tasy Tileset (Free), de Ventilatore; Serene Village, de LimeZu (CC BY 4.0); PixelWorlds Desert, de GrayCat Games; e Ashlands, de finalbossblues. Cores adaptadas em algumas áreas. Treinadores (Lunick e Solana): sprites de Pokémon Ranger, extraídas por Ragey. Lancha do Lago: Pixel Boats, de MinZinn (CC BY 4.0). Golpes: efeitos de Pokémon Ranger: Guardian Signs e, separados pelo PMDCollab (RawAsset), de Pokémon Mystery Dungeon: Explorers of Sky. Torneio do Dojo: quadro da chave extraído por RRen e medalha por redblueyellow e Null, de Pokémon Mystery Dungeon (Chunsoft); bandeira do punho extraída por Mystery_Dungeon. Casas: Ringtown de Pokémon Ranger, extraída por Vice. Árvores, pedras, fogo e outros objetos: Pokémon Ranger: Shadows of Almia, extraídos por Lemon, e Guardian Signs. Chão dos lugares de dormir: Terrain Pack 2 e Frostwaste, de Pas7 Studio. Troncos e tocos: Nature MP. Clima (chuva, neve, granizo, areia, brasas, neblina, sol e nuvens) e ícones dos balões: Pokémon Mystery Dungeon: Red Rescue Team (Chunsoft), efeitos extraídos por KillerAslox e pelo The Spriters Resource. Gritos dos Pokémon: Game Freak / The Pokémon Company, arquivos do projeto PokeAPI/cries (os mesmos do Pokémon Showdown), também usados nos piados dos pássaros do ambiente. Sons de ambiente: Moodist, de MAZE (sons CC0 e Pixabay Content License). Golpes: "37 hits/punches", de qubodup (OpenGameArt, CC0). Chamado dos humanos: Interface Sounds, de Kenney (CC0). Bolinha, laço, coração, nota e gomas: itens de Pokémon Mystery Dungeon: Explorers of Time/Darkness (Chunsoft), extraídos por Null e redblueyellow. Joystick do celular: Onscreen Controls, de Kenney (CC0). Quique da bolinha: Impact Sounds, de Kenney (CC0). Motor da lancha: mod Motorboat, de APercy (MIT).'
open(os.path.join(out, 'rancho.html'), 'w', encoding='utf-8').write(paginas.page_reserva(up, HEAD, _pmd['walk'], json.load(open('tools/rancho.json', encoding='utf-8')), _cr, json.load(open('tools/reserva.json', encoding='utf-8'))))
for i, c in enumerate(caps):
    open(os.path.join(out, 'regiao', c['slug'] + '.html'), 'w', encoding='utf-8').write(paginas.page_region(caps, i, up + '../', HEAD, SRC))
import equipes
equipes.gera(caps, out)   # times dos trainer cards para o encontro de equipes
css = open('tools/tt.css', encoding='utf-8').read()
if out in ('.', ''):
    css = css.replace('url(../fonts/', 'url(fonts/').replace('url(../img/', 'url(img/')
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
