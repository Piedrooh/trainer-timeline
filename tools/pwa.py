#!/usr/bin/env python3
"""Deixa o site instalável e offline. Rode na raiz do repo depois de gerar o site:
    python3 tools/pwa.py
Troca a fonte do Google pela local, põe manifest/ícones/app.js em cada página
e regera sw.js com a lista de arquivos e uma versão nova."""
import os, re, hashlib, json
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)
from page_bundles import bundles
page_assets=bundles(root)
# Same canonical input sampler for the separate Dojo iframe (also cached offline).
from shutil import copyfile
copyfile("tools/ranch-gamepad.js","dojo/gamepad.js")
GF=re.compile(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\s*<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>\s*<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?family=Press\+Start\+2P&display=swap">\s*')
files=[]
for d,_,fs in os.walk('.'):
    if d.startswith(('./.git','./tools','./previa','./src','./docs','./tests')):continue
    for f in fs:
        p=os.path.join(d,f)[2:]
        if p in('sw.js','README.md','site.css') or os.path.basename(p).startswith('.'):continue
        if p.startswith('field/posto/') and f in ('package.json','README.md'):continue
        if p.startswith('prototypes/ranger-field/') or p.startswith('field/posto/qa/'):continue # private review fixtures are never runtime required cache
        if re.fullmatch(r'tt\.[0-9a-f]{8}(?:\.(?:home|ranch|card))?\.(?:js|css)',p) and p not in page_assets:continue
        # do rancho-ui só entra a cópia que a página usa; rancho-ui.css e rancho-ui.js são a fonte dela
        if re.fullmatch(r'rancho-ui(?:\.[0-9a-f]{8})?\.(?:css|js)',p) and p not in page_assets:continue
        files.append(p)
files.sort()
# o service worker guarda na instalação só o essencial; imagens entram no cache quando usadas
essencial=[p for p in files if not p.startswith(('img/','beta/'))]  # beta online: não baixa capas/retratos na instalação do rancho
for p in files:
    if not p.endswith('.html') or p.startswith('beta/'):continue  # beta autenticado não instala uma shell offline
    pre='../'*p.count('/')
    h=open(p,encoding='utf-8').read()
    h=GF.sub('',h)
    if 'manifest.webmanifest' not in h:
        head=(f'<link rel="manifest" href="{pre}manifest.webmanifest">'
              f'<meta name="theme-color" content="#1848A0">'
              f'<link rel="icon" href="{pre}icons/favicon-64.png">'
              f'<link rel="apple-touch-icon" href="{pre}icons/apple-touch-icon.png">'
              f'<meta name="apple-mobile-web-app-capable" content="yes">'
              f'<meta name="mobile-web-app-capable" content="yes">\n')
        h=h.replace('<link rel="stylesheet" href="'+pre+'site.css">',head+'<link rel="stylesheet" href="'+pre+'site.css">',1)
    if 'app.js' not in h and p!='dojo/arena.html':
        h=h.replace('</body>',f'<script src="{pre}app.js"></script></body>',1)
    open(p,'w',encoding='utf-8').write(h)
hsh=hashlib.sha256()
for p in essencial:hsh.update(p.encode());hsh.update(open(p,'rb').read())
hsh.update(open('tools/sw.template.js','rb').read())
ver=hsh.hexdigest()[:10]
# marca de cada script e estilo sem hash no nome: o sw só usa a cópia guardada quando a página pede aquela mesma versão (?v=)
marcas={}
for p in essencial:
    if p.endswith(('.js','.mjs','.css')) and not re.search(r'\.[0-9a-f]{8}\.',p):
        b=open(p,'rb').read();marcas[p]=[hashlib.md5(b).hexdigest()[:8],hashlib.sha256(b).hexdigest()[:8]]
sw=open('tools/sw.template.js').read().replace('__VERSION__',ver).replace('__FILES__',json.dumps(['./']+essencial,indent=0)).replace('__MARCAS__',json.dumps(marcas,separators=(',',':')))
open('sw.js','w').write(sw)
print('sw.js versão',ver,'com',len(essencial)+1,'arquivos na instalação')
