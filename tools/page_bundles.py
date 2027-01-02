"""Derive page-specific bundles from the canonical tools/tt.js.
Run automatically before PWA generation. Same code functions, no duplicate sources.
Only page scripts and presentation CSS references are rewritten.
"""
from pathlib import Path
import hashlib
import re
import shutil
import subprocess
JSREF=re.compile(r'(?P<prefix>src="(?:\.\./)?)tt\.[0-9a-f]{8}(?:\.(?:home|ranch|card))?\.js"')
CSSREF=re.compile(r'(?P<prefix>href="(?:\.\./)?)tt\.[0-9a-f]{8}\.css"')
IMG=re.compile(r'<img\b[^>]*>',re.I)
# Trechos do rancho.html que mudaram em tools/paginas.py depois que os mapas novos entraram à mão na página
RANCH_HTML=[('<small>Use as setas, WASD ou toque no mapa.</small>',
  '<small><span class="dica-pc">Use as setas, WASD ou toque no mapa.</span><span class="dica-toque">Toque no mapa para andar.</span></small>'),
 ('<span class="dica-toque">Toque no mapa para andar.</span></small>','<span class="dica-toque">Toque no mapa para andar.</span><span class="dica-mj">Ande com o joystick. Dois dedos movem a câmera.</span></small>'),
 ('Dois dedos movem a câmera.</span>','Dois dedos movem e afastam a câmera.</span>'),
 ('redblueyellow. Quique da bolinha: Impact Sounds, de Kenney (CC0)','redblueyellow. Joystick do celular: Onscreen Controls, de Kenney (CC0). Quique da bolinha: Impact Sounds, de Kenney (CC0)')]
# Modo jogo (PR-010): decide antes do primeiro desenho, para o celular não mostrar a tela antiga e depois trocar
MODO_JOGO='<script>if((matchMedia("(pointer:coarse)").matches&&Math.min(screen.width,screen.height)<700||/[?&]modo-jogo\\b/.test(location.search))&&!/[?&]descanso\\b/.test(location.search))document.documentElement.classList.add("modo-jogo")</script>\n'
UIJS=re.compile(r'(?:<script>if\(\(matchMedia[^\n]*classList\.add\("modo-jogo"\)</script>\n)?<script defer src="((?:\.\./)?)rancho-ui(?:\.[0-9a-f]{8})?\.js"></script>')
# Avatar do cabeçalho (uns 40 px): cópia de 96 px. A original fica nos lugares em que o retrato aparece grande.
AVATAR=('img/retrato-piedro-2.png" alt=""></s','img/retrato-piedro-avatar-96.webp" alt=""></s')
UIREF=re.compile(r'(?P<prefix>href="(?:\.\./)?)rancho-ui\.[0-9a-f]{8}\.css"')
def ranch_css(root):
    # rancho-ui.css é a fonte; a página usa a cópia com a marca do conteúdo no nome.
    css=(root/'rancho-ui.css').read_bytes()
    name='rancho-ui.'+hashlib.sha256(css).hexdigest()[:8]+'.css'
    if not (root/name).is_file():(root/name).write_bytes(css)
    return name
def ranch_js(root):
    # Igual ao estilo: página nova nunca roda com o rancho-ui.js velho guardado no aparelho.
    js=(root/'rancho-ui.js').read_bytes()
    name='rancho-ui.'+hashlib.sha256(js).hexdigest()[:8]+'.js'
    if not (root/name).is_file():(root/name).write_bytes(js)
    return name
def ranch_thumbs(root, html):
    # Derivative of the exact current map; never replace the playable full-size art.
    dest=root/'img/reserva/thumbs'
    pattern=re.compile(r'(data-ir="([a-z]+)"[^>]*>\s*<img[^>]*?src=")(img/reserva/(?:thumbs/)?[^"]+)(")')
    ffmpeg=shutil.which('ffmpeg')
    def thumb(m):
        if m[3].startswith('img/reserva/thumbs/') and (root/m[3]).is_file():return m[0]   # miniatura já pronta (mapas novos, tools/reserva.json)
        name=m[2];src=root/'img/reserva'/f'{name}.png'
        if not src.is_file():return m[0]
        key=hashlib.sha256(src.read_bytes()+b"ranch-thumb-144x85-q84-v1").hexdigest()[:8]
        target=dest/f'{name}-{key}.webp'
        if not target.exists() and ffmpeg:
            dest.mkdir(parents=True,exist_ok=True)
            subprocess.run([ffmpeg,'-loglevel','error','-y','-i',str(src),'-vf','scale=144:85:flags=area','-c:v','libwebp','-quality','84','-compression_level','6',str(target)],check=True)
        if not target.exists():return m[0]
        return m[1]+target.relative_to(root).as_posix()+m[4]
    html=pattern.sub(thumb,html)
    return re.sub(r'<img\b[^>]*src="img/reserva/thumbs/[^"]+"[^>]*>',lambda m:m[0] if 'decoding=' in m[0] else m[0][:-1]+' decoding="async">',html)

def bundles(root):
    root=Path(root)
    source=(root/'tools/tt.js').read_text(encoding='utf-8')
    # Split at guarded, self-contained top-level modules. Shared globals stay in front.
    home=source.index('/* início: lava lamp */')
    legacy=source.index('/* Rancho: em cada área,')
    ranch=source.index('/* Reserva do Professor Willow:')
    card=source.index('(function(){\n  var dd=document.getElementById(\'time-dados\')')
    login=source.index('/* tela inicial: central de login')
    shared=source[:home]
    parts={'home':source[:legacy]+source[login:], 'ranch':shared+source[legacy:card], 'card':shared+source[card:login]}
    assets={}
    css=(root/'tools/tt.css').read_bytes()
    cssname='tt.'+hashlib.md5(css).hexdigest()[:8]+'.css'
    (root/cssname).write_bytes(css)
    for page,js in parts.items():
        payload=js.encode()
        name='tt.'+hashlib.md5(payload).hexdigest()[:8]+'.'+page+'.js'
        (root/name).write_bytes(payload);assets[page]=name
    uiname=ranch_css(root)
    uijs=ranch_js(root)
    pages=[root/'index.html',root/'rancho.html']+sorted((root/'regiao').glob('*.html'))
    for p in pages:
        if not p.exists():continue
        page='home' if p.name=='index.html' else 'ranch' if p.name=='rancho.html' else 'card'
        source=p.read_text(encoding='utf-8')
        source=source.replace(*AVATAR)
        source=JSREF.sub(lambda m:m['prefix']+assets[page]+'"',source)
        source=CSSREF.sub(lambda m:m['prefix']+cssname+'"',source)
        # Avoid lazy loading the hero or initial chapter art. Region pages already
        # have fixed image geometry and lazy Hall of Fame thumbnails.
        if page=='home' and '<div class="chapters">' in source:
            start=source.index('<div class="chapters">')
            end=source.index('<p class="foot">',start)
            n=0
            def decorate(m):
                nonlocal n
                n+=1;tag=m.group()
                if 'decoding=' not in tag:tag=tag[:-1]+' decoding="async">'
                if n>4 and 'loading=' not in tag:tag=tag[:-1]+' loading="lazy">'
                return tag
            source=source[:start]+IMG.sub(decorate,source[start:end])+source[end:]
        if page=='ranch':
            for old,new in RANCH_HTML:source=source.replace(old,new)
            source=UIREF.sub(lambda m:m['prefix']+uiname+'"',source)
            source=UIJS.sub(lambda m:MODO_JOGO+'<script defer src="'+m[1]+uijs+'"></script>',source)
            # o kit dos menus (ui/pr-ui.css) entra antes de tudo; pr-base no <html> só dá as cores e medidas, não muda nenhum elemento
            if 'ui/pr-ui.css' not in source:
                source=source.replace('<link rel="stylesheet" href="'+cssname+'">','<link rel="stylesheet" href="ui/pr-ui.css">\n<link rel="stylesheet" href="'+cssname+'">',1).replace('<html lang="pt-BR">','<html lang="pt-BR" class="pr-base">',1)
            # os ícones do kit, logo depois dele
            if 'ui/pr-icones.css' not in source:
                source=re.sub(r'(<link rel="stylesheet" href="ui/pr-ui\.css(?:\?v=[0-9a-f]+)?">\n)',r'\1<link rel="stylesheet" href="ui/pr-icones.css">\n',source,count=1)
            # a Ilha das Marés só é baixada quando alguém vai: a página guarda o endereço com a versão
            if 'name="ilha-das-mares"' not in source:source=source.replace('<link rel="stylesheet" href="expedicoes/expedicoes.css','<meta name="ilha-das-mares" content="expedicoes/ilha.js">\n<link rel="stylesheet" href="expedicoes/expedicoes.css',1)
            source=ranch_thumbs(root,source)
            # The script selects the current hash; avoid fetching Posto first on direct habitat links.
            source=re.sub(r'(<img class="chao") src="img/reserva/[^"]+"',r'\1 fetchpriority="high" decoding="async"',source)
        # Expedições (aba e mapas), Mapa da reserva, ficha do morador, login e app: arquivos próprios, com a versão no endereço
        source=re.sub(r'((?:expedicoes/(?:expedicoes|explorar|ilha)|mapa-reserva/mapa|ficha/ficha)\.(?:js|css)|(?<=["/])(?:app|beta-data)\.js|(?<=")(?:beta-ranch-ui|ui/pr-ui|ui/pr-icones)\.css)(?:\?v=[0-9a-f]+)?"',lambda m:m[1]+'?v='+hashlib.md5((root/m[1]).read_bytes()).hexdigest()[:8]+'"',source)
        # Mapa de fundo do capítulo: um endereço dentro de uma variável vale a partir da folha de estilo, que fica na raiz, e não da página em regiao/.
        m=re.search(r"--map:url\('(\.\./img/[0-9a-f]+\.png)'\)",source)
        if m:source=source.replace(m[0],'').replace('</head>',"<style>.pg .bg::before{background-image:url('"+m[1]+"')}</style>\n</head>",1)
        p.write_text(source,encoding='utf-8')
    # A abertura do beta usa o mesmo pacote da página inicial
    beta=root/'beta/index.html'
    if beta.exists():
        source=beta.read_text(encoding='utf-8');novo=re.sub(r'(src="\.\./)tt\.[0-9a-f]{8}\.home\.js"',lambda m:m[1]+assets['home']+'"',source)
        # estilos e scripts do beta, com a versão no endereço: quem já tem a página guardada recebe o arquivo novo
        novo=re.sub(r'((?:href|src)=")((?:\.\./(?:ui/pr-ui\.css|beta-data\.js))|[a-z][a-z-]*\.(?:css|js))(?:\?v=[0-9a-f]+)?"',lambda m:m[1]+m[2]+'?v='+hashlib.md5((root/'beta'/m[2]).read_bytes()).hexdigest()[:8]+'"',novo)
        if novo!=source:beta.write_text(novo,encoding='utf-8')
    return {cssname,uiname,uijs,*assets.values()}
if __name__=='__main__':print('Page bundles:',', '.join(sorted(bundles(Path(__file__).resolve().parent.parent))))
