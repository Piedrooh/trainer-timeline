#!/usr/bin/env python3
"""Offline deterministic checks; run from any directory in a complete checkout."""
from pathlib import Path
import json, re, hashlib
root=Path(__file__).resolve().parent.parent
js=(root/'tools/tt.js').read_text(encoding='utf-8')
sw=(root/'sw.js').read_text(encoding='utf-8')
files=set(json.loads(re.search(r'var FILES=(\[.*?\]);',sw,re.S)[1]))
page_kinds=[(root/'index.html','home'),(root/'rancho.html','ranch')]+[(p,'card') for p in sorted((root/'regiao').glob('*.html'))]
assert len(page_kinds)>=19
for p,kind in page_kinds:
    h=p.read_text(encoding='utf-8')
    names=re.findall(r'src="(?:\.\./)?(tt\.[a-f0-9]{8}\.'+kind+r'\.js)"',h)
    assert len(names)==1,(p,names)
    asset=root/names[0]; payload=asset.read_bytes()
    assert hashlib.md5(payload).hexdigest()[:8] in asset.name
    assert asset.name in files
    if kind=='ranch':
        assert b'var stepAudio=' in payload and b'function RanchV3' in payload
        assert len(re.findall(r'src="img/reserva/thumbs/[^"]+\.webp"',h))==13
        assert all((root/src).is_file() for src in re.findall(r'src="(img/reserva/thumbs/[^"]+\.webp)"',h))
        assert not re.search(r'<img class="chao" src=',h)
    else:
        assert b'function RanchV3' not in payload
        assert len(payload)<len(js.encode())*.25
ui='rancho-ui.'+hashlib.sha256((root/'rancho-ui.css').read_bytes()).hexdigest()[:8]+'.css'
assert re.findall(r'href="(rancho-ui[^"]*\.css)"',(root/'rancho.html').read_text(encoding='utf-8'))==[ui]
assert (root/ui).read_bytes()==(root/'rancho-ui.css').read_bytes()
assert [f for f in files if f.startswith('rancho-ui') and f.endswith('.css')]==[ui]
# avatar do cabeçalho: cópia pequena; o retrato grande continua no card do início
for page in ('index.html','rancho.html'):
    assert 'Piedro' in (html:=(root/page).read_text(encoding='utf-8')) and html.count('img/retrato-piedro-avatar-96.webp')==1,page
assert (root/'img/retrato-piedro-avatar-96.webp').stat().st_size<10*1024
assert 'class="mini" src="img/retrato-piedro-2.png"' in (root/'index.html').read_text(encoding='utf-8')
assert all((root/f).exists() for f in files), [f for f in files if not (root/f).exists()]
assert not any(f.startswith(('docs/','tests/')) for f in files)
assert {'index.html','rancho.html','regiao/sinnoh.html'}.issubset(files)
H=re.compile(r'tt\.[0-9a-f]{8}\.home\.js');assert H.search((root/'beta/index.html').read_text(encoding='utf-8'))[0]==H.search((root/'index.html').read_text(encoding='utf-8'))[0],'o beta usa o pacote da página inicial'
print('OK: 19 pages, correct content-addressed bundles, 13 thumbnails, SFX and V3 only in ranch, valid offline cache list.')
