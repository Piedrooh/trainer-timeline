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
assert not any(f.startswith(('docs/','tests/')) for f in files)
assert {'index.html','rancho.html','regiao/sinnoh.html'}.issubset(files)
print('OK: 19 pages, correct content-addressed bundles, 13 thumbnails, SFX and V3 only in ranch, valid offline cache list.')
